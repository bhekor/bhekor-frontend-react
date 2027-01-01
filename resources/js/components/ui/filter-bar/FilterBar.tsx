import { screen, viewValues } from "@/model";
import { cn as cx } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { HTMLAttributes } from "@/model";

const FilterBar = screen(function FilterBarController(ctx) {
  const props = ctx.inputs<{
    class?: HTMLAttributes["class"];
  }>();
  const bindings = { props };
  return ($slots) => {
    const { props } = viewValues(bindings);
    return (
      <>
        <section className={cx(cn("flex flex-wrap items-center gap-3", props.class))}>
          {$slots.children ?? <></>}
          {$slots.actions ? (
            <div className="ml-auto flex items-center gap-2">{$slots.actions ?? <></>}</div>
          ) : null}
          {$slots.panel ? <div className="basis-full">{$slots.panel ?? <></>}</div> : null}
        </section>
      </>
    );
  };
});
export default FilterBar;
