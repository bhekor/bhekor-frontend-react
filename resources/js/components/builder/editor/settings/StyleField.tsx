import { screen, viewValues, each, cssStyle, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import FontFamilyPicker from "@/components/FontFamilyPicker";
import { useDesignSystem } from "@/composables/useDesignSystem";
import type { BuilderStyleMap, BuilderViewport } from "@/types/builder-document";
import { tokenReference } from "@/types/design-system";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Code2,
  Globe2,
  Link2,
  Monitor,
  RotateCcw,
  Smartphone,
  Tablet,
  Unlink2,
} from "lucide-react";
import { derived, field, controlId } from "@/model";
import "./StyleField.css";

const StyleField = screen(function StyleFieldController(ctx) {
  const props = ctx.inputs<{
    label: string;
    videoSize?: boolean;
    group: keyof BuilderStyleMap;
    styleKey: string;
    value: unknown;
    inherited?: boolean;
    viewport: BuilderViewport;
    disabled?: boolean;
  }>();
  const emit = ctx.emit;
  const { colorOptions, spacingOptions, radiiOptions, isTokenRef, tokensFor } = useDesignSystem();
  const id = controlId();
  const custom = field(false);
  const globals = field(false);
  const sides = ["Top", "Right", "Bottom", "Left"];
  const options: Record<string, string[]> = {
    aspectRatio: ["16 / 9", "4 / 3", "1 / 1", "9 / 16", "21 / 9"],
    fontWeight: ["100", "200", "300", "400", "500", "600", "700", "800", "900", "normal", "bold"],
    textTransform: ["none", "uppercase", "lowercase", "capitalize"],
    display: ["block", "flex", "grid", "inline", "inline-flex", "inline-block", "none"],
    flexDirection: ["row", "column", "row-reverse", "column-reverse"],
    justifyContent: ["flex-start", "center", "flex-end", "space-between", "space-around", "space-evenly"],
    alignItems: ["stretch", "flex-start", "center", "flex-end", "baseline"],
    style: ["none", "solid", "dashed", "dotted", "double", "groove", "ridge", "inset", "outset"],
    size: ["cover", "contain", "auto"],
    repeat: ["no-repeat", "repeat", "repeat-x", "repeat-y"],
    objectFit: ["cover", "contain", "fill", "none", "scale-down"],
    position: ["static", "relative", "absolute", "fixed", "sticky"],
    animation: ["none", "bkr-fade 0.3s ease-out", "bkr-fade 0.6s ease-out", "bkr-fade 1.2s ease-out"],
    boxShadow: [
      "none",
      "0 2px 6px rgba(15,23,42,0.10)",
      "0 8px 24px rgba(15,23,42,0.15)",
      "0 16px 48px rgba(15,23,42,0.22)",
    ],
  };
  const names: Record<string, string> = {
    "400": "400 · Regular",
    "500": "500 · Medium",
    "600": "600 · Semibold",
    "700": "700 · Bold",
    "flex-start": "Start",
    "flex-end": "End",
  };
  const positions = [
    "center",
    "top",
    "bottom",
    "left",
    "right",
    "left top",
    "right top",
    "left bottom",
    "right bottom",
  ];
  const choices = derived(() =>
    props.styleKey === "objectPosition" || (props.group === "background" && props.styleKey === "position")
      ? positions
      : options[props.styleKey],
  );
  function title(value: string, index: number) {
    if (props.styleKey === "animation") return ["None", "Fade in · Fast", "Fade in", "Fade in · Slow"][index];
    if (props.styleKey === "boxShadow") return ["None", "Small", "Medium", "Large"][index];
    return names[value] ?? value.replaceAll("-", " ").replace(/^./, (c) => c.toUpperCase());
  }
  const tokens = derived(() => {
    if (props.styleKey === "color") return colorOptions();
    if (props.styleKey === "radius") return radiiOptions();
    if (props.group === "spacing" || props.styleKey.toLowerCase().endsWith("gap")) return spacingOptions();
    if (props.styleKey === "boxShadow")
      return Object.entries(tokensFor("shadows")).map(([key, item]) => ({
        path: "shadows." + key,
        label: item.label || key,
        value: String(item.value),
      }));
    return [];
  });
  const raw = derived(() => {
    if (props.value && typeof props.value === "object")
      return sides
        .map((side) => String((props.value as Record<string, unknown>)[side.toLowerCase()] ?? 0))
        .join(" ");
    return String(props.value ?? "");
  });
  const token = derived(() =>
    isTokenRef(raw.value) ? tokens.value.find((t) => tokenReference(t.path) === raw.value) : undefined,
  );
  const literal = derived(() => token.value?.value ?? raw.value);
  const ranges: Record<string, [number, number, number, string]> = {
    fontSize: [1, 128, 1, "px"],
    letterSpacing: [-5, 20, 0.1, "px"],
    lineHeight: [0, 3, 0.05, ""],
    opacity: [0, 1, 0.01, ""],
    radius: [0, 100, 1, "px"],
    gap: [0, 100, 1, "px"],
  };
  const range = derived<[number, number, number, string] | undefined>(() => {
    if (props.videoSize && (props.styleKey === "width" || props.styleKey === "height")) {
      const suffix = number.value?.[2] ?? preferredUnit.value ?? (props.styleKey === "width" ? "%" : "px");
      return [1, suffix === "px" ? 1600 : 100, 1, suffix];
    }
    return ranges[props.styleKey];
  });
  const defaultSize = derived(() => {
    if (!props.videoSize) return undefined;
    if (props.styleKey === "width") return unit.value === "%" ? "100" : undefined;
    return props.styleKey === "height" ? "Auto" : undefined;
  });
  const numeric = /^(-?(?:\d+\.?\d*|\.\d+))(px|em|rem|%|vh|vw|ch)?$/;
  const number = derived(() => literal.value.match(numeric));
  const preferredUnit = field<string>();
  const unit = derived(() => number.value?.[2] ?? preferredUnit.value ?? range.value?.[3] ?? "");
  const fallback: Record<string, number> = { fontSize: 16, lineHeight: 1.2, letterSpacing: 0, opacity: 1 };
  function changeUnit(next: string) {
    preferredUnit.value = next;
    if (number.value) change(number.value[1] + next);
  }
  const parts = derived(() => {
    const values = literal.value.trim().split(/\s+/);
    if (values.length > 4 || values.some((v) => v && !numeric.test(v) && v !== "auto")) return null;
    const [a, b = a, c = a, d = b] = values;
    return [a, b, c, d];
  });
  const linked = field(new Set(parts.value).size === 1);
  function change(value: string) {
    if (props.disabled) return;
    if (!value.trim()) emit("clear", props.group, props.styleKey);
    else emit("change", props.group, props.styleKey, value);
  }
  function editSide(i: number, value: string) {
    const next = parts.value?.map((v) => v || "0") ?? [];
    const v = /^-?\d*\.?\d+$/.test(value) && value !== "0" ? value + "px" : value;
    next[i] = v || "0";
    change(linked.value ? v : next.join(" "));
  }
  function input(ev: Event) {
    return (ev.target as HTMLInputElement).value;
  }
  const device = derived(() => ({ desktop: Monitor, tablet: Tablet, mobile: Smartphone })[props.viewport]);
  const expanded = derived(
    () =>
      !custom.value &&
      !isTokenRef(raw.value) &&
      ((props.group === "spacing" && parts.value) || (range.value && (number.value || !raw.value))),
  );
  const bindings = {
    props,
    emit,
    colorOptions,
    spacingOptions,
    radiiOptions,
    isTokenRef,
    tokensFor,
    id,
    custom,
    globals,
    sides,
    options,
    names,
    positions,
    choices,
    tokens,
    raw,
    token,
    literal,
    ranges,
    range,
    defaultSize,
    numeric,
    number,
    preferredUnit,
    unit,
    fallback,
    parts,
    linked,
    device,
    expanded,
  };
  return ($slots) => {
    const {
      props,
      emit,
      colorOptions,
      spacingOptions,
      radiiOptions,
      isTokenRef,
      tokensFor,
      id,
      custom,
      globals,
      sides,
      options,
      names,
      positions,
      choices,
      tokens,
      raw,
      token,
      literal,
      ranges,
      range,
      defaultSize,
      numeric,
      number,
      preferredUnit,
      unit,
      fallback,
      parts,
      linked,
      device,
      expanded,
    } = viewValues(bindings);
    const { label, videoSize, group, styleKey, value, inherited, viewport, disabled } = props;
    return (
      <>
        <div data-s4be2ff89e="" className={cx("property", cx({ wide: expanded }))}>
          <div data-s4be2ff89e="" className="caption">
            <label data-s4be2ff89e="" htmlFor={id}>
              {label}
            </label>
            {expanded || inherited ? (
              <Dynamic
                as={device}
                className={cx("size-3 shrink-0", cx(inherited ? "text-violet-600" : "text-slate-400"))}
                title={inherited ? "Inherited on " + viewport : viewport}
              />
            ) : null}
            <span data-s4be2ff89e="" className="flex-1" />
            {raw && !inherited ? (
              <button
                data-s4be2ff89e=""
                disabled={disabled}
                aria-label={"Reset " + label}
                title="Reset to default"
                onClick={($event: any) => {
                  change("");
                  bindings.custom.value = false;
                }}
              >
                <RotateCcw />
              </button>
            ) : null}
            {tokens.length ? (
              <button
                data-s4be2ff89e=""
                disabled={disabled}
                className={cx({ active: globals || isTokenRef(raw) })}
                aria-label={"Global " + label}
                title="Global styles"
                onClick={($event: any) => {
                  bindings.globals.value = !globals;
                }}
              >
                <Globe2 />
              </button>
            ) : null}
            {choices || range || group === "spacing" ? (
              <button
                data-s4be2ff89e=""
                disabled={disabled}
                className={cx({ active: custom })}
                aria-label={"Custom " + label}
                title="Edit CSS value"
                onClick={($event: any) => {
                  bindings.custom.value = !custom;
                }}
              >
                <Code2 />
              </button>
            ) : null}
          </div>
          {globals ? (
            <div data-s4be2ff89e="" className="global-options">
              {each(tokens, (item, __index) => (
                <button
                  data-s4be2ff89e=""
                  key={item.path}
                  disabled={disabled}
                  onClick={($event: any) => {
                    change(tokenReference(item.path));
                    bindings.globals.value = false;
                    bindings.custom.value = false;
                  }}
                >
                  {styleKey === "color" ? (
                    <i data-s4be2ff89e="" style={cssStyle({ backgroundColor: item.value })} />
                  ) : null}
                  {item.label}
                  <small data-s4be2ff89e="">{item.value}</small>
                </button>
              ))}
            </div>
          ) : null}
          {!custom && isTokenRef(raw) ? (
            <div data-s4be2ff89e="" className="token-row">
              <button
                data-s4be2ff89e=""
                disabled={disabled}
                onClick={($event: any) => {
                  bindings.globals.value = tokens.length ? !globals : false;
                  bindings.custom.value = !tokens.length;
                }}
                title={raw}
              >
                {styleKey === "color" ? (
                  <i data-s4be2ff89e="" style={cssStyle({ backgroundColor: literal })} />
                ) : null}
                {token?.label ?? raw.split(".").at(-1)}
              </button>
              <button
                data-s4be2ff89e=""
                disabled={disabled}
                aria-label={"Unlink " + label}
                title="Unlink global style"
                onClick={($event: any) => {
                  token ? change(literal) : change("");
                }}
              >
                <Unlink2 />
              </button>
            </div>
          ) : expanded && group === "spacing" && parts ? (
            <div data-s4be2ff89e="" className="box">
              {each(sides, (side, i) => (
                <label data-s4be2ff89e="" key={side}>
                  <input
                    data-s4be2ff89e=""
                    id={i === 0 ? id : undefined}
                    disabled={disabled}
                    aria-label={label + " " + side}
                    value={parts[i]}
                    placeholder="0"
                    onChange={($event: any) => {
                      editSide(i, input($event));
                    }}
                  />
                  {side}
                </label>
              ))}
              <button
                data-s4be2ff89e=""
                disabled={disabled}
                aria-label={"Link " + label + " sides"}
                aria-pressed={linked}
                className={cx({ active: linked })}
                onClick={($event: any) => {
                  bindings.linked.value = !linked;
                }}
              >
                {linked ? <Link2 /> : <Unlink2 />}
              </button>
            </div>
          ) : expanded && range ? (
            <div data-s4be2ff89e="" className="slider">
              <input
                data-s4be2ff89e=""
                type="range"
                disabled={disabled}
                min={range[0]}
                max={Math.max(range[1], Number(number?.[1] ?? 0))}
                step={range[2]}
                value={number?.[1] ?? (defaultSize === "100" ? 100 : (fallback[styleKey] ?? range[0]))}
                aria-label={label + " slider"}
                onInput={($event: any) => {
                  change(input($event) + unit);
                }}
              />
              <div data-s4be2ff89e="">
                <input
                  data-s4be2ff89e=""
                  id={id}
                  type="number"
                  step={range[2]}
                  disabled={disabled}
                  value={number?.[1] ?? ""}
                  placeholder={defaultSize ?? (styleKey === "opacity" ? "1" : "—")}
                  onChange={($event: any) => {
                    change(input($event) ? input($event) + unit : "");
                  }}
                />
                {unit ? (
                  <select
                    data-s4be2ff89e=""
                    aria-label={label + " unit"}
                    className="unit"
                    value={unit}
                    disabled={disabled}
                    onChange={($event: any) => {
                      changeUnit(input($event));
                    }}
                  >
                    {each(["px", "em", "rem", "%", "vh", "vw", "ch"], (u, __index) => (
                      <option data-s4be2ff89e="" key={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>
            </div>
          ) : styleKey === "textAlign" ? (
            <div data-s4be2ff89e="" className="segments">
              {each(
                { left: AlignLeft, center: AlignCenter, right: AlignRight, justify: AlignJustify },
                (icon, k) => (
                  <button
                    data-s4be2ff89e=""
                    key={k}
                    disabled={disabled}
                    aria-label={"Align " + k}
                    className={cx({ active: raw === k })}
                    onClick={($event: any) => {
                      change(k);
                    }}
                  >
                    <Dynamic as={icon} />
                  </button>
                ),
              )}
            </div>
          ) : choices && !custom ? (
            <select
              data-s4be2ff89e=""
              id={id}
              disabled={disabled}
              value={raw}
              onChange={($event: any) => {
                change(input($event));
              }}
            >
              <option data-s4be2ff89e="" value="">
                Default
              </option>
              {raw && !choices.includes(raw) ? (
                <option data-s4be2ff89e="" value={raw}>
                  {raw}
                </option>
              ) : null}
              {each(choices, (choice, i) => (
                <option data-s4be2ff89e="" key={choice} value={choice}>
                  {title(choice, i)}
                </option>
              ))}
            </select>
          ) : styleKey === "color" ? (
            <div data-s4be2ff89e="" className="color">
              <input
                data-s4be2ff89e=""
                type="color"
                disabled={disabled}
                aria-label={"Pick " + label}
                value={/^#[a-f0-9]{6}$/i.test(raw) ? raw : "#17152b"}
                onInput={($event: any) => {
                  change(input($event));
                }}
              />
              <input
                data-s4be2ff89e=""
                id={id}
                disabled={disabled}
                value={raw}
                placeholder="Default"
                onChange={($event: any) => {
                  change(input($event));
                }}
              />
            </div>
          ) : styleKey === "fontFamily" ? (
            <FontFamilyPicker id={id} disabled={disabled} modelValue={raw} onUpdateModelValue={change} />
          ) : (
            <div data-s4be2ff89e="">
              <input
                data-s4be2ff89e=""
                id={id}
                disabled={disabled}
                value={raw}
                placeholder={
                  styleKey === "image" ? "Image URL" : styleKey === "gridTemplateColumns" ? "1fr 1fr" : "Default"
                }
                onChange={($event: any) => {
                  change(input($event));
                }}
              />
            </div>
          )}
        </div>
      </>
    );
  };
});
export default StyleField;
