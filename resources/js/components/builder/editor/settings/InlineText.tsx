import { screen, viewValues, scopeRef, each, Dynamic } from "@/model";
import { Bold, Italic, Link2, RemoveFormatting } from "lucide-react";
import { derived, field } from "@/model";

const InlineText = screen(function InlineTextController(ctx) {
  type Span = { start: number; end: number; marks: string[]; href?: string };
  const props = ctx.inputs<{ text: string; inlines: unknown; disabled?: boolean }>();
  const emit = ctx.emit;
  const spans = derived<Span[]>(() => (Array.isArray(props.inlines) ? props.inlines : []));
  const area = field<HTMLTextAreaElement>();
  const range = field([0, 0]);
  const href = field("");
  const linking = field(false);
  function select() {
    const el = area.value;
    if (!el) return;
    range.value = [el.selectionStart, el.selectionEnd].map((i) => Array.from(el.value.slice(0, i)).length);
    linking.value = false;
  }
  const selected = derived(() => range.value[1] > range.value[0]);
  function mark(name: string) {
    const [start, end] = range.value;
    if (!selected.value || props.disabled) return;
    const result: Span[] = [];
    // Split at selection boundaries to keep the renderer's mark ranges disjoint.
    const points = [...new Set([start, end, ...spans.value.flatMap((s) => [s.start, s.end])])].sort(
      (a, b) => a - b,
    );
    const remove =
      spans.value.some((s) => s.start <= start && s.end >= end && s.marks.includes(name)) && name !== "link";
    for (let i = 1; i < points.length; i++) {
      const from = points[i - 1],
        to = points[i];
      const active = spans.value.filter((s) => s.start <= from && s.end >= to);
      const marks = new Set(active.flatMap((s) => s.marks));
      let url = active.find((s) => s.href)?.href;
      if (from >= start && to <= end) {
        if (name === "clear") marks.clear();
        else if (remove) marks.delete(name);
        else marks.add(name);
        if (name === "link") url = href.value.trim();
      }
      if (marks.size)
        result.push({ start: from, end: to, marks: [...marks], ...(marks.has("link") ? { href: url } : {}) });
    }
    emit("update", { inlines: result });
    linking.value = false;
    href.value = "";
  }
  function edit(ev: Event) {
    const text = (ev.target as HTMLTextAreaElement).value;
    const before = Array.from(props.text),
      after = Array.from(text);
    let from = 0,
      tail = 0;
    while (from < Math.min(before.length, after.length) && before[from] === after[from]) from++;
    while (tail < Math.min(before.length, after.length) - from && before.at(-1 - tail) === after.at(-1 - tail))
      tail++;
    const delta = after.length - before.length;
    const inlines = spans.value
      .map((s) => {
        if (s.end <= from) return s;
        if (s.start >= before.length - tail) return { ...s, start: s.start + delta, end: s.end + delta };
        const start = s.start <= from ? s.start : after.length - tail;
        const end = s.end >= before.length - tail ? s.end + delta : from;
        return { ...s, start, end };
      })
      .filter((s) => s.end > s.start);
    emit("update", { text, inlines });
    select();
  }
  const bindings = { props, emit, spans, area, range, href, linking, selected };
  return ($slots) => {
    const { props, emit, spans, area, range, href, linking, selected } = viewValues(bindings);
    const { text, inlines, disabled } = props;
    return (
      <>
        <div className="space-y-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
            {each({ bold: Bold, italic: Italic, link: Link2, clear: RemoveFormatting }, (icon, key) => (
              <button
                key={key}
                title={key === "clear" ? "Clear formatting" : key}
                aria-label={key}
                className="grid size-7 place-items-center rounded hover:bg-violet-100 hover:text-violet-700"
                disabled={disabled || !selected}
                onMouseDown={($event: any) => {
                  $event.preventDefault();
                }}
                onClick={($event: any) => {
                  key === "link" ? (bindings.linking.value = !linking) : mark(key);
                }}
              >
                <Dynamic as={icon} className="size-4" />
              </button>
            ))}
          </div>
          {linking ? (
            <div className="flex items-center gap-2">
              <input
                value={href ?? ""}
                onChange={($event: any) => {
                  bindings.href.value = $event.target.value;
                }}
                aria-label="Link URL"
                placeholder="https:// or /page"
              />
              <button
                disabled={disabled || !/^(https?:\/\/[^\s]+|\/(?!\/).*)$/.test(href.trim())}
                onClick={($event: any) => {
                  mark("link");
                }}
              >
                {" Apply "}
              </button>
            </div>
          ) : null}
          <textarea
            ref={scopeRef(bindings.area)}
            aria-label="Paragraph"
            rows={5}
            value={text}
            disabled={disabled}
            onChange={(event: any) => edit(event.nativeEvent)}
            onSelect={select}
            onKeyUp={select}
            onMouseUp={select}
          />
          <p className="text-[11px] text-slate-500">Select text to format it or add a link.</p>
        </div>
      </>
    );
  };
});
export default InlineText;
