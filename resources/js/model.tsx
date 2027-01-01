import React, { forwardRef, useState, useLayoutEffect, useImperativeHandle, useEffect, useId } from "react";
import { observer } from "mobx-react-lite";
import { observable, computed, reaction, comparer, configure, toJS, runInAction } from "mobx";
import { router, usePage } from "@inertiajs/react";
import type { Page, PageProps, VisitOptions } from "@inertiajs/core";

configure({ enforceActions: "never" });
export type Component = React.ElementType;
export type HTMLAttributes = { class?: string };
const marker = Symbol("state");
export type Ref<T> = { value: T; readonly [marker]: true };
function cell<T>(initial: T, deep: boolean): Ref<T> {
  const box = observable.box(initial, { deep });
  return {
    [marker]: true,
    get value() {
      return box.get();
    },
    set value(v) {
      box.set(v);
    },
  };
}
export function field<T>(v: T): Ref<T>;
export function field<T = undefined>(): Ref<T | undefined>;
export function field(v?: unknown) {
  return cell(v, true);
}
export function pointer<T>(v: T) {
  return cell(v, false);
}
export function derived<T>(fn: (() => T) | { get: () => T; set: (v: T) => void }): Ref<T> {
  const get = typeof fn === "function" ? fn : fn.get;
  const cached = computed(get);
  return {
    [marker]: true,
    get value() {
      return cached.get();
    },
    set value(v) {
      if (typeof fn !== "function") fn.set(v);
    },
  };
}
export function store<T extends object>(v: T): T {
  return observable(v);
}
export function cloneData<T>(v: T): T {
  return structuredClone(toJS(v));
}
export function viewValues<T extends Record<string, unknown>>(bindings: T) {
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(bindings))
    result[k] = v && typeof v === "object" && marker in v ? (v as Ref<unknown>).value : v;
  return result as { [K in keyof T]: T[K] extends Ref<infer V> ? V : T[K] };
}
type Props = Record<string, any>;
type Setup = (ctx: ScreenContext) => (props: Props) => React.ReactNode;
class ScreenContext {
  readonly data: Props = observable.object({}, {}, { deep: false });
  readonly page = observable.box<Page>({} as Page, { deep: false });
  readonly effects: Array<() => void> = [];
  readonly cleanup: Array<() => void> = [];
  readonly initializers: Props = {};
  exposed: Props = {};
  latest: Props = {};
  id = "";
  count = 0;
  get attributes() {
    return this.latest;
  }
  inputs<T>() {
    return this.data as T;
  }
  defaults<T>() {
    return <D extends Partial<Record<keyof T, unknown>>>(defaults: D) => {
      for (const [k, v] of Object.entries(defaults)) this.initializers[k] = typeof v === "function" ? v() : v;
      this.update(this.latest);
      return this.data as T & Required<Pick<T, Extract<keyof D, keyof T>>>;
    };
  }
  update(props: Props) {
    const fields = { ...this.initializers, ...props, class: props.className };
    for (const key of Object.keys(this.data)) if (!(key in fields)) delete this.data[key];
    for (const [key, value] of Object.entries(fields))
      this.data[key] = value ?? (value === undefined ? this.initializers[key] : null);
  }
  model<T>() {
    return derived<T>({ get: () => this.data.modelValue, set: (v) => this.emit("update:modelValue", v) });
  }
  emit = (name: string, ...args: unknown[]) => {
    const key = "on" + name.replace(/(^|[-:])([a-z])/g, (_, a, b) => b.toUpperCase());
    return this.latest[key]?.(...args);
  };
  expose(obj: Props) {
    this.exposed = obj;
  }
}
// A controller belongs to one React mount. Setup registers side effects for the commit phase.
let initializing: ScreenContext | undefined;
function session() {
  if (!initializing) throw Error("Missing screen context");
  return initializing;
}
export function screen(setup: Setup) {
  const Screen = observer(
    forwardRef<any, Props>((props, ref) => {
      const page = usePage(),
        id = useId();
      const [{ ctx, render }] = useState(() => {
        const ctx = new ScreenContext();
        ctx.latest = props;
        ctx.id = id;
        ctx.page.set(page);
        ctx.update(props);
        const previous = initializing;
        initializing = ctx;
        try {
          return { ctx, render: setup(ctx) };
        } finally {
          initializing = previous;
        }
      });
      ctx.latest = props;
      useImperativeHandle(ref, () => ctx.exposed, [ctx]);
      useLayoutEffect(() => {
        runInAction(() => {
          ctx.update(props);
          ctx.page.set(page);
        });
      }, [ctx, props, page]);
      useEffect(() => {
        ctx.effects.forEach((f) => f());
        return () => ctx.cleanup.forEach((f) => f());
      }, [ctx]);
      return <>{render(props)}</>;
    }),
  );
  Screen.displayName = setup.name;
  return Screen;
}
export function pageData<T extends PageProps = PageProps>() {
  const ctx = session();
  return new Proxy({} as Page<T>, {
    get(_, k) {
      return Reflect.get(ctx.page.get(), k);
    },
  });
}
export function mount(fn: () => void) {
  session().effects.push(fn);
}
export function cleanupEffect(fn: () => void) {
  session().cleanup.push(fn);
}
export function controlId() {
  const ctx = session();
  return ctx.id + "-" + ctx.count++;
}
export function afterRender<T = void>(fn?: () => T) {
  return new Promise<T | undefined>((resolve) => requestAnimationFrame(() => resolve(fn?.())));
}
type Source<T> = Ref<T> | (() => T);
export function observe<T>(
  source: Source<T>,
  fn: (value: T, old: T) => void,
  opts?: { deep?: boolean; immediate?: boolean; flush?: string },
): void;
export function observe(
  source: any[],
  fn: (value: any[], old: any[]) => void,
  opts?: { deep?: boolean; immediate?: boolean; flush?: string },
): void;
export function observe(source: any, fn: Function, opts: any = {}) {
  const ctx = session();
  const get = (v: any) => (typeof v === "function" ? v() : v?.[marker] ? v.value : v);
  let stop: () => void;
  ctx.effects.push(() => {
    stop = reaction(
      () => {
        const v = Array.isArray(source) ? source.map(get) : get(source);
        return opts.deep ? (Array.isArray(v) ? v.map((item) => toJS(item)) : toJS(v)) : v;
      },
      (v, old) => fn(v, old),
      {
        fireImmediately: opts.immediate,
        equals: opts.deep ? comparer.structural : comparer.default,
        scheduler: (f) => queueMicrotask(f),
      },
    );
  });
  ctx.cleanup.push(() => stop?.());
}
export function localField<T>(key: string, initial: T, _options?: object) {
  let value = initial;
  try {
    value = JSON.parse(localStorage.getItem(key) ?? "null") ?? initial;
  } catch {}
  const out = field(value);
  observe(out, (v) => localStorage.setItem(key, JSON.stringify(v)));
  return out;
}
export function outside(target: Ref<any>, fn: (e: MouseEvent) => void) {
  const click = (e: MouseEvent) => {
    if (target.value && !target.value.contains(e.target)) fn(e);
  };
  mount(() => document.addEventListener("click", click));
  cleanupEffect(() => document.removeEventListener("click", click));
}
export function relativeTime(date: string | number | Date) {
  const seconds = (new Date(date).getTime() - Date.now()) / 1000;
  for (const [name, size] of [
    ["year", 31536000],
    ["month", 2592000],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
    ["second", 1],
  ] as const)
    if (Math.abs(seconds) >= size || name === "second")
      return new Intl.RelativeTimeFormat(undefined, { numeric: "auto" }).format(Math.round(seconds / size), name);
  return "";
}
const refs = new WeakMap<object, (el: any) => void>();
export function scopeRef(target: Ref<any>) {
  if (!target) return undefined;
  if (!refs.has(target))
    refs.set(target, (el) => {
      target.value = el;
    });
  return refs.get(target);
}
export function numeric(v: string) {
  return v === "" ? "" : Number(v);
}
export function checkedValue(v: unknown, opt: any) {
  return Array.isArray(v) ? v.includes(opt) : !!v;
}
export function toggleValue(v: unknown, opt: any, on: boolean): any {
  return Array.isArray(v) ? (on ? [...v, opt] : v.filter((x) => x !== opt)) : on;
}
export function each<T>(
  input: readonly T[] | null | undefined,
  render: (value: T, index: number) => React.ReactNode,
): React.ReactNode[];
export function each<T, K>(
  input: Map<K, T>,
  render: (value: [K, T], index: number) => React.ReactNode,
): React.ReactNode[];
export function each(
  input: number | undefined,
  render: (value: number, index: number) => React.ReactNode,
): React.ReactNode[];
export function each<T>(
  input: Record<string, T> | undefined | null,
  render: (value: T, key: string, index: number) => React.ReactNode,
): React.ReactNode[];
export function each(input: any, render: Function) {
  if (typeof input === "number") return Array.from({ length: input }, (_, i) => render(i + 1, i));
  if (input instanceof Map) return [...input].map((v, i) => render(v, i));
  if (Array.isArray(input)) return input.map((v, i) => render(v, i));
  return Object.entries(input ?? {}).map(([k, v], i) => render(v, k, i));
}
export function cssStyle(value: any): React.CSSProperties {
  if (Array.isArray(value)) return Object.assign({}, ...value.map(cssStyle));
  if (typeof value !== "string") return value ?? {};
  return Object.fromEntries(
    value
      .split(";")
      .filter((s) => s.includes(":"))
      .map((s) => {
        let i = s.indexOf(":"),
          k = s.slice(0, i).trim();
        return [k.startsWith("--") ? k : k.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), s.slice(i + 1).trim()];
      }),
  );
}
export function Dynamic({ as: Tag, ...props }: Props) {
  return Tag ? <Tag {...props} /> : null;
}
export function requestForm<T extends Props>(initial: T) {
  let convert = (data: T): any => data;
  function send(method: "put" | "patch" | "delete", url: string, options: VisitOptions = {}) {
    const data = Object.fromEntries(Object.keys(initial).map((k) => [k, form[k]])) as T;
    form.processing = true;
    form.recentlySuccessful = false;
    router.visit(url, {
      ...options,
      method,
      data: convert(data),
      onError: (errors) => {
        form.errors = errors;
        return options.onError?.(errors);
      },
      onSuccess: (page) => {
        form.clearErrors();
        form.recentlySuccessful = true;
        setTimeout(() => (form.recentlySuccessful = false), 2000);
        return options.onSuccess?.(page);
      },
      onFinish: (visit) => {
        form.processing = false;
        options.onFinish?.(visit);
      },
    });
  }
  const form = store({
    ...initial,
    processing: false,
    recentlySuccessful: false,
    errors: {} as Record<string, string>,
    clearErrors() {
      this.errors = {};
    },
    reset(...fields: string[]) {
      for (const k of fields.length ? fields : Object.keys(initial)) Object.assign(this, { [k]: initial[k] });
    },
    transform(fn: (data: T) => unknown) {
      convert = fn;
      return this;
    },
    put: (url: string, o: VisitOptions) => send("put", url, o),
    patch: (url: string, o: VisitOptions) => send("patch", url, o),
    delete: (url: string, o: VisitOptions) => send("delete", url, o),
  });
  return form;
}
