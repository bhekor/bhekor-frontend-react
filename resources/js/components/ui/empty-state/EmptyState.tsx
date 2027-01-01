import { screen, viewValues } from "@/model";
import { cn as cx } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { HTMLAttributes } from "@/model";

const EmptyState = screen(function EmptyStateController(ctx) {
  const props = ctx.inputs<{
    title?: string;
    description?: string;
    class?: HTMLAttributes["class"];
  }>();
  const bindings = { props };
  return ($slots) => {
    const { props } = viewValues(bindings);
    const { title, description } = props;
    return (
      <>
        <div
          className={cx(
            cn(
              "flex flex-col items-center justify-center rounded-[13px] border border-dashed border-[#e2dfeb] bg-white px-6 py-14 text-center",
              props.class,
            ),
          )}
        >
          {$slots.icon ? <div className="mb-4 text-violet-600">{$slots.icon ?? <></>}</div> : null}
          <h2 className="text-base font-semibold text-[#171626]">{title ?? "Nothing here yet"}</h2>
          <p className="mt-1 max-w-md text-sm text-slate-600">
            {$slots.children ?? <>{description ?? "Create an item to get started."}</>}
          </p>
          {$slots.action ? <div className="mt-5">{$slots.action ?? <></>}</div> : null}
        </div>
      </>
    );
  };
});
export default EmptyState;
