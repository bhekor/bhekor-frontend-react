import { screen, viewValues, scopeRef } from "@/model";
import InputError from "@/components/InputError";
import MediaPreview from "@/components/media/MediaPreview";
import { Button } from "@/components/controls";
import { ConfirmDialog } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Select, type SelectOption } from "@/components/controls";
import { Textarea } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import { formatDateTime } from "@/lib/datetime";
import { formatBytes } from "@/lib/format";
import { deleteMedia, replaceMedia, restoreMedia, updateMedia } from "@/lib/media-api";
import type { MediaItem, MediaVisibility } from "@/types/media";
import { Pencil, RefreshCw, Trash2 } from "lucide-react";
import { derived, afterRender, field, observe } from "@/model";

const MediaAttachmentDetails = screen(function MediaAttachmentDetailsController(ctx) {
  const props = ctx.inputs<{
    item: MediaItem | null;
  }>();
  const emit = ctx.emit;
  const { canUpdateMedia, canDeleteMedia, canRestoreMedia } = useCmsPermissions();
  const altText = field("");
  const title = field("");
  const caption = field("");
  const description = field("");
  const visibility = field<MediaVisibility>("private");
  const visibilityOptions: SelectOption[] = [
    { value: "private", label: "Private" },
    { value: "public", label: "Public" },
  ];
  const saving = field(false);
  const replacing = field(false);
  const error = field<string | null>(null);
  const fieldErrors = field<Record<string, string>>({});
  const flash = field<string | null>(null);
  const replaceInput = field<HTMLInputElement | null>(null);
  const confirmOpen = field(false);
  const confirmKind = field<"delete" | "replace">("delete");
  const pendingReplaceFile = field<File | null>(null);
  const dirty = derived(() => {
    if (!props.item) {
      return false;
    }
    return (
      (altText.value || "") !== (props.item.alt_text || "") ||
      (title.value || "") !== (props.item.title || "") ||
      (caption.value || "") !== (props.item.caption || "") ||
      (description.value || "") !== (props.item.description || "") ||
      visibility.value !== ((props.item.visibility as MediaVisibility) || "private")
    );
  });
  const specs = derived(() => {
    if (!props.item) {
      return "";
    }
    const parts = [props.item.extension.toUpperCase(), formatBytes(props.item.size_bytes)];
    if (props.item.width && props.item.height) {
      parts.push(`${props.item.width} × ${props.item.height}`);
    }
    return parts.join(" • ");
  });
  const confirmTitle = derived(() => (confirmKind.value === "replace" ? "Replace this file?" : "Delete media?"));
  const confirmDescription = derived(() => {
    if (confirmKind.value === "replace") {
      return "Replace this file while keeping the same media ID and references? The previous file is removed only after a successful replace.";
    }
    const name = props.item?.title || props.item?.original_filename || "this media";
    return `Delete “${name}”? This soft-deletes the media. You can restore it later from Trash.`;
  });
  const confirmLabel = derived(() => (confirmKind.value === "replace" ? "Replace" : "Delete"));
  observe(
    () => props.item,
    (item) => {
      altText.value = item?.alt_text ?? "";
      title.value = item?.title ?? "";
      caption.value = item?.caption ?? "";
      description.value = item?.description ?? "";
      visibility.value = (item?.visibility as MediaVisibility) || "private";
      error.value = null;
      fieldErrors.value = {};
      flash.value = null;
    },
    { immediate: true },
  );
  async function focusEdit() {
    await afterRender();
    document.getElementById("picker-alt")?.focus();
  }
  async function save() {
    if (!props.item || !canUpdateMedia.value || props.item.deleted_at) {
      return;
    }
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    try {
      const updated = await updateMedia(props.item.id, {
        title: title.value || null,
        alt_text: altText.value || null,
        caption: caption.value || null,
        description: description.value || null,
        visibility: visibility.value,
      });
      flash.value = "Metadata saved.";
      emit("updated", updated);
    } catch (err) {
      if (err instanceof ApiClientError) {
        fieldErrors.value = apiFieldErrorsToMap(err);
        error.value = err.message;
      } else {
        error.value = "Unable to save metadata.";
      }
    } finally {
      saving.value = false;
    }
  }
  function onReplace(event: Event) {
    if (!props.item || !canUpdateMedia.value || props.item.deleted_at) {
      return;
    }
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    pendingReplaceFile.value = file;
    confirmKind.value = "replace";
    confirmOpen.value = true;
    input.value = "";
  }
  function onDelete() {
    if (!props.item || !canDeleteMedia.value || props.item.deleted_at) {
      return;
    }
    pendingReplaceFile.value = null;
    confirmKind.value = "delete";
    confirmOpen.value = true;
  }
  async function onRestore() {
    if (!props.item || !canRestoreMedia.value || !props.item.deleted_at) {
      return;
    }
    saving.value = true;
    error.value = null;
    try {
      const restored = await restoreMedia(props.item.id);
      flash.value = "Media restored.";
      emit("restored", restored);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Restore failed.";
    } finally {
      saving.value = false;
    }
  }
  async function runConfirmedAction() {
    if (!props.item) {
      return;
    }

    if (confirmKind.value === "replace") {
      const file = pendingReplaceFile.value;
      if (!file || !canUpdateMedia.value) {
        confirmOpen.value = false;
        return;
      }
      replacing.value = true;
      error.value = null;
      try {
        const updated = await replaceMedia(props.item.id, file);
        flash.value = "File replaced.";
        emit("updated", updated);
        confirmOpen.value = false;
      } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : "Replace failed. Previous file was preserved.";
        confirmOpen.value = false;
      } finally {
        replacing.value = false;
        pendingReplaceFile.value = null;
      }
      return;
    }

    if (!canDeleteMedia.value) {
      confirmOpen.value = false;
      return;
    }
    saving.value = true;
    error.value = null;
    try {
      const id = props.item.id;
      await deleteMedia(id);
      confirmOpen.value = false;
      emit("deleted", id);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Delete failed.";
      confirmOpen.value = false;
    } finally {
      saving.value = false;
    }
  }
  const bindings = {
    props,
    emit,
    canUpdateMedia,
    canDeleteMedia,
    canRestoreMedia,
    altText,
    title,
    caption,
    description,
    visibility,
    visibilityOptions,
    saving,
    replacing,
    error,
    fieldErrors,
    flash,
    replaceInput,
    confirmOpen,
    confirmKind,
    pendingReplaceFile,
    dirty,
    specs,
    confirmTitle,
    confirmDescription,
    confirmLabel,
  };
  return ($slots) => {
    const {
      props,
      emit,
      canUpdateMedia,
      canDeleteMedia,
      canRestoreMedia,
      altText,
      title,
      caption,
      description,
      visibility,
      visibilityOptions,
      saving,
      replacing,
      error,
      fieldErrors,
      flash,
      replaceInput,
      confirmOpen,
      confirmKind,
      pendingReplaceFile,
      dirty,
      specs,
      confirmTitle,
      confirmDescription,
      confirmLabel,
    } = viewValues(bindings);
    const { item } = props;
    return (
      <>
        {item ? (
          <aside className="flex h-full min-h-0 flex-col overflow-hidden bg-white">
            <div className="border-b border-[#e8e4f0] px-4 py-3">
              <h3 className="text-sm font-bold text-slate-900">Attachment Details</h3>
            </div>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
              <MediaPreview item={item} className="aspect-video w-full rounded-xl" loadImage={!item.deleted_at} />
              <div className="space-y-1">
                <p className="truncate text-sm font-semibold text-slate-900">{item.original_filename}</p>
                <p className="text-xs text-slate-500">{specs}</p>
                {item.created_at ? (
                  <p className="text-xs text-slate-500">
                    {"Uploaded on "}
                    {formatDateTime(item.created_at)}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                {!item.deleted_at ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5 rounded-lg border-[#d9d5e7] text-violet-700"
                      disabled={!canUpdateMedia || saving || replacing}
                      onClick={($event: any) => {
                        dirty ? save() : focusEdit();
                      }}
                    >
                      <Pencil className="size-3.5" /> {dirty ? (saving ? "Saving…" : "Save") : "Edit"}
                    </Button>
                    {canUpdateMedia ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 rounded-lg border-[#d9d5e7]"
                        disabled={saving || replacing}
                        onClick={($event: any) => {
                          replaceInput?.click();
                        }}
                      >
                        <RefreshCw className="size-3.5" /> {replacing ? "Replacing…" : "Replace"}
                      </Button>
                    ) : null}
                    {canDeleteMedia ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 rounded-lg border-red-200 text-red-600 hover:bg-red-50"
                        disabled={saving || replacing}
                        onClick={onDelete}
                      >
                        <Trash2 className="size-3.5" />
                        {" Delete "}
                      </Button>
                    ) : null}
                  </>
                ) : canRestoreMedia ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-8"
                    disabled={saving}
                    onClick={onRestore}
                  >
                    {" Restore "}
                  </Button>
                ) : null}
              </div>
              <input
                ref={scopeRef(bindings.replaceInput)}
                type="file"
                className="hidden"
                onChange={(event: any) => onReplace(event.nativeEvent)}
              />
              {error ? (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}
              {flash ? <p className="text-sm text-emerald-600">{flash}</p> : null}
              <fieldset
                disabled={!canUpdateMedia || saving || replacing || !!item.deleted_at}
                className="space-y-3"
              >
                <div className="grid gap-1.5">
                  <Label htmlFor="picker-alt" className="text-xs font-semibold text-slate-700">
                    Alt Text
                  </Label>
                  <Input
                    id="picker-alt"
                    modelValue={altText}
                    onUpdateModelValue={($value: any) => {
                      bindings.altText.value = $value;
                    }}
                    className="h-9 rounded-lg border-[#e0dce9] bg-[#f8f7fb] focus-visible:ring-violet-200"
                    onKeyDown={($event: any) => {
                      if ($event.key !== "Enter") return;
                      $event.preventDefault();
                      (save as Function)($event);
                    }}
                  />
                  <InputError message={fieldErrors.alt_text} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="picker-title" className="text-xs font-semibold text-slate-700">
                    Title
                  </Label>
                  <Input
                    id="picker-title"
                    modelValue={title}
                    onUpdateModelValue={($value: any) => {
                      bindings.title.value = $value;
                    }}
                    className="h-9 rounded-lg border-[#e0dce9] bg-[#f8f7fb] focus-visible:ring-violet-200"
                    onKeyDown={($event: any) => {
                      if ($event.key !== "Enter") return;
                      $event.preventDefault();
                      (save as Function)($event);
                    }}
                  />
                  <InputError message={fieldErrors.title} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="picker-caption" className="text-xs font-semibold text-slate-700">
                    Caption
                  </Label>
                  <Input
                    id="picker-caption"
                    modelValue={caption}
                    onUpdateModelValue={($value: any) => {
                      bindings.caption.value = $value;
                    }}
                    className="h-9 rounded-lg border-[#e0dce9] bg-[#f8f7fb] focus-visible:ring-violet-200"
                    onKeyDown={($event: any) => {
                      if ($event.key !== "Enter") return;
                      $event.preventDefault();
                      (save as Function)($event);
                    }}
                  />
                  <InputError message={fieldErrors.caption} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="picker-description" className="text-xs font-semibold text-slate-700">
                    Description
                  </Label>
                  <Textarea
                    id="picker-description"
                    modelValue={description}
                    onUpdateModelValue={($value: any) => {
                      bindings.description.value = $value;
                    }}
                    rows={3}
                    className="rounded-lg border-[#e0dce9] bg-[#f8f7fb] focus-visible:ring-violet-200"
                  />
                  <InputError message={fieldErrors.description} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="picker-visibility" className="text-xs font-semibold text-slate-700">
                    Visibility
                  </Label>
                  <Select
                    id="picker-visibility"
                    modelValue={visibility}
                    options={visibilityOptions}
                    aria-label="Visibility"
                    className="w-full min-w-0"
                    onUpdateModelValue={($event: any) => {
                      bindings.visibility.value = $event === "public" ? "public" : "private";
                    }}
                    onChange={($event: any) => {
                      bindings.visibility.value = $event === "public" ? "public" : "private";
                    }}
                  />
                  {visibility === "private" ? (
                    <p className="text-[11px] text-amber-700">
                      {" Private files are hidden on the public website until set to Public and saved. "}
                    </p>
                  ) : null}
                  <InputError message={fieldErrors.visibility} />
                </div>
              </fieldset>
            </div>
            <ConfirmDialog
              open={confirmOpen}
              onUpdateOpen={($value: any) => {
                bindings.confirmOpen.value = $value;
              }}
              title={confirmTitle}
              description={confirmDescription}
              confirmLabel={confirmLabel}
              variant={confirmKind === "delete" ? "destructive" : "default"}
              loading={saving || replacing}
              onConfirm={runConfirmedAction}
              onCancel={($event: any) => {
                bindings.pendingReplaceFile.value = null;
              }}
            />
          </aside>
        ) : (
          <aside className="flex h-full min-h-[160px] items-center justify-center bg-white px-6 text-center">
            <p className="text-sm text-slate-500">Select a file to view attachment details.</p>
          </aside>
        )}
      </>
    );
  };
});
export default MediaAttachmentDetails;
