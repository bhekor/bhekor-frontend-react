import { screen, viewValues } from "@/model";
import { cn as cx } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { Search } from "lucide-react";
import type { HTMLAttributes } from "@/model";

const SearchField = screen(function SearchFieldController(ctx) {
  const props = ctx.defaults<{
    modelValue?: string;
    placeholder?: string;
    ariaLabel?: string;
    class?: HTMLAttributes["class"];
    inputClass?: HTMLAttributes["class"];
  }>()({
    modelValue: "",
    placeholder: "Search…",
    ariaLabel: "Search",
  });
  const emit = ctx.emit;
  const bindings = { props, emit };
  return ($slots) => {
    const { props, emit } = viewValues(bindings);
    const { modelValue, placeholder, ariaLabel, inputClass } = props;
    return (
      <>
        <label
          className={cx(
            cn(
              "flex h-[42px] min-w-[230px] max-w-[342px] flex-1 items-center gap-2.5 rounded-[10px] border border-[#d9d5e7]/75 bg-white px-3.5 text-slate-500",
              props.class,
            ),
          )}
        >
          <Search className="size-[18px] shrink-0" aria-hidden="true" />
          <input
            value={modelValue}
            placeholder={placeholder}
            aria-label={ariaLabel}
            className={cx(
              cn(
                "w-full border-0 bg-transparent p-0 text-sm text-slate-800 outline-none placeholder:text-slate-500 focus:ring-0",
                props.inputClass,
              ),
            )}
            onInput={($event: any) => {
              emit("update:modelValue", ($event.target as HTMLInputElement).value);
            }}
            onKeyDown={($event: any) => {
              if ($event.key !== "Enter") return;
              $event.preventDefault();
              emit("submit");
            }}
          />
        </label>
      </>
    );
  };
});
export default SearchField;
