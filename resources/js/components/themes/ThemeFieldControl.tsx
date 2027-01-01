import { screen, viewValues, each, cssStyle } from "@/model";
import { cn as cx } from "@/lib/utils";
import { googleFamilies, loadFonts } from "@/lib/google-fonts";
import FontFamilyPicker from "@/components/FontFamilyPicker";
import MediaPicker from "@/components/media/MediaPicker";
import ThemeChoiceIllustration from "@/components/themes/ThemeChoiceIllustration";
import { mediaFileUrl } from "@/lib/media-api";
import type { ContentMediaAssociation } from "@/types/media";
import type { ThemeFieldDefinition } from "@/types/themes";
import { Check } from "lucide-react";
import { derived, field, controlId } from "@/model";

const ThemeFieldControl = screen(function ThemeFieldControlController(ctx) {
  const props = ctx.inputs<{
    field: ThemeFieldDefinition;
    modelValue: unknown;
    disabled?: boolean;
    error?: string | null;
    viewport?: "desktop" | "tablet" | "mobile";
    hideLabel?: boolean;
  }>();
  const emit = ctx.emit;
  const inputId = controlId();
  const label = derived(() => props.field.label || props.field.name || props.field.key);
  const type = derived(() => {
    const raw = props.field.type;
    if (raw === "toggle") return "boolean";
    if (raw === "image") return "media";
    if (raw === "dropdown") return "select";
    return raw;
  });
  const inputClass =
    "h-10 w-full rounded-xl border-0 bg-[#f4f2f8] px-3 text-[13px] text-[#171628] outline-none ring-0 transition focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)] disabled:cursor-not-allowed disabled:opacity-60";
  const FONT_OPTIONS = [
    { value: '"Libre Franklin", "Segoe UI", ui-sans-serif, system-ui, sans-serif', label: "Libre Franklin" },
    { value: '"Newsreader", "Iowan Old Style", Palatino, Georgia, serif', label: "Newsreader" },
    { value: 'Georgia, "Times New Roman", serif', label: "Georgia" },
    { value: "ui-sans-serif, system-ui, sans-serif", label: "System Sans" },
    { value: "ui-serif, Georgia, serif", label: "System Serif" },
    { value: "ui-monospace, SFMono-Regular, Menlo, monospace", label: "Monospace" },
  ];
  const options = derived(() => {
    const declared = (props.field.options ?? []).map((option) =>
      typeof option === "object" && option !== null
        ? { value: String(option.value), label: option.label ?? String(option.value) }
        : { value: String(option), label: String(option) },
    );
    if (declared.length) return declared;
    if (type.value === "font") return FONT_OPTIONS;
    return [];
  });
  const useChoiceCards = derived(
    () =>
      (type.value === "select" || type.value === "layout_preset") &&
      options.value.length > 1 &&
      options.value.length <= 4,
  );
  const responsive = derived(() => Boolean(props.field.responsive));
  const viewport = derived(() => props.viewport ?? "desktop");
  function isResponsiveMap(value: unknown): value is Record<"desktop" | "tablet" | "mobile", unknown> {
    return Boolean(
      value &&
        typeof value === "object" &&
        !Array.isArray(value) &&
        ("desktop" in (value as object) || "tablet" in (value as object) || "mobile" in (value as object)),
    );
  }
  const resolvedValue = derived(() => {
    if (!responsive.value) return props.modelValue;
    if (isResponsiveMap(props.modelValue)) {
      return props.modelValue[viewport.value] ?? props.modelValue.desktop ?? props.field.default ?? "";
    }
    return props.modelValue;
  });
  const textValue = derived(() =>
    resolvedValue.value === null || resolvedValue.value === undefined ? "" : String(resolvedValue.value),
  );
  const colorValue = derived(() => (/^#[0-9a-fA-F]{6}$/.test(textValue.value) ? textValue.value : "#000000"));
  const mediaPickerOpen = field(false);
  const mediaSelected = derived<ContentMediaAssociation[]>(() =>
    textValue.value ? [{ id: textValue.value, role: "attachment", sort_order: 0 }] : [],
  );
  const typographyValue = derived<Record<string, string>>(() =>
    resolvedValue.value && typeof resolvedValue.value === "object" && !Array.isArray(resolvedValue.value)
      ? (resolvedValue.value as Record<string, string>)
      : {},
  );
  const spacingValue = derived<Record<string, string>>(() => {
    if (resolvedValue.value && typeof resolvedValue.value === "object" && !Array.isArray(resolvedValue.value)) {
      return resolvedValue.value as Record<string, string>;
    }
    const raw = typeof resolvedValue.value === "string" ? resolvedValue.value : "";
    return { top: raw, right: raw, bottom: raw, left: raw };
  });
  const repeaterRows = derived<Array<Record<string, unknown>>>(() =>
    Array.isArray(resolvedValue.value) ? (resolvedValue.value as Array<Record<string, unknown>>) : [],
  );
  const repeaterFields = derived(() => props.field.fields ?? props.field.item_fields ?? []);
  const palette = derived(() => {
    if (options.value.length) return options.value;
    return (props.field.presets ?? []).map((preset) =>
      typeof preset === "string"
        ? { value: preset, label: preset }
        : { value: String(preset.value), label: preset.label ?? String(preset.value) },
    );
  });
  const numberUnit = derived(() => {
    const key = `${props.field.key} ${label.value}`.toLowerCase();
    if (
      key.includes("width") ||
      key.includes("padding") ||
      key.includes("gap") ||
      key.includes("size") ||
      key.includes("spacing")
    )
      return "px";
    return "";
  });
  function illustrationKind(value: string): string {
    const normalized = value.toLowerCase().replace(/[\s-]+/g, "_");
    const source = `${props.field.key} ${label.value}`.toLowerCase();
    if (normalized === "ink" && source.includes("tone")) return "tone_ink";
    if (normalized === "alert") return "alert";
    return normalized;
  }
  function cardLabel(option: { value: string; label: string }): string {
    const short = option.label.split("(")[0]?.trim();
    return short || option.label;
  }
  function emitValue(value: unknown) {
    if (!responsive.value) {
      emit("update:modelValue", value);
      return;
    }
    const current: Record<string, unknown> = isResponsiveMap(props.modelValue)
      ? { ...props.modelValue }
      : { desktop: props.modelValue ?? props.field.default ?? "" };
    current[viewport.value] = value;
    emit("update:modelValue", current);
  }
  function onMediaConfirm(items: ContentMediaAssociation[]) {
    emitValue(items[0]?.id ?? "");
    mediaPickerOpen.value = false;
  }
  function onNumber(event: Event) {
    const raw = (event.target as HTMLInputElement).value;
    emitValue(raw === "" ? null : Number(raw));
  }
  function onText(event: Event) {
    if (type.value === "font") loadFonts((event.target as HTMLSelectElement).value);
    emitValue((event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value);
  }
  function updateTypography(prop: string, value: string) {
    emitValue({ ...typographyValue.value, [prop]: value });
  }
  function updateSpacing(side: string, value: string) {
    emitValue({ ...spacingValue.value, [side]: value });
  }
  function updateRepeater(index: number, key: string, value: unknown) {
    const rows = repeaterRows.value.map((row, rowIndex) => (rowIndex === index ? { ...row, [key]: value } : row));
    emitValue(rows);
  }
  function addRepeaterRow() {
    const row: Record<string, unknown> = {};
    for (const field of repeaterFields.value) {
      row[field.key] = field.default ?? (field.type === "boolean" || field.type === "toggle" ? false : "");
    }
    emitValue([...repeaterRows.value, row]);
  }
  function removeRepeaterRow(index: number) {
    emitValue(repeaterRows.value.filter((_, rowIndex) => rowIndex !== index));
  }
  function spacingNumber(side: string): string {
    return String(spacingValue.value[side] ?? "").replace(/px$/i, "");
  }
  const bindings = {
    props,
    emit,
    inputId,
    label,
    type,
    inputClass,
    FONT_OPTIONS,
    options,
    useChoiceCards,
    responsive,
    viewport,
    resolvedValue,
    textValue,
    colorValue,
    mediaPickerOpen,
    mediaSelected,
    typographyValue,
    spacingValue,
    repeaterRows,
    repeaterFields,
    palette,
    numberUnit,
  };
  return ($slots) => {
    const {
      props,
      emit,
      inputId,
      label,
      type,
      inputClass,
      FONT_OPTIONS,
      options,
      useChoiceCards,
      responsive,
      viewport,
      resolvedValue,
      textValue,
      colorValue,
      mediaPickerOpen,
      mediaSelected,
      typographyValue,
      spacingValue,
      repeaterRows,
      repeaterFields,
      palette,
      numberUnit,
    } = viewValues(bindings);
    const { field, modelValue, disabled, error, hideLabel } = props;
    return (
      <>
        <div className="space-y-2">
          {type === "boolean" ? (
            <div className="flex items-start justify-between gap-3 py-1">
              <div className="min-w-0">
                <label htmlFor={inputId} className="block text-[13px] font-semibold text-[#232136]">
                  {label}
                  {field.required ? <span className="text-red-600">{" *"}</span> : null}
                </label>
                {field.description ? (
                  <p className="mt-0.5 text-[11px] leading-4 text-[#8a84a0]">{field.description}</p>
                ) : null}
              </div>
              <button
                id={inputId}
                type="button"
                role="switch"
                className={cx(
                  "relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition",
                  cx(resolvedValue ? "bg-violet-600" : "bg-[#ddd8ea]"),
                )}
                aria-checked={Boolean(resolvedValue)}
                disabled={disabled}
                onClick={($event: any) => {
                  emitValue(!resolvedValue);
                }}
              >
                <span
                  className={cx(
                    "absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition",
                    cx(resolvedValue ? "left-[22px]" : "left-0.5"),
                  )}
                />
              </button>
            </div>
          ) : (
            <>
              {!hideLabel ? (
                <label htmlFor={inputId} className="block text-[13px] font-semibold text-[#232136]">
                  {label}
                  {field.required ? <span className="text-red-600">{" *"}</span> : null}
                  {responsive ? (
                    <span className="ml-1 text-[10px] font-medium uppercase tracking-wide text-[#8a859f]">
                      {viewport}
                    </span>
                  ) : null}
                </label>
              ) : null}
              {type === "textarea" || type === "richtext" || type === "css" ? (
                <textarea
                  id={inputId}
                  rows={type === "css" ? 8 : 4}
                  className={cx(
                    "w-full rounded-xl border-0 bg-[#f4f2f8] px-3 py-2.5 text-[13px] text-[#171628] outline-none focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)] disabled:opacity-60",
                    cx(type === "css" ? "font-mono text-[12px]" : ""),
                  )}
                  value={textValue}
                  disabled={disabled}
                  placeholder={field.placeholder ?? undefined}
                  onInput={(event: any) => onText(event.nativeEvent)}
                />
              ) : useChoiceCards ? (
                <div className={cx("grid gap-2", cx(options.length === 3 ? "grid-cols-3" : "grid-cols-2"))}>
                  {each(options, (option, __index) => (
                    <button
                      key={option.value}
                      type="button"
                      className={cx(
                        "relative rounded-2xl bg-[#f6f4fa] p-2 text-center transition",
                        cx(
                          textValue === option.value
                            ? "bg-violet-50 shadow-[0_0_0_2px_#7c3aed]"
                            : "hover:bg-[#efeaf8]",
                        ),
                      )}
                      disabled={disabled}
                      title={option.label}
                      onClick={($event: any) => {
                        emitValue(option.value);
                      }}
                    >
                      {textValue === option.value ? (
                        <span className="absolute right-1.5 top-1.5 grid size-4 place-items-center rounded-full bg-violet-600 text-white">
                          <Check className="size-2.5" />
                        </span>
                      ) : null}
                      <ThemeChoiceIllustration
                        kind={illustrationKind(option.value)}
                        active={textValue === option.value}
                      />
                      <span
                        className={cx(
                          "mt-1 block text-[11px] font-semibold leading-3.5",
                          cx(textValue === option.value ? "text-violet-700" : "text-[#5c5872]"),
                        )}
                      >
                        {cardLabel(option)}
                      </span>
                    </button>
                  ))}
                </div>
              ) : type === "font" && !field.options?.length ? (
                <FontFamilyPicker
                  id={inputId}
                  className={cx(inputClass)}
                  options={options}
                  modelValue={textValue}
                  disabled={disabled}
                  onUpdateModelValue={emitValue}
                />
              ) : type === "font" ? (
                <select
                  id={inputId}
                  className={cx(inputClass)}
                  value={textValue}
                  disabled={disabled}
                  onChange={(event: any) => onText(event.nativeEvent)}
                >
                  {!field.required ? <option value="">—</option> : null}
                  {each(options, (option, __index) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                  <optgroup label="Google Fonts">
                    {each(googleFamilies, (family, __index) => (
                      <option key={family} value={family}>
                        {family}
                      </option>
                    ))}
                  </optgroup>
                </select>
              ) : type === "select" || type === "layout_preset" ? (
                <select
                  id={inputId}
                  className={cx(inputClass)}
                  value={textValue}
                  disabled={disabled}
                  onChange={(event: any) => onText(event.nativeEvent)}
                >
                  {!field.required ? <option value="">—</option> : null}
                  {each(options, (option, __index) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : type === "slider" ? (
                <div className="flex items-center gap-3">
                  <input
                    id={inputId}
                    type="range"
                    className="h-1.5 w-full accent-violet-600"
                    min={field.min ?? 0}
                    max={field.max ?? 100}
                    step={field.step ?? 1}
                    value={textValue || field.min || 0}
                    disabled={disabled}
                    onInput={(event: any) => onNumber(event.nativeEvent)}
                  />
                  <span className="min-w-10 rounded-lg bg-[#f4f2f8] px-2 py-1 text-center text-[11px] font-semibold text-[#4b465c]">
                    {textValue || 0}
                  </span>
                </div>
              ) : type === "number" ? (
                <div className="relative">
                  <input
                    id={inputId}
                    type="number"
                    className={cx([inputClass, numberUnit ? "pr-10" : ""])}
                    value={textValue}
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    disabled={disabled}
                    onInput={(event: any) => onNumber(event.nativeEvent)}
                  />
                  {numberUnit ? (
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#8a84a0]">
                      {numberUnit}
                    </span>
                  ) : null}
                </div>
              ) : type === "color" ? (
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    className="h-10 w-12 shrink-0 cursor-pointer appearance-none rounded-xl border-0 bg-[#f4f2f8] p-1"
                    value={colorValue}
                    disabled={disabled}
                    aria-label={`${label} color picker`}
                    onInput={(event: any) => onText(event.nativeEvent)}
                  />
                  <input
                    id={inputId}
                    type="text"
                    className={cx(inputClass)}
                    value={textValue}
                    disabled={disabled}
                    placeholder="#000000"
                    onInput={(event: any) => onText(event.nativeEvent)}
                  />
                </div>
              ) : type === "color_palette" ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    {each(palette, (swatch, __index) => (
                      <button
                        key={swatch.value}
                        type="button"
                        className={cx(
                          "size-8 rounded-full shadow-[inset_0_0_0_1px_rgba(40,30,70,.08)]",
                          cx(textValue === swatch.value ? "ring-2 ring-violet-500 ring-offset-2" : ""),
                        )}
                        style={cssStyle({ background: swatch.value })}
                        title={swatch.label}
                        disabled={disabled}
                        onClick={($event: any) => {
                          emitValue(swatch.value);
                        }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      className="h-10 w-12 shrink-0 cursor-pointer appearance-none rounded-xl border-0 bg-[#f4f2f8] p-1"
                      value={colorValue}
                      disabled={disabled}
                      onInput={(event: any) => onText(event.nativeEvent)}
                    />
                    <input
                      id={inputId}
                      type="text"
                      className={cx(inputClass)}
                      value={textValue}
                      disabled={disabled}
                      placeholder="#000000"
                      onInput={(event: any) => onText(event.nativeEvent)}
                    />
                  </div>
                </div>
              ) : type === "media" ? (
                <div className="space-y-2">
                  {textValue ? (
                    <div className="flex items-center gap-3 rounded-2xl bg-[#f6f4fa] p-2">
                      <img
                        src={mediaFileUrl(textValue)}
                        alt={label}
                        className="h-12 w-12 rounded-xl object-contain"
                      />
                      <p className="min-w-0 flex-1 truncate font-mono text-[11px] text-[#5c5872]">{textValue}</p>
                      <button
                        type="button"
                        className="text-[11px] font-semibold text-violet-700"
                        disabled={disabled}
                        onClick={($event: any) => {
                          bindings.mediaPickerOpen.value = true;
                        }}
                      >
                        Change
                      </button>
                      <button
                        type="button"
                        className="text-[11px] font-semibold text-[#6b6784]"
                        disabled={disabled}
                        onClick={($event: any) => {
                          emitValue("");
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="h-10 rounded-xl bg-[#f4f2f8] px-3 text-[12px] font-semibold text-[#232136]"
                      disabled={disabled}
                      onClick={($event: any) => {
                        bindings.mediaPickerOpen.value = true;
                      }}
                    >
                      {" Select media "}
                    </button>
                  )}
                  <MediaPicker
                    open={mediaPickerOpen}
                    multiple={false}
                    selected={mediaSelected}
                    onUpdateOpen={($event: any) => {
                      bindings.mediaPickerOpen.value = $event;
                    }}
                    onConfirm={onMediaConfirm}
                  />
                </div>
              ) : type === "typography" ? (
                <div className="space-y-2 rounded-2xl bg-[#f7f5fb] p-2.5">
                  <FontFamilyPicker
                    className={cx(inputClass)}
                    options={FONT_OPTIONS}
                    modelValue={typographyValue.fontFamily ?? ""}
                    disabled={disabled}
                    onUpdateModelValue={($event: any) => {
                      updateTypography("fontFamily", $event);
                    }}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      className={cx(inputClass)}
                      value={typographyValue.fontSize ?? ""}
                      disabled={disabled}
                      placeholder="Size"
                      onInput={($event: any) => {
                        updateTypography("fontSize", ($event.target as HTMLInputElement).value);
                      }}
                    />
                    <input
                      className={cx(inputClass)}
                      value={typographyValue.fontWeight ?? ""}
                      disabled={disabled}
                      placeholder="Weight"
                      onInput={($event: any) => {
                        updateTypography("fontWeight", ($event.target as HTMLInputElement).value);
                      }}
                    />
                    <input
                      className={cx(inputClass)}
                      value={typographyValue.lineHeight ?? ""}
                      disabled={disabled}
                      placeholder="Line height"
                      onInput={($event: any) => {
                        updateTypography("lineHeight", ($event.target as HTMLInputElement).value);
                      }}
                    />
                    <input
                      className={cx(inputClass)}
                      value={typographyValue.letterSpacing ?? ""}
                      disabled={disabled}
                      placeholder="Tracking"
                      onInput={($event: any) => {
                        updateTypography("letterSpacing", ($event.target as HTMLInputElement).value);
                      }}
                    />
                  </div>
                </div>
              ) : type === "spacing" ? (
                <div className="grid grid-cols-4 gap-2">
                  {each(["top", "bottom", "left", "right"], (side, __index) => (
                    <label key={side} className="text-center">
                      <input
                        type="number"
                        className="h-10 w-full rounded-xl border-0 bg-[#f4f2f8] px-1 text-center text-[13px] outline-none focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)]"
                        value={spacingNumber(side)}
                        disabled={disabled}
                        onInput={($event: any) => {
                          updateSpacing(side, `${($event.target as HTMLInputElement).value}px`);
                        }}
                      />
                      <span className="mt-1 block text-[10px] font-semibold capitalize text-[#8a84a0]">
                        {side}
                      </span>
                    </label>
                  ))}
                </div>
              ) : type === "repeater" ? (
                <div className="space-y-2">
                  {each(repeaterRows, (row, index) => (
                    <div key={index} className="space-y-2 rounded-2xl bg-[#f7f5fb] p-2.5">
                      {each(repeaterFields, (item, __index) => (
                        <ThemeFieldControl
                          key={item.key}
                          field={item}
                          modelValue={row[item.key]}
                          disabled={disabled}
                          viewport={viewport}
                          onUpdateModelValue={($event: any) => {
                            updateRepeater(index, item.key, $event);
                          }}
                        />
                      ))}
                      <button
                        type="button"
                        className="text-[10px] font-semibold text-[#6d687c]"
                        disabled={disabled}
                        onClick={($event: any) => {
                          removeRepeaterRow(index);
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="text-[11px] font-semibold text-violet-700"
                    disabled={disabled}
                    onClick={addRepeaterRow}
                  >
                    Add item
                  </button>
                </div>
              ) : (
                <input
                  id={inputId}
                  type="text"
                  inputMode={type === "url" ? "url" : undefined}
                  className={cx(inputClass)}
                  value={textValue}
                  disabled={disabled}
                  placeholder={field.placeholder ?? (type === "url" ? "https://" : undefined)}
                  onInput={(event: any) => onText(event.nativeEvent)}
                />
              )}
            </>
          )}
          {field.description && type !== "boolean" ? (
            <p className="text-[11px] leading-4 text-[#8a84a0]">{field.description}</p>
          ) : null}
          {error ? <p className="text-[11.5px] font-medium text-red-600">{error}</p> : null}
        </div>
      </>
    );
  };
});
export default ThemeFieldControl;
