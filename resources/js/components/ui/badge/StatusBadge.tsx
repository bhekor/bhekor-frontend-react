import { screen, viewValues } from "@/model";
import { cn as cx } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { derived, type HTMLAttributes } from "@/model";
import { Badge } from "@/components/controls";

const StatusBadge = screen(function StatusBadgeController(ctx) {
  const props = ctx.inputs<{
    status: string;
    label?: string;
    class?: HTMLAttributes["class"];
  }>();
  const normalized = derived(() => props.status.toLowerCase());
  const displayLabel = derived(() => {
    if (props.label) {
      return props.label;
    }
    if (normalized.value === "published") return "Published";
    if (normalized.value === "scheduled") return "Scheduled";
    if (normalized.value === "pending_review") return "Pending review";
    if (normalized.value === "archived") return "Archived";
    if (normalized.value === "trash" || normalized.value === "deleted") return "Trash";
    return "Draft";
  });
  const variant = derived(() => {
    if (normalized.value === "published") return "success" as const;
    if (normalized.value === "scheduled") return "warning" as const;
    return "neutral" as const;
  });
  const dotClass = derived(() => {
    if (normalized.value === "published") return "bg-[#20a64a]";
    if (normalized.value === "scheduled") return "bg-[#e7a20c]";
    return "bg-[#89879c]";
  });
  const bindings = { props, normalized, displayLabel, variant, dotClass };
  return ($slots) => {
    const { props, normalized, displayLabel, variant, dotClass } = viewValues(bindings);
    const { status, label } = props;
    return (
      <>
        <Badge variant={variant} className={cx(cn("whitespace-nowrap", props.class))}>
          <span className={cx("size-2 shrink-0 rounded-full", cx(dotClass))} aria-hidden="true" /> {displayLabel}
        </Badge>
      </>
    );
  };
});
export default StatusBadge;
