import { screen, viewValues, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import MediaPreview from "@/components/media/MediaPreview";
import { formatDateTime } from "@/lib/datetime";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MediaItem } from "@/types/media";

const MediaList = screen(function MediaListController(ctx) {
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
  const bindings = { emit };
  return ($slots) => {
    const { emit } = viewValues(bindings);
    const { items, selectedId, selectable, selectedIds } = inputProps;
    return (
      <>
        <div className="overflow-hidden rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b bg-muted/40 text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Preview</th>
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">Type</th>
                <th className="px-3 py-2 font-medium">Size</th>
                <th className="px-3 py-2 font-medium">Uploaded</th>
              </tr>
            </thead>
            <tbody>
              {each(items, (item, __index) => (
                <tr
                  key={item.id}
                  className={cx(
                    cn(
                      "cursor-pointer border-b last:border-0 hover:bg-violet-50/60",
                      selectedId === item.id || isChecked(item, selectedIds) ? "bg-violet-50" : "",
                    ),
                  )}
                  onClick={($event: any) => {
                    selectable ? emit("toggle", item) : emit("select", item);
                  }}
                >
                  <td className="px-3 py-2">
                    <MediaPreview item={item} className="size-12 rounded-md" loadImage={!item.deleted_at} />
                  </td>
                  <td className="px-3 py-2">
                    <p className="font-medium">{item.title || item.original_filename}</p>
                    <p className="text-xs text-muted-foreground">{item.original_filename}</p>
                  </td>
                  <td className="px-3 py-2 uppercase">{item.extension}</td>
                  <td className="whitespace-nowrap px-3 py-2">{formatBytes(item.size_bytes)}</td>
                  <td className="whitespace-nowrap px-3 py-2">{formatDateTime(item.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  };
});
export default MediaList;
