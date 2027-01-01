import { screen, viewValues, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Skeleton } from "@/components/controls";
import { derived } from "@/model";

const CustomizePanelSkeleton = screen(function CustomizePanelSkeletonController(ctx) {
  const props = ctx.defaults<{
    sections?: number;
    class?: string;
  }>()({
    sections: 4,
    class: "",
  });
  const sectionIndexes = derived(() => Array.from({ length: props.sections }, (_, i) => i));
  const bindings = { props, sectionIndexes };
  return ($slots) => {
    const { props, sectionIndexes } = viewValues(bindings);
    const { sections } = props;
    return (
      <>
        <section className={cx(["space-y-3", props.class])} aria-label="Loading theme customization panel">
          <div className="mb-3 rounded-2xl bg-[#f7f5fb] p-3">
            <Skeleton className="mb-1.5 h-5 w-3/4 rounded" />
            <div className="flex items-center gap-1.5">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-5 w-12 rounded" />
            </div>
            <Skeleton className="mt-2 h-4 w-full max-w-md rounded" />
            <Skeleton className="mt-2 h-9 w-32 rounded-xl" />
          </div>
          {each(sectionIndexes, (index, __index) => (
            <div key={index} className="overflow-hidden rounded-2xl">
              <div className="flex h-[44px] w-full items-center gap-3 px-3 border-b border-[#ebe9f1]/75 bg-[#fcfbfe]">
                <Skeleton className="h-6 w-6 rounded-lg" />
                <Skeleton className="h-4 w-24 rounded" />
              </div>
              <div className="space-y-3 px-3 pb-3 pt-3">
                {each(3, (fieldIndex, __index) => (
                  <div key={fieldIndex} className="space-y-1.5">
                    <Skeleton className="h-4 w-full max-w-[85%]" />
                    {fieldIndex < 3 ? <Skeleton className="h-10 w-full rounded-xl" /> : null}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      </>
    );
  };
});
export default CustomizePanelSkeleton;
