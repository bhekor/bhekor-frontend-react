import { screen, viewValues, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Skeleton } from "@/components/controls";

const CreatePostSkeleton = screen(function CreatePostSkeletonController(ctx) {
  const bindings = {};
  return ($slots) => {
    return (
      <>
        <div
          className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden xl:grid-cols-[272px_minmax(0,1fr)_352px]"
          role="status"
          aria-live="polite"
          aria-label="Loading editor"
        >
          <aside className="order-2 flex min-h-0 flex-col border-b border-[#EDEAF3] bg-white xl:order-1 xl:border-b-0 xl:border-r">
            <div className="flex h-[52px] shrink-0 items-center gap-2 border-b border-[#EDEAF3] px-3">
              <Skeleton className="h-8 w-16 rounded-lg" />
              <Skeleton className="h-4 w-14" />
              <Skeleton className="h-4 w-12" />
              <Skeleton className="ml-auto size-7 rounded-md" />
            </div>
            <div className="min-h-0 flex-1 space-y-4 px-3 pb-16 pt-3">
              <Skeleton className="h-9 w-full rounded-[2px]" />
              <Skeleton className="h-3 w-20" />
              <div className="grid grid-cols-3 gap-1">
                {each(6, (n, __index) => (
                  <Skeleton key={`used-${n}`} className="h-[88px] rounded-[2px]" />
                ))}
              </div>
              {each(6, (n, __index) => (
                <div key={`group-${n}`} className="flex h-9 items-center justify-between">
                  <Skeleton className={cx("h-3.5", cx(n % 2 === 0 ? "w-16" : "w-20"))} />
                  <Skeleton className="size-4 rounded-sm" />
                </div>
              ))}
            </div>
          </aside>
          <main className="order-1 flex min-h-0 flex-col bg-white xl:order-2">
            <div className="flex h-[52px] shrink-0 items-center gap-2 border-b border-[#EDEAF3] px-3">
              <Skeleton className="size-8 rounded-lg" />
              <Skeleton className="size-7 rounded-md" />
              <Skeleton className="size-7 rounded-md" />
              <span className="mx-1 h-5 w-px bg-[#E7E3EE]" />
              <Skeleton className="size-7 rounded-md" />
              <Skeleton className="ml-auto h-8 w-24 rounded-lg" />
              <Skeleton className="size-8 rounded-md" />
            </div>
            <div className="min-h-0 flex-1 px-8 pb-24 pt-10 md:px-12">
              <div className="mx-auto w-full max-w-[1100px] space-y-6">
                <Skeleton className="h-10 w-[42%] rounded-md" />
                <Skeleton className="h-5 w-[28%] rounded-md" />
                <div className="mx-auto mt-16 max-w-[500px] rounded-2xl border border-dashed border-[#E8E0F4] bg-[#FBF9FF] px-8 py-11">
                  <Skeleton className="mx-auto mb-5 size-14 rounded-[14px]" />
                  <Skeleton className="mx-auto h-4 w-56" />
                  <Skeleton className="mx-auto mt-3 h-3 w-44" />
                  <Skeleton className="mx-auto mt-6 h-10 w-32 rounded-full" />
                </div>
              </div>
            </div>
          </main>
          <aside className="order-3 flex min-h-0 flex-col border-t border-[#EDEAF3] bg-white xl:border-l xl:border-t-0">
            <div className="flex h-[52px] shrink-0 items-center gap-3 border-b border-[#EDEAF3] px-3">
              <Skeleton className="h-4 w-10" />
              <Skeleton className="h-4 w-10" />
              <Skeleton className="ml-auto size-7 rounded-md" />
            </div>
            <div className="min-h-0 flex-1 space-y-0 pb-16">
              <div className="flex h-11 items-center justify-between px-4">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="size-4 rounded-sm" />
              </div>
              <div className="space-y-3 px-4 pb-5">
                {each(4, (n, __index) => (
                  <div key={`row-${n}`} className="flex items-center gap-3">
                    <Skeleton className="h-3 w-[72px]" />
                    <Skeleton className="h-8 flex-1 rounded-md" />
                  </div>
                ))}
                <div className="flex items-center justify-between pt-1">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-[22px] w-10 rounded-full" />
                </div>
                <div className="flex items-center justify-between">
                  <Skeleton className="h-3 w-28" />
                  <Skeleton className="h-[22px] w-10 rounded-full" />
                </div>
              </div>
              {each(3, (n, __index) => (
                <div
                  key={`sec-${n}`}
                  className="flex h-11 items-center justify-between border-t border-[#EEEBF4] px-4"
                >
                  <Skeleton className={cx("h-4", cx(n === 3 ? "w-28" : "w-20"))} />
                  <Skeleton className="size-4 rounded-sm" />
                </div>
              ))}
              <div className="border-t border-[#EEEBF4] px-4 py-4">
                <Skeleton className="h-[148px] w-full rounded-xl" />
              </div>
              {each(2, (n, __index) => (
                <div
                  key={`tail-${n}`}
                  className="flex h-11 items-center justify-between border-t border-[#EEEBF4] px-4"
                >
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="size-4 rounded-sm" />
                </div>
              ))}
            </div>
          </aside>
        </div>
      </>
    );
  };
});
export default CreatePostSkeleton;
