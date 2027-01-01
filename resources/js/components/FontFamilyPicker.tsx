import { screen, viewValues, each, cssStyle } from "@/model";
import { googleFamilies, loadFonts } from "@/lib/google-fonts";
import { field, controlId, observe } from "@/model";

const FontFamilyPicker = screen(function FontFamilyPickerController(ctx) {
  const props = ctx.inputs<{
    modelValue: string;
    options?: { label: string; value: string }[];
  }>();
  const emit = ctx.emit;
  const list = controlId();
  const active = field(false);
  const system = [
    "system-ui",
    "Arial",
    "Georgia",
    "Verdana",
    "Times New Roman",
    "monospace",
    "sans-serif",
    "serif",
  ];
  observe(() => props.modelValue, loadFonts, { immediate: true });
  const bindings = { props, emit, list, active, system };
  return ($slots) => {
    const { props, emit, list, active, system } = viewValues(bindings);
    const { modelValue, options } = props;
    const { modelValue: _value, options: _options, onUpdateModelValue: _update, ...inputAttributes } = ctx.attributes;
    return (
      <>
        <div className="min-w-0">
          <input
            aria-label="Font family"
            {...inputAttributes}
            placeholder="Search fonts…"
            autoComplete="off"
            list={list}
            value={modelValue}
            style={cssStyle({ fontFamily: modelValue })}
            onFocus={($event: any) => {
              bindings.active.value = true;
              ($event.target as HTMLInputElement).select();
            }}
            onBlur={($event: any) => {
              bindings.active.value = false;
            }}
            onChange={($event: any) => {
              emit("update:modelValue", ($event.target as HTMLInputElement).value.trim());
            }}
          />
          <datalist id={list}>
            {active ? (
              <>
                {each(options, (option, __index) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
                {each(system, (family, __index) => (
                  <option key={family} value={family}>
                    System
                  </option>
                ))}
                {each(googleFamilies, (family, __index) => (
                  <option key={family} value={family}>
                    Google Fonts
                  </option>
                ))}
              </>
            ) : null}
          </datalist>
        </div>
      </>
    );
  };
});
export default FontFamilyPicker;
