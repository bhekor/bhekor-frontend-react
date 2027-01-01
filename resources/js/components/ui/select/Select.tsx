import { screen, viewValues, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/controls";
import { cn } from "@/lib/utils";
import { Check, ChevronDown } from "lucide-react";
import { derived, type HTMLAttributes } from "@/model";
export interface SelectOption {
  label: string;
  value: string | number;
  disabled?: boolean;
}
const Select = screen(function SelectController(ctx) {
  const props = ctx.defaults<{
    modelValue?: string | number | null;
    options?: SelectOption[];
    placeholder?: string;
    disabled?: boolean;
    id?: string;
    name?: string;
    ariaLabel?: string;
    "aria-label"?: string;
    class?: HTMLAttributes["class"];
    contentClass?: HTMLAttributes["class"];
    size?: "default" | "sm";
  }>()({
    modelValue: "",
    options: () => [],
    placeholder: "Select…",
    disabled: false,
    size: "default",
  });
  const emit = ctx.emit;
  const stringValue = derived(() => String(props.modelValue ?? ""));
  const selectedLabel = derived(() => {
    const match = props.options.find((option) => String(option.value) === stringValue.value);
    if (match) {
      return match.label;
    }
    return props.placeholder;
  });
  const isPlaceholder = derived(() => !props.options.some((option) => String(option.value) === stringValue.value));
  const triggerClass = derived(() =>
    cn(
      "inline-flex w-full items-center justify-between gap-2 rounded-[10px] border border-[#d9d5e7]/75 bg-white text-left text-sm font-medium outline-none transition-colors",
      "hover:border-[#c9c3da] focus-visible:border-violet-400 focus-visible:ring-2 focus-visible:ring-violet-200",
      "disabled:cursor-not-allowed disabled:opacity-50",
      props.size === "sm" ? "h-[40px] min-w-[145px] px-3" : "h-[42px] min-w-[160px] px-3.5",
      isPlaceholder.value ? "text-slate-500" : "text-slate-800",
      props.class,
    ),
  );
  function onSelect(value: string | number) {
    const next = String(value);
    emit("update:modelValue", next);
    emit("change", next);
  }
  const bindings = { props, emit, stringValue, selectedLabel, isPlaceholder, triggerClass };
  return ($slots) => {
    const { props, emit, stringValue, selectedLabel, isPlaceholder, triggerClass } = viewValues(bindings);
    const { modelValue, options, placeholder, disabled, id, name, ariaLabel, contentClass, size } = props;
    return (
      <>
        <div className="relative inline-flex min-w-0">
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild disabled={disabled}>
              <button
                id={id}
                type="button"
                name={name}
                aria-label={props["aria-label"] ?? ariaLabel}
                disabled={disabled}
                className={cx(triggerClass)}
              >
                <span className="min-w-0 flex-1 truncate">{selectedLabel}</span>
                <ChevronDown className="size-4 shrink-0 text-slate-500" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className={cx(
                cn(
                  "z-50 max-h-72 min-w-[var(--radix-dropdown-menu-trigger-width)] overflow-y-auto rounded-[12px] border border-[#e5e1ed] bg-white p-1.5 text-slate-800 shadow-[0_12px_32px_rgba(23,22,38,0.12)]",
                  props.contentClass,
                ),
              )}
            >
              {each(options, (option, __index) => (
                <DropdownMenuItem
                  key={String(option.value)}
                  disabled={option.disabled}
                  className={cx(
                    cn(
                      "relative flex cursor-pointer select-none items-center rounded-[8px] py-2 pl-3 pr-9 text-sm outline-none transition-colors",
                      "focus:bg-violet-50 focus:text-[#4c1d95]",
                      stringValue === String(option.value) && "bg-[#f5efff] font-semibold text-[#6423c5]",
                    ),
                  )}
                  onSelect={($event: any) => {
                    onSelect(option.value);
                  }}
                >
                  <span className="truncate">{option.label}</span>
                  {stringValue === String(option.value) ? (
                    <Check
                      className="absolute right-2.5 size-3.5 shrink-0 stroke-[2.5] text-violet-600"
                      aria-hidden="true"
                    />
                  ) : null}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </>
    );
  };
});
export default Select;
