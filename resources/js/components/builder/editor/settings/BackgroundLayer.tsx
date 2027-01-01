import { screen, viewValues, each, cssStyle } from "@/model";
import { cn as cx } from "@/lib/utils";
import type { BuilderViewport } from "@/types/builder-document";
import { derived } from "@/model";

const BackgroundLayer = screen(function BackgroundLayerController(ctx) {
  const props = ctx.inputs<{
    layer: "gradient" | "overlay";
    value: unknown;
    disabled?: boolean;
    inherited: boolean;
    viewport: BuilderViewport;
  }>();
  const emit = ctx.emit;
  const gradient = derived(() => props.layer === "gradient");
  const enabled = derived(() => !!props.value && typeof props.value === "object");
  const settings = derived<Record<string, unknown>>(() => {
    const defaults = gradient.value
      ? { type: "linear", from: "#7935ed", to: "#2563eb", angle: 135, opacity: 100 }
      : { color: "#10142a", opacity: 40 };
    return { ...defaults, ...(enabled.value ? (props.value as object) : {}) };
  });
  const preview = derived(() => {
    const { type, from, to, angle, color } = settings.value;
    if (!gradient.value) return String(color);
    return type === "radial"
      ? `radial-gradient(circle, ${from}, ${to})`
      : `linear-gradient(${angle}deg, ${from}, ${to})`;
  });
  function toggle() {
    if (!enabled.value) emit("change", settings.value);
    else if (props.viewport === "desktop") emit("clear");
    else emit("change", "none");
  }
  function update(key: string, event: Event) {
    const input = event.target as HTMLInputElement;
    emit("change", { ...settings.value, [key]: input.type === "range" ? input.valueAsNumber : input.value });
  }
  const bindings = { props, emit, gradient, enabled, settings, preview };
  return ($slots) => {
    const { props, emit, gradient, enabled, settings, preview } = viewValues(bindings);
    const { layer, value, disabled, inherited, viewport } = props;
    return (
      <>
        <fieldset disabled={disabled} className="min-w-0 space-y-3 border-t border-slate-100 pt-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="flex-1 font-semibold">{gradient ? "Gradient" : "Color overlay"}</span>
            {inherited ? (
              <span className="text-violet-700">Inherited</span>
            ) : viewport !== "desktop" && value ? (
              <button
                type="button"
                className="text-violet-700"
                onClick={($event: any) => {
                  emit("clear");
                }}
              >
                Reset
              </button>
            ) : null}
            <button
              type="button"
              role="switch"
              aria-label={"Background " + layer}
              aria-checked={enabled}
              className={cx(
                "w-9 rounded-full p-0.5 transition-colors",
                cx(enabled ? "bg-violet-600" : "bg-slate-300"),
              )}
              onClick={toggle}
            >
              <span
                className={cx(
                  "block size-4 rounded-full bg-white shadow transition-transform",
                  cx(enabled ? "translate-x-4" : ""),
                )}
              />
            </button>
          </div>
          {enabled ? (
            <>
              <div
                className="h-9 rounded-md border"
                style={cssStyle({
                  backgroundImage: gradient ? preview : undefined,
                  backgroundColor: gradient ? undefined : preview,
                  opacity: Number(settings.opacity) / 100,
                })}
              />
              {gradient ? (
                <label className="flex items-center justify-between">
                  {"Type "}
                  <select
                    className="h-8 w-36 rounded-md border px-2"
                    value={String(settings.type)}
                    onChange={($event: any) => {
                      update("type", $event);
                    }}
                  >
                    <option value="linear">Linear</option>
                    <option value="radial">Radial</option>
                  </select>
                </label>
              ) : null}
              <div className="flex gap-3">
                {each(gradient ? ["from", "to"] : ["color"], (key, __index) => (
                  <label key={key} className="flex-1 capitalize">
                    {key}{" "}
                    <span className="mt-1 flex items-center gap-2 rounded-md border px-2 py-1 uppercase">
                      <input
                        type="color"
                        aria-label={layer + " " + key}
                        className="size-6 cursor-pointer"
                        value={String(settings[key])}
                        onInput={($event: any) => {
                          update(key, $event);
                        }}
                      />{" "}
                      {String(settings[key])}
                    </span>
                  </label>
                ))}
              </div>
              {each(
                gradient && settings.type === "linear" ? ["angle", "opacity"] : ["opacity"],
                (key, __index) => (
                  <label key={key} className="flex items-center gap-3 capitalize">
                    {key}{" "}
                    <input
                      type="range"
                      className="min-w-0 flex-1 accent-violet-600"
                      aria-label={layer + " " + key}
                      min="0"
                      max={key === "angle" ? 360 : 100}
                      value={String(settings[key])}
                      onInput={($event: any) => {
                        update(key, $event);
                      }}
                    />
                    <span className="w-10 text-right tabular-nums">
                      {String(settings[key])}
                      {key === "angle" ? "°" : "%"}
                    </span>
                  </label>
                ),
              )}
              {gradient ? (
                <p className="text-[11px] text-slate-500">Lower opacity to reveal the image underneath.</p>
              ) : null}
            </>
          ) : null}
        </fieldset>
      </>
    );
  };
});
export default BackgroundLayer;
