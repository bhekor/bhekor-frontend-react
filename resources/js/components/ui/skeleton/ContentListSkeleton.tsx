import { screen, viewValues, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Skeleton } from "@/components/controls";
import { derived } from "@/model";

const ContentListSkeleton = screen(function ContentListSkeletonController(ctx) {
  const props = ctx.defaults<{
    view?: "list" | "grid";
    variant?: "posts" | "pages";
    rows?: number;
  }>()({
    view: "list",
    variant: "posts",
    rows: 6,
  });
  const rowIndexes = derived(() => Array.from({ length: Math.max(1, props.rows) }, (_, index) => index));
  const bindings = { props, rowIndexes };
  return ($slots) => {
    const { props, rowIndexes } = viewValues(bindings);
    const { view, variant, rows } = props;
    return (
      <>
        {view === "list" ? (
          <section
            className="overflow-hidden rounded-[13px] border border-[#e2dfeb]/70 bg-white"
            role="status"
            aria-live="polite"
            aria-label="Loading content"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] table-fixed text-left text-[13px]">
                {variant === "posts" ? (
                  <colgroup>
                    <col className="w-12" />
                    <col className="w-[34%]" />
                    <col className="w-[10%]" />
                    <col className="w-[15%]" />
                    <col className="w-[12%]" />
                    <col className="w-[11%]" />
                    <col className="w-[12%]" />
                    <col className="w-14" />
                  </colgroup>
                ) : (
                  <colgroup>
                    <col className="w-12" />
                    <col className="w-[38%]" />
                    <col className="w-[15%]" />
                    <col className="w-[13%]" />
                    <col className="w-[22%]" />
                    <col className="w-[12%]" />
                  </colgroup>
                )}
                <thead className="h-[44px] border-b border-[#e8e5ef]/70 bg-[#fcfbfe]">
                  <tr>
                    <th className="px-4">
                      <Skeleton className="size-[18px] rounded-[6px]" />
                    </th>
                    <th className="px-3">
                      <Skeleton className="h-3.5 w-16" />
                    </th>
                    <th className="px-3">
                      <Skeleton className="h-3.5 w-20" />
                    </th>
                    <th className="px-3">
                      <Skeleton className="h-3.5 w-14" />
                    </th>
                    <th className="px-3">
                      <Skeleton className="h-3.5 w-16" />
                    </th>
                    {variant === "posts" ? (
                      <th className="px-3">
                        <Skeleton className="h-3.5 w-14" />
                      </th>
                    ) : null}
                    {variant === "posts" ? (
                      <th className="px-3">
                        <Skeleton className="h-3.5 w-12" />
                      </th>
                    ) : null}
                    <th className="px-3">
                      <Skeleton className="mx-auto h-3.5 w-12" />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {each(rowIndexes, (index, __index) => (
                    <tr
                      key={index}
                      className={cx(
                        "border-b border-[#ebe9f1]/75 last:border-0",
                        cx(variant === "posts" ? "h-[68px]" : "h-[62px]"),
                      )}
                    >
                      <td className="px-4">
                        <Skeleton className="size-[18px] rounded-[6px]" />
                      </td>
                      <td className="px-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <Skeleton
                            className={cx(
                              "shrink-0 rounded-[8px]",
                              cx(variant === "posts" ? "h-[48px] w-[78px]" : "h-[48px] w-[88px]"),
                            )}
                          />
                          <div className="min-w-0 flex-1 space-y-2">
                            <Skeleton className="h-4 w-[70%]" />
                            <Skeleton className="h-3 w-[45%]" />
                          </div>
                        </div>
                      </td>
                      <td className="px-3">
                        <Skeleton className="h-7 w-[88px] rounded-[8px]" />
                      </td>
                      <td className="px-3">
                        <Skeleton className="h-7 w-[72px] rounded-full" />
                      </td>
                      <td className="px-3">
                        <div className="flex items-center gap-2.5">
                          <Skeleton className="size-8 shrink-0 rounded-full" />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <Skeleton className="h-3 w-[70%]" />
                            <Skeleton className="h-3 w-[50%]" />
                          </div>
                        </div>
                      </td>
                      {variant === "posts" ? (
                        <>
                          <td className="px-3">
                            <Skeleton className="h-7 w-[86px] rounded-full" />
                          </td>
                          <td className="px-3">
                            <Skeleton className="h-8 w-[72px]" />
                          </td>
                          <td className="px-3">
                            <Skeleton className="ml-auto size-8 rounded-md" />
                          </td>
                        </>
                      ) : (
                        <td className="px-2">
                          <div className="flex items-center justify-center gap-1">
                            <Skeleton className="size-8 rounded-md" />
                            <Skeleton className="size-8 rounded-md" />
                            <Skeleton className="size-8 rounded-md" />
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <section
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
            role="status"
            aria-live="polite"
            aria-label="Loading content"
          >
            {each(rowIndexes, (index, __index) => (
              <article key={index} className="overflow-hidden rounded-[13px] border border-[#e2dfeb]/70 bg-white">
                <Skeleton className="h-36 w-full rounded-none" />
                <div className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-2">
                      <Skeleton className="h-4 w-[80%]" />
                      <Skeleton className="h-3 w-[55%]" />
                    </div>
                    <Skeleton className="size-4 shrink-0 rounded-[5px]" />
                  </div>
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-6 w-20 rounded-md" />
                    <Skeleton className="h-3 w-14" />
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}
      </>
    );
  };
});
export default ContentListSkeleton;
