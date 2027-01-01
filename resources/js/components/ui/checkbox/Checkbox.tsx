import {
  forwardRef,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ComponentPropsWithoutRef,
} from "react";
import { cn } from "@/lib/utils";
import "./checkbox.css";

type Value = boolean | "indeterminate";
type Props = Omit<ComponentPropsWithoutRef<"input">, "size" | "checked" | "type"> & {
  checked?: Value;
  modelValue?: Value;
  size?: "default" | "sm";
  onUpdateChecked?: (checked: boolean) => void;
  onUpdateModelValue?: (checked: boolean) => void;
};

export const Checkbox = forwardRef<HTMLInputElement, Props>(function Checkbox(
  { checked, modelValue, size, onChange, onUpdateChecked, onUpdateModelValue, className, ...attrs },
  ref,
) {
  const input = useRef<HTMLInputElement>(null);
  const value = checked ?? modelValue;
  const mixed = value === "indeterminate";
  useImperativeHandle(ref, () => input.current!, []);
  useLayoutEffect(() => {
    input.current!.indeterminate = mixed;
  });
  return (
    <input
      {...attrs}
      type="checkbox"
      role="checkbox"
      ref={input}
      checked={value === "indeterminate" ? false : value}
      aria-checked={mixed ? "mixed" : value}
      data-state={mixed ? "indeterminate" : value ? "checked" : "unchecked"}
      className={cn(
        "admin-checkbox peer shrink-0 cursor-pointer appearance-none border border-[#a7a3b8] bg-white transition-colors hover:border-violet-400 focus-visible:ring-2 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "size-4 rounded-[5px]" : "size-[18px] rounded-[6px]",
        className,
      )}
      onChange={(event) => {
        const next = event.currentTarget.checked;
        onUpdateChecked?.(next);
        onUpdateModelValue?.(next);
        onChange?.(event);
      }}
    />
  );
});
