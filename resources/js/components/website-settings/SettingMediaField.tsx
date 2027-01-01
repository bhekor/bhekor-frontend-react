import { screen, viewValues } from "@/model";
import MediaPicker from "@/components/media/MediaPicker";
import { Button } from "@/components/controls";
import { Label } from "@/components/controls";
import { mediaFileUrl } from "@/lib/media-api";
import type { ContentMediaAssociation } from "@/types/media";
import type { SettingMediaSummary } from "@/types/settings";
import { derived, field } from "@/model";

const SettingMediaField = screen(function SettingMediaFieldController(ctx) {
  const props = ctx.inputs<{
    label: string;
    description?: string | null;
    modelValue: string | null;
    media?: SettingMediaSummary | null;
    disabled?: boolean;
  }>();
  const emit = ctx.emit;
  const pickerOpen = field(false);
  const selected = derived<ContentMediaAssociation[]>(() =>
    props.modelValue
      ? [
          {
            id: props.modelValue,
            role: "attachment",
            sort_order: 0,
            mime_type: props.media?.mime_type,
            title: props.media?.title ?? undefined,
          },
        ]
      : [],
  );
  function onConfirm(items: ContentMediaAssociation[]) {
    const item = items[0];
    if (!item) {
      emit("update:modelValue", null);
      emit("update:media", null);
      return;
    }
    emit("update:modelValue", item.id);
    emit("update:media", {
      id: item.id,
      title: item.title ?? null,
      mime_type: item.mime_type ?? "application/octet-stream",
      category: "image",
    });
    pickerOpen.value = false;
  }
  function clear() {
    emit("update:modelValue", null);
    emit("update:media", null);
  }
  const bindings = { props, emit, pickerOpen, selected };
  return ($slots) => {
    const { props, emit, pickerOpen, selected } = viewValues(bindings);
    const { label, description, modelValue, media, disabled } = props;
    return (
      <>
        <div className="space-y-2">
          <Label>{label}</Label>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
          {modelValue ? (
            <div className="flex items-start gap-4 rounded-md border p-3">
              <img
                src={mediaFileUrl(modelValue)}
                alt={media?.title || label}
                className="h-16 w-16 rounded bg-muted object-contain"
              />
              <div className="min-w-0 flex-1 space-y-2">
                <p className="truncate text-sm font-medium">{media?.title || modelValue}</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={disabled}
                    onClick={($event: any) => {
                      bindings.pickerOpen.value = true;
                    }}
                  >
                    {" Change "}
                  </Button>
                  <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={clear}>
                    Remove
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              disabled={disabled}
              onClick={($event: any) => {
                bindings.pickerOpen.value = true;
              }}
            >
              Select media
            </Button>
          )}
          <MediaPicker
            open={pickerOpen}
            multiple={false}
            selected={selected}
            onUpdateOpen={($event: any) => {
              bindings.pickerOpen.value = $event;
            }}
            onConfirm={onConfirm}
          />
        </div>
      </>
    );
  };
});
export default SettingMediaField;
