import { screen, viewValues, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { derived } from "@/model";

const ThemeAlertBanner = screen(function ThemeAlertBannerController(ctx) {
  const props = ctx.defaults<{
    variant?: "success" | "error" | "warning" | "info";
    title?: string;
    message: string;
    dismissible?: boolean;
  }>()({
    variant: "info",
    dismissible: true,
  });
  const emit = ctx.emit;
  const Icon = derived(() => {
    switch (props.variant) {
      case "success":
        return CheckCircle2;
      case "error":
        return XCircle;
      case "warning":
        return AlertTriangle;
      default:
        return Info;
    }
  });
  const shellClass = derived(() => {
    switch (props.variant) {
      case "success":
        return "border-emerald-200 bg-emerald-50 text-emerald-950";
      case "error":
        return "border-red-200 bg-red-50 text-red-950";
      case "warning":
        return "border-amber-200 bg-amber-50 text-amber-950";
      default:
        return "border-violet-200 bg-[#f7f2ff] text-[#2a1848]";
    }
  });
  const iconClass = derived(() => {
    switch (props.variant) {
      case "success":
        return "text-emerald-600";
      case "error":
        return "text-red-600";
      case "warning":
        return "text-amber-600";
      default:
        return "text-violet-700";
    }
  });
  const titleClass = derived(() => {
    switch (props.variant) {
      case "success":
        return "text-emerald-900";
      case "error":
        return "text-red-900";
      case "warning":
        return "text-amber-950";
      default:
        return "text-[#1d1333]";
    }
  });
  const bodyClass = derived(() => {
    switch (props.variant) {
      case "success":
        return "text-emerald-800/90";
      case "error":
        return "text-red-800/90";
      case "warning":
        return "text-amber-900/90";
      default:
        return "text-[#3d2f5c]/90";
    }
  });
  const bindings = { props, emit, Icon, shellClass, iconClass, titleClass, bodyClass };
  return ($slots) => {
    const { props, emit, Icon, shellClass, iconClass, titleClass, bodyClass } = viewValues(bindings);
    const { variant, title, message, dismissible } = props;
    return (
      <>
        <div
          className={cx(
            "flex items-start gap-3 rounded-[12px] border px-4 py-3 shadow-[0_1px_2px_rgba(23,22,38,0.04)]",
            cx(shellClass),
          )}
          role={variant === "error" ? "alert" : "status"}
        >
          <Dynamic as={Icon} className={cx("mt-0.5 size-5 shrink-0", cx(iconClass))} aria-hidden="true" />
          <div className="min-w-0 flex-1">
            {title ? <p className={cx("text-[13px] font-semibold leading-5", cx(titleClass))}>{title}</p> : null}
            <p className={cx("text-[13px] leading-5", cx([bodyClass, title ? "mt-0.5" : ""]))}>{message}</p>
            {$slots.children ? <div className="mt-2">{$slots.children ?? <></>}</div> : null}
          </div>
          {dismissible ? (
            <button
              type="button"
              className="grid size-7 shrink-0 place-items-center rounded-md opacity-70 transition hover:bg-black/5 hover:opacity-100"
              aria-label="Dismiss"
              onClick={($event: any) => {
                emit("dismiss");
              }}
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>
      </>
    );
  };
});
export default ThemeAlertBanner;
