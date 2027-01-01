import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import MediaPreview from "@/components/media/MediaPreview";
import { cn } from "@/lib/utils";
import type { MediaItem } from "@/types/media";
import { Check, FileText, Film, Image as ImageIcon, Play } from "lucide-react";

const MediaLibraryGrid = screen(function MediaLibraryGridController(ctx) {
  const inputProps = ctx.inputs<{
    items: MediaItem[];
    selectedId?: string | null;
    selectable?: boolean;
    selectedIds?: string[];
  }>();
  const emit = ctx.emit;
  function isChecked(item: MediaItem, selectedIds?: string[]) {
    return selectedIds?.includes(item.id) ?? false;
  }
  function typeIcon(item: MediaItem) {
    if (item.category === "video") {
      return Film;
    }
    if (item.category === "document") {
      return FileText;
    }
    if (item.category === "image") {
      return ImageIcon;
    }
    return Film;
  }
  const bindings = { emit };
  return ($slots) => {
    const { emit } = viewValues(bindings);
    const { items, selectedId, selectable, selectedIds } = inputProps;
    return (
      <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {each(items, (item, __index) => (
            <button
              key={item.id}
              type="button"
              aria-label={item.title || item.original_filename}
              className={cx(
                cn(
                  "group relative aspect-square overflow-hidden rounded-xl border bg-white transition",
                  isChecked(item, selectedIds)
                    ? "border-violet-600 ring-2 ring-violet-200"
                    : selectedId === item.id
                      ? "border-violet-300 ring-1 ring-violet-100"
                      : "border-[#e5e1ed] hover:border-violet-300",
                ),
              )}
              onClick={($event: any) => {
                selectable ? emit("toggle", item) : emit("select", item);
              }}
            >
              <MediaPreview item={item} className="h-full w-full" loadImage={!item.deleted_at} />
              {item.category === "video" ? (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
                  <span className="flex size-10 items-center justify-center rounded-full bg-white/90 text-violet-700 shadow">
                    <Play className="size-4 fill-current" />
                  </span>
                </div>
              ) : null}
              <span
                className={cx(
                  cn(
                    "absolute right-2 top-2 flex size-6 items-center justify-center rounded-full border shadow-sm transition",
                    isChecked(item, selectedIds)
                      ? "border-violet-600 bg-violet-600 text-white"
                      : "border-slate-200 bg-white/95 text-transparent group-hover:border-violet-300",
                  ),
                )}
                aria-hidden="true"
              >
                <Check className="size-3.5 stroke-[3]" />
              </span>
              <span className="absolute bottom-2 left-2 inline-flex items-center justify-center rounded-md bg-black/55 p-1 text-white">
                <Dynamic as={typeIcon(item)} className="size-3.5" />
              </span>
            </button>
          ))}
        </div>
      </>
    );
  };
});
export default MediaLibraryGrid;
