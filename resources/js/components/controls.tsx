import React, { forwardRef } from "react";
import * as D from "@radix-ui/react-dialog";
import * as M from "@radix-ui/react-dropdown-menu";
import { Slot } from "@radix-ui/react-slot";
import { Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
export { default as Pagination } from "./ui/pagination/Pagination";
export { default as ConfirmDialog } from "./ui/confirm-dialog/ConfirmDialog";
export { default as StatusBadge } from "./ui/badge/StatusBadge";
export { default as Select, type SelectOption } from "./ui/select/Select";
export { default as SearchField } from "./ui/filter-bar/SearchField";
export { default as FilterBar } from "./ui/filter-bar/FilterBar";
export { default as ContentListSkeleton } from "./ui/skeleton/ContentListSkeleton";
export { default as EmptyState } from "./ui/empty-state/EmptyState";
type Props = Record<string, any>;
const base =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50 disabled:pointer-events-none [&_svg]:size-4";
const variants: Record<string, string> = {
  default: "bg-violet-700 text-white hover:bg-violet-800",
  outline: "border border-slate-200 bg-white hover:bg-slate-50 dark:bg-neutral-900 dark:border-neutral-700",
  ghost: "hover:bg-slate-100 dark:hover:bg-neutral-800",
  destructive: "bg-red-600 hover:bg-red-700 text-white",
  secondary: "bg-slate-100 dark:bg-neutral-800",
  link: "text-violet-700 underline-offset-4 hover:underline",
};
export const Button = forwardRef<HTMLButtonElement, Props>(
  (
    {
      variant = "default",
      size,
      loading,
      icon: Icon,
      disabled,
      displayVariant,
      asChild,
      className,
      children,
      ...attrs
    },
    ref,
  ) => {
    const Tag = asChild ? Slot : "button";
    return (
      <Tag
        {...attrs}
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          base,
          variants[variant],
          size === "icon" ? "size-9" : size === "sm" ? "h-8 px-3" : size === "lg" ? "h-10 px-6" : "h-9 px-4",
          className,
        )}
      >
        {asChild ? (
          children
        ) : (
          <>
            {loading ? <Loader2 className="animate-spin" /> : Icon ? <Icon /> : null}
            {displayVariant !== "icon-only" && children}
          </>
        )}
      </Tag>
    );
  },
);
export const PrimaryButton = Button;
const control =
  "w-full rounded-md border border-slate-200 bg-transparent px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-400 disabled:opacity-50 dark:border-neutral-700";
function input(tag: "input" | "textarea") {
  return forwardRef<any, Props>(({ modelValue, onUpdateModelValue, onChange, className, ...rest }, ref) =>
    React.createElement(tag, {
      ...rest,
      ref,
      className: cn(control, tag === "input" ? "h-9" : "min-h-20", className),
      ...(onUpdateModelValue || modelValue != null ? { value: modelValue ?? "" } : {}),
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
        onUpdateModelValue?.(
          e.target.type === "number" && e.target.value !== "" ? Number(e.target.value) : e.target.value,
        );
        onChange?.(e);
      },
    }),
  );
}
export const Input = input("input"),
  Textarea = input("textarea");
export { Checkbox } from "./ui/checkbox/Checkbox";
function primitive(tag: string, style: string) {
  return forwardRef<any, Props>(({ className, variant, asChild, ...rest }, ref) =>
    React.createElement(asChild ? Slot : tag, { ...rest, ref, className: cn(style, className) }),
  );
}
export const Label = primitive("label", "text-sm font-medium"),
  Skeleton = primitive("div", "animate-pulse rounded-md bg-slate-200 dark:bg-neutral-800"),
  Badge = primitive(
    "span",
    "inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-xs font-medium dark:bg-neutral-800",
  ),
  Separator = primitive("hr", "my-4 border-slate-200"),
  Avatar = primitive(
    "span",
    "inline-flex size-9 items-center justify-center overflow-hidden rounded-full bg-violet-100 text-violet-800",
  ),
  AvatarFallback = primitive("span", "text-sm font-semibold");
export const Card = primitive("section", "rounded-xl border bg-white dark:bg-neutral-900 shadow-sm"),
  CardHeader = primitive("div", "flex flex-col gap-2 p-6"),
  CardTitle = primitive("h3", "text-lg font-semibold"),
  CardDescription = primitive("p", "text-sm text-slate-500"),
  CardFooter = primitive("div", "flex items-center p-6 pt-0"),
  CardContent = primitive("div", "p-6 pt-0");
export const Dialog = ({ onUpdateOpen, ...props }: Props) => <D.Root {...props} onOpenChange={onUpdateOpen} />;
export const DialogTitle = D.Title,
  DialogDescription = D.Description,
  DialogTrigger = D.Trigger,
  DialogClose = D.Close;
export const DialogHeader = primitive("div", "space-y-2"),
  DialogFooter = primitive("div", "flex justify-end gap-2");
export function DialogContent({ children, className, ...props }: Props) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-[100] bg-black/50" />
      <D.Content
        className={cn(
          "fixed top-1/2 left-1/2 z-[101] grid max-h-[90dvh] w-[95vw] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-xl border bg-white p-6 shadow-xl dark:bg-neutral-900",
          className,
        )}
        {...props}
      >
        {children}
        <D.Close aria-label="Close" className="absolute right-4 top-4">
          <X size={16} />
        </D.Close>
      </D.Content>
    </D.Portal>
  );
}
export const DropdownMenu = ({ onUpdateOpen, ...props }: Props) => (
  <M.Root {...props} onOpenChange={onUpdateOpen} />
);
export const DropdownMenuTrigger = M.Trigger;
export function DropdownMenuContent({ className, ...props }: Props) {
  return (
    <M.Portal>
      <M.Content
        sideOffset={4}
        className={cn(
          "z-[120] min-w-36 rounded-lg border bg-white p-1 text-sm shadow-lg dark:bg-neutral-900",
          className,
        )}
        {...props}
      />
    </M.Portal>
  );
}
export function DropdownMenuItem({ className, ...props }: Props) {
  return (
    <M.Item
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded px-2 py-2 outline-none focus:bg-violet-100 data-[disabled]:opacity-50 dark:focus:bg-neutral-700",
        className,
      )}
      {...props}
    />
  );
}
export const DropdownMenuSeparator = primitive("hr", "my-1 border-slate-200");
export function TransitionRoot({ show, children }: Props) {
  return show ? children : null;
}
