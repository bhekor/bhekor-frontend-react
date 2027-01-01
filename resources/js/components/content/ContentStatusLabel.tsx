import { screen, viewValues } from "@/model";
import { cn as cx } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { ContentStatus } from "@/types/content";
import { derived } from "@/model";

const ContentStatusLabel = screen(function ContentStatusLabelController(ctx) {
  const props = ctx.inputs<{
    status: ContentStatus | string;
  }>();
  const label = derived(() => {
    switch (props.status) {
      case "draft":
        return "Draft";
      case "pending_review":
        return "Pending review";
      case "scheduled":
        return "Scheduled";
      case "published":
        return "Published";
      case "archived":
        return "Archived";
      case "unpublished":
        return "Unpublished";
      default:
        return props.status;
    }
  });
  const toneClass = derived(() => {
    switch (props.status) {
      case "published":
        return "text-emerald-700 dark:text-emerald-400";
      case "scheduled":
        return "text-amber-700 dark:text-amber-400";
      case "pending_review":
        return "text-sky-700 dark:text-sky-400";
      case "archived":
        return "text-rose-700 dark:text-rose-400";
      case "unpublished":
        return "text-rose-700 dark:text-rose-400";
      default:
        return "text-muted-foreground";
    }
  });
  const bindings = { props, label, toneClass };
  return ($slots) => {
    const { props, label, toneClass } = viewValues(bindings);
    const { status } = props;
    return (
      <>
        <span className={cx(cn("text-sm font-medium capitalize", toneClass))}>{label}</span>
      </>
    );
  };
});
export default ContentStatusLabel;
