import { screen, viewValues, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { derived, type HTMLAttributes } from "@/model";

const Pagination = screen(function PaginationController(ctx) {
  const props = ctx.defaults<{
    page: number;
    totalPages: number;
    windowSize?: number;
    disabled?: boolean;
    class?: HTMLAttributes["class"];
  }>()({
    windowSize: 5,
    disabled: false,
    totalPages: 1,
  });
  const emit = ctx.emit;
  const safeTotal = derived(() => Math.max(1, props.totalPages));
  const pages = derived(() => {
    const total = safeTotal.value;
    const size = Math.max(1, props.windowSize);
    if (total <= size) {
      return Array.from({ length: total }, (_, index) => index + 1);
    }
    const half = Math.floor(size / 2);
    let start = Math.max(1, props.page - half);
    let end = start + size - 1;
    if (end > total) {
      end = total;
      start = Math.max(1, end - size + 1);
    }
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  });
  const showEllipsis = derived(
    () => safeTotal.value > props.windowSize && (pages.value.at(-1) ?? 0) < safeTotal.value,
  );
  function go(page: number) {
    if (props.disabled || page < 1 || page > safeTotal.value || page === props.page) {
      return;
    }
    emit("update:page", page);
    emit("change", page);
  }
  const bindings = { props, emit, safeTotal, pages, showEllipsis };
  return ($slots) => {
    const { props, emit, safeTotal, pages, showEllipsis } = viewValues(bindings);
    const { page, totalPages, windowSize, disabled } = props;
    return (
      <>
        <div
          className={cx(
            cn("flex h-[40px] items-center rounded-[10px] border border-[#d9d5e7]/75 bg-white px-1", props.class),
          )}
        >
          <button
            type="button"
            className="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40"
            disabled={disabled || page <= 1}
            aria-label="Previous page"
            onClick={($event: any) => {
              go(page - 1);
            }}
          >
            <ChevronLeft className="size-4" />
          </button>
          {each(pages, (number, __index) => (
            <button
              key={number}
              type="button"
              className={cx(
                "size-8 rounded-md text-sm",
                cx(
                  page === number
                    ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] font-semibold text-white"
                    : "hover:bg-violet-50",
                ),
              )}
              disabled={disabled}
              onClick={($event: any) => {
                go(number);
              }}
            >
              {number}
            </button>
          ))}
          {showEllipsis ? <span className="px-1">…</span> : null}
          {showEllipsis ? (
            <button
              type="button"
              className="size-8 rounded-md text-sm hover:bg-violet-50"
              disabled={disabled}
              onClick={($event: any) => {
                go(safeTotal);
              }}
            >
              {safeTotal}
            </button>
          ) : null}
          <button
            type="button"
            className="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40"
            disabled={disabled || page >= safeTotal}
            aria-label="Next page"
            onClick={($event: any) => {
              go(page + 1);
            }}
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </>
    );
  };
});
export default Pagination;
