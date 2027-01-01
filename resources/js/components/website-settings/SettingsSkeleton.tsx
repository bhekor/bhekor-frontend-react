import { screen, viewValues, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Skeleton } from "@/components/controls";
import { derived } from "@/model";
import "./SettingsSkeleton.css";

const SettingsSkeleton = screen(function SettingsSkeletonController(ctx) {
  const props = ctx.inputs<{ count?: number; layout?: "overview" | "form" | "general" | "seo" | "reading" }>();
  const columns = derived(() => {
    switch (props.layout) {
      case "overview":
        return [[6, 7]];
      case "form":
        return [[5]];
      case "general":
        return [
          [4, 5],
          [4, 4],
        ];
      case "seo":
        return [
          [3, 3, 2],
          [3, 3, 2],
        ];
      case "reading":
        return [
          [5, 5],
          [3, 3, 1],
        ];
      default:
        return [
          [4, 4],
          [4, 4],
        ];
    }
  });
  const bindings = { props, columns };
  return ($slots) => {
    const { props, columns } = viewValues(bindings);
    const { count, layout } = props;
    return (
      <>
        <div
          data-scbff319d2=""
          role="status"
          className={cx(
            "settings-loading grid min-w-0 content-start gap-4",
            cx({
              "xl:grid-cols-[minmax(0,2.25fr)_minmax(360px,1fr)]": layout === "overview",
              "xl:grid-cols-[minmax(0,1.62fr)_minmax(360px,1fr)]": layout === "general",
              "xl:grid-cols-2": !layout || layout === "reading" || layout === "seo",
            }),
          )}
        >
          <span data-scbff319d2="" className="sr-only">
            Loading settings…
          </span>
          {layout === "overview" ? (
            <div data-scbff319d2="">
              <div data-scbff319d2="" className="mb-5 flex items-center gap-4">
                <Skeleton className="size-11 rounded-xl" />
                <div data-scbff319d2="" className="flex-1 space-y-2">
                  <Skeleton className="h-6 w-28" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              </div>
              <div data-scbff319d2="" className="grid gap-3.5 sm:grid-cols-2">
                {each(count, (item, __index) => (
                  <div
                    data-scbff319d2=""
                    key={item}
                    className="settings-surface flex min-h-[84px] items-center gap-3 rounded-xl bg-white p-3"
                  >
                    <Skeleton className="size-[50px] rounded-xl" />
                    <div data-scbff319d2="" className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-1/2" />
                      <Skeleton className="h-3 w-5/6" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          {each(columns, (cards, column) => (
            <div data-scbff319d2="" key={column} className="grid content-start gap-3.5">
              {each(cards, (rows, idx) => (
                <div data-scbff319d2="" key={idx} className="settings-surface rounded-[14px] bg-white p-4">
                  <div data-scbff319d2="" className="mb-4 flex items-center gap-3">
                    <Skeleton className="size-10 rounded-[10px]" />
                    <div data-scbff319d2="" className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-2/5" />
                      <Skeleton className="h-3 w-3/4" />
                    </div>
                  </div>
                  <div data-scbff319d2="" className="space-y-2">
                    {each(rows, (row, __index) => (
                      <div data-scbff319d2="" key={row} className="grid grid-cols-[1fr_1.8fr] items-center gap-3">
                        <Skeleton className={cx("h-3", cx(row % 2 ? "w-3/4" : "w-1/2"))} />
                        <Skeleton
                          className={cx("rounded-[9px]", cx(layout === "overview" ? "h-6 w-4/5" : "h-[37px]"))}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </>
    );
  };
});
export default SettingsSkeleton;
