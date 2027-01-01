import { screen, viewValues, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { mediaFileUrl } from "@/lib/media-api";
import type { MediaItem } from "@/types/media";
import { File, FileAudio, FileText, Film, Image as ImageIcon } from "lucide-react";
import { derived, field, observe } from "@/model";

const MediaPreview = screen(function MediaPreviewController(ctx) {
  const props = ctx.defaults<{
    item: Pick<MediaItem, "id" | "mime_type" | "category" | "title" | "alt_text" | "original_filename">;
    class?: string;
    /** When false, show type icon only (e.g. while browsing deleted-only lists without file). */
    loadImage?: boolean;
  }>()({
    loadImage: true,
  });
  const failed = field(false);
  const isImage = derived(() => props.item.category === "image" || props.item.mime_type.startsWith("image/"));
  const src = derived(() =>
    props.loadImage && isImage.value && !failed.value ? mediaFileUrl(props.item.id) : null,
  );
  observe(
    () => props.item.id,
    () => {
      failed.value = false;
    },
  );
  const icon = derived(() => {
    switch (props.item.category) {
      case "image":
        return ImageIcon;
      case "video":
        return Film;
      case "audio":
        return FileAudio;
      case "document":
        return FileText;
      default:
        return File;
    }
  });
  const bindings = { props, failed, isImage, src, icon };
  return ($slots) => {
    const { props, failed, isImage, src, icon } = viewValues(bindings);
    const { item, loadImage } = props;
    return (
      <>
        <div className={cx(["flex items-center justify-center overflow-hidden bg-muted/40", props.class])}>
          {src ? (
            <img
              src={src}
              alt={item.alt_text || item.title || item.original_filename}
              className="h-full w-full object-cover"
              loading="lazy"
              onError={($event: any) => {
                bindings.failed.value = true;
              }}
            />
          ) : (
            <Dynamic as={icon} className="size-10 text-muted-foreground" />
          )}
        </div>
      </>
    );
  };
});
export default MediaPreview;
