import { screen, viewValues } from "@/model";
import { Select, type SelectOption } from "@/components/controls";
import { derived } from "@/model";

const SettingsSelect = screen(function SettingsSelectController(ctx) {
  const props = ctx.inputs<{
    options: readonly (string | SelectOption)[];
    label: string;
    disabled?: boolean;
    placeholder?: string;
    id?: string;
  }>();
  const value = ctx.model<string>();
  const choices = derived(() =>
    props.options.map((option) => (typeof option === "string" ? { label: option, value: option } : option)),
  );
  const bindings = { props, value, choices };
  return ($slots) => {
    const { props, value, choices } = viewValues(bindings);
    const { options, label, disabled, placeholder, id } = props;
    return (
      <>
        <Select
          id={id}
          modelValue={value}
          onUpdateModelValue={($value: any) => {
            bindings.value.value = $value;
          }}
          aria-label={label}
          disabled={disabled}
          placeholder={placeholder}
          options={choices}
          className="h-[37px] w-full min-w-0 rounded-[9px] border-0 bg-[var(--admin-control-fill)] px-3 text-[13px] font-normal hover:bg-[var(--admin-control-fill-hover)]"
          contentClass="max-w-[calc(100vw-2rem)]"
        />
      </>
    );
  };
});
export default SettingsSelect;
