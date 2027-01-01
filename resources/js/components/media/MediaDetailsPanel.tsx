import { screen, viewValues, scopeRef, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import InputError from "@/components/InputError";
import MediaPreview from "@/components/media/MediaPreview";
import { Button } from "@/components/controls";
import { ConfirmDialog } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Select, type SelectOption } from "@/components/controls";
import { Textarea } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import { formatDateTime } from "@/lib/datetime";
import { formatBytes } from "@/lib/format";
import { deleteMedia, getMediaUsage, replaceMedia, restoreMedia, updateMedia } from "@/lib/media-api";
import type { MediaItem, MediaUsageEntry, MediaVisibility } from "@/types/media";
import { Link } from "@inertiajs/react";

import { ExternalLink, Link2, Pencil, RefreshCw, Trash2, X } from "lucide-react";
import { derived, field, observe } from "@/model";

const MediaDetailsPanel = screen(function MediaDetailsPanelController(ctx) {
  const props = ctx.inputs<{
    item: MediaItem | null;
  }>();
  const emit = ctx.emit;
  const { canUpdateMedia, canDeleteMedia, canRestoreMedia } = useCmsPermissions();
  const title = field("");
  const altText = field("");
  const caption = field("");
  const description = field("");
  const visibility = field<MediaVisibility>("private");
  const saving = field(false);
  const replacing = field(false);
  const error = field<string | null>(null);
  const fieldErrors = field<Record<string, string>>({});
  const flash = field<string | null>(null);
  const usages = field<MediaUsageEntry[]>([]);
  const usageNotes = field<string[]>([]);
  const usageLoading = field(false);
  const replaceInput = field<HTMLInputElement | null>(null);
  const confirmOpen = field(false);
  const confirmKind = field<"delete" | "replace">("delete");
  const pendingReplaceFile = field<File | null>(null);
  const visibilityOptions: SelectOption[] = [
    { value: "private", label: "Private" },
    { value: "public", label: "Public" },
  ];
  const fieldClass =
    "h-9 w-full rounded-lg border-[#e0dce9] bg-[#f8f7fb] shadow-none focus-visible:ring-violet-200 focus-visible:ring-offset-0";
  const textareaClass =
    "rounded-lg border-[#e0dce9] bg-[#f8f7fb] shadow-none focus-visible:ring-violet-200 focus-visible:ring-offset-0";
  const specs = derived(() => {
    if (!props.item) {
      return "";
    }
    const parts = [
      props.item.extension?.toUpperCase() || props.item.mime_type,
      formatBytes(props.item.size_bytes),
    ];
    if (props.item.width && props.item.height) {
      parts.push(`${props.item.width} × ${props.item.height}`);
    }
    return parts.join(" · ");
  });
  const confirmTitle = derived(() => (confirmKind.value === "replace" ? "Replace this file?" : "Delete media?"));
  const confirmDescription = derived(() => {
    if (confirmKind.value === "replace") {
      return "Replace this file while keeping the same media ID and references? The previous file is removed only after a successful replace.";
    }
    const name = props.item?.title || props.item?.original_filename || "this media";
    if (usages.value.length > 0) {
      return `“${name}” is still referenced (${usages.value.length}). Soft-delete anyway? References are not removed.`;
    }
    return `Delete “${name}”? This soft-deletes the media.`;
  });
  const confirmLabel = derived(() => (confirmKind.value === "replace" ? "Replace" : "Delete"));
  const dirty = derived(() => {
    if (!props.item) {
      return false;
    }
    return (
      (title.value || "") !== (props.item.title || "") ||
      (altText.value || "") !== (props.item.alt_text || "") ||
      (caption.value || "") !== (props.item.caption || "") ||
      (description.value || "") !== (props.item.description || "") ||
      visibility.value !== ((props.item.visibility as MediaVisibility) || "private")
    );
  });
  observe(
    () => props.item,
    (item) => {
      title.value = item?.title ?? "";
      altText.value = item?.alt_text ?? "";
      caption.value = item?.caption ?? "";
      description.value = item?.description ?? "";
      visibility.value = (item?.visibility as MediaVisibility) || "private";
      error.value = null;
      fieldErrors.value = {};
      flash.value = null;
      usages.value = [];
      usageNotes.value = [];
      if (item && !item.deleted_at) {
        void loadUsage(item.id);
      }
    },
    { immediate: true },
  );
  async function loadUsage(id: string) {
    usageLoading.value = true;
    try {
      const result = await getMediaUsage(id);
      usages.value = result.usages;
      const notes = result.meta?.coverage_notes;
      usageNotes.value = Array.isArray(notes) ? notes.map(String) : [];
    } catch {
      usages.value = [];
    } finally {
      usageLoading.value = false;
    }
  }
  async function save() {
    if (!props.item || !canUpdateMedia.value) {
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
    if (!props.item || !canUpdateMedia.value) {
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
    if (!props.item || !canDeleteMedia.value) {
      return;
    }
    pendingReplaceFile.value = null;
    confirmKind.value = "delete";
    confirmOpen.value = true;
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
        flash.value = "File replaced. References keep the same media ID.";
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
  async function onRestore() {
    if (!props.item || !canRestoreMedia.value) {
      return;
    }
    saving.value = true;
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
  function usageHref(entry: MediaUsageEntry): string | null {
    if (!entry.resource_id) {
      return null;
    }
    if (entry.resource_type === "content") {
      return adminUrl(`/content/${entry.resource_id}/edit`);
    }
    if (entry.resource_type === "builder_document") {
      return adminUrl(`/builder/${entry.resource_id}/edit`);
    }
    return null;
  }
  const bindings = {
    props,
    emit,
    canUpdateMedia,
    canDeleteMedia,
    canRestoreMedia,
    title,
    altText,
    caption,
    description,
    visibility,
    saving,
    replacing,
    error,
    fieldErrors,
    flash,
    usages,
    usageNotes,
    usageLoading,
    replaceInput,
    confirmOpen,
    confirmKind,
    pendingReplaceFile,
    visibilityOptions,
    fieldClass,
    textareaClass,
    specs,
    confirmTitle,
    confirmDescription,
    confirmLabel,
    dirty,
  };
  return ($slots) => {
    const {
      props,
      emit,
      canUpdateMedia,
      canDeleteMedia,
      canRestoreMedia,
      title,
      altText,
      caption,
      description,
      visibility,
      saving,
      replacing,
      error,
      fieldErrors,
      flash,
      usages,
      usageNotes,
      usageLoading,
      replaceInput,
      confirmOpen,
      confirmKind,
      pendingReplaceFile,
      visibilityOptions,
      fieldClass,
      textareaClass,
      specs,
      confirmTitle,
      confirmDescription,
      confirmLabel,
      dirty,
    } = viewValues(bindings);
    const { item } = props;
    return (
      <>
        {item ? (
          <div className="flex max-h-[min(92vh,880px)] flex-col overflow-hidden rounded-2xl border border-[#e5e1ed]/80 bg-white shadow-xl">
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#e8e4f0] px-5 py-4">
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                  <Pencil className="size-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-lg font-bold tracking-tight text-violet-900">Edit Media</h2>
                  <p className="truncate text-xs text-slate-500">
                    {item.original_filename}{" "}
                    {item.deleted_at ? (
                      <span className="ml-1.5 rounded-md bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-600">
                        {" In trash "}
                      </span>
                    ) : null}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="rounded-md p-1.5 text-slate-500 hover:bg-violet-50 hover:text-violet-700"
                aria-label="Close edit media dialog"
                onClick={($event: any) => {
                  emit("close");
                }}
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto bg-[#fbfafd]">
              <div className="grid gap-0 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
                <aside className="space-y-4 border-b border-[#e8e4f0] bg-white p-5 lg:border-b-0 lg:border-r">
                  <div className="overflow-hidden rounded-xl border border-[#ebe7f4] bg-slate-100">
                    <MediaPreview item={item} className="aspect-[4/3] w-full" loadImage={!item.deleted_at} />
                  </div>
                  <div className="space-y-1">
                    <p className="truncate text-sm font-bold text-slate-900">
                      {item.title || item.original_filename}
                    </p>
                    <p className="text-xs text-slate-500">{specs}</p>
                  </div>
                  <dl className="space-y-2.5 rounded-xl border border-[#ebe7f4] bg-[#f8f7fb] p-3 text-xs">
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500">Uploaded</dt>
                      <dd className="text-right font-medium text-slate-800">{formatDateTime(item.created_at)}</dd>
                    </div>
                    {item.uploaded_by?.name ? (
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-500">By</dt>
                        <dd className="flex items-center gap-1.5 font-medium text-slate-800">
                          <span className="flex size-5 items-center justify-center rounded-full bg-violet-100 text-[9px] font-bold text-violet-700">
                            {item.uploaded_by.name.slice(0, 1)}
                          </span>{" "}
                          {item.uploaded_by.name}
                        </dd>
                      </div>
                    ) : null}
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500">Mime</dt>
                      <dd className="max-w-[140px] truncate text-right font-medium text-slate-800">
                        {item.mime_type}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500">Visibility</dt>
                      <dd className="font-medium capitalize text-slate-800">{item.visibility || "private"}</dd>
                    </div>
                    {item.replaced_at ? (
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-500">Replaced</dt>
                        <dd className="text-right font-medium text-slate-800">
                          {formatDateTime(item.replaced_at)}{" "}
                          <span className="text-slate-400">
                            ({item.replacement_count}
                            ×)
                          </span>
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                  {item.variants && Object.keys(item.variants).length ? (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-slate-700">Image variants</p>
                      <ul className="space-y-1 text-[11px] text-slate-500">
                        {each(item.variants, (variant, name) => (
                          <li key={name} className="flex justify-between gap-2">
                            <span className="capitalize">{name}</span>
                            <span>
                              {variant.width}×{variant.height}
                              {" · "}
                              {formatBytes(variant.size_bytes || 0)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  <div className="space-y-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <Link2 className="size-3.5 text-violet-600" />
                      {" Usage "}
                    </h3>
                    {usageLoading ? (
                      <p className="text-xs text-slate-500">Checking references…</p>
                    ) : usages.length === 0 ? (
                      <p className="text-xs text-slate-500">No detected references.</p>
                    ) : (
                      <ul className="space-y-1.5">
                        {each(usages, (entry, index) => (
                          <li
                            key={`${entry.type}-${entry.resource_id}-${index}`}
                            className="rounded-lg border border-[#ebe7f4] bg-white px-2.5 py-2 text-xs"
                          >
                            {usageHref(entry) ? (
                              <Link
                                href={usageHref(entry)!}
                                className="inline-flex items-center gap-1 font-medium text-violet-700 hover:underline"
                              >
                                {entry.label} <ExternalLink className="size-3 opacity-60" />
                              </Link>
                            ) : (
                              <span className="font-medium text-slate-700">{entry.label}</span>
                            )}
                            <p className="mt-0.5 truncate text-slate-500">
                              {entry.resource_title || entry.resource_id || "unknown"}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                    {each(usageNotes, (note, index) => (
                      <p key={index} className="text-[11px] leading-snug text-slate-400">
                        {note}
                      </p>
                    ))}
                  </div>
                </aside>
                <div className="space-y-5 p-5">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Metadata</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Update title, alt text, and visibility for this file.
                    </p>
                  </div>
                  {error ? (
                    <p
                      className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                      role="alert"
                    >
                      {error}
                    </p>
                  ) : null}
                  {flash ? (
                    <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                      {flash}
                    </p>
                  ) : null}
                  <fieldset
                    disabled={!canUpdateMedia || saving || replacing || !!item.deleted_at}
                    className="space-y-4"
                  >
                    <div className="grid gap-1.5">
                      <Label htmlFor="media-title" className="text-xs font-semibold text-slate-700">
                        Title
                      </Label>
                      <Input
                        id="media-title"
                        modelValue={title}
                        onUpdateModelValue={($value: any) => {
                          bindings.title.value = $value;
                        }}
                        className={cx(fieldClass)}
                      />
                      <InputError message={fieldErrors.title} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="media-alt" className="text-xs font-semibold text-slate-700">
                        Alt text
                      </Label>
                      <Input
                        id="media-alt"
                        modelValue={altText}
                        onUpdateModelValue={($value: any) => {
                          bindings.altText.value = $value;
                        }}
                        className={cx(fieldClass)}
                      />
                      <InputError message={fieldErrors.alt_text} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="media-caption" className="text-xs font-semibold text-slate-700">
                        Caption
                      </Label>
                      <Input
                        id="media-caption"
                        modelValue={caption}
                        onUpdateModelValue={($value: any) => {
                          bindings.caption.value = $value;
                        }}
                        className={cx(fieldClass)}
                      />
                      <InputError message={fieldErrors.caption} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="media-description" className="text-xs font-semibold text-slate-700">
                        Description
                      </Label>
                      <Textarea
                        id="media-description"
                        modelValue={description}
                        onUpdateModelValue={($value: any) => {
                          bindings.description.value = $value;
                        }}
                        rows={3}
                        className={cx(textareaClass)}
                      />
                      <InputError message={fieldErrors.description} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="media-visibility" className="text-xs font-semibold text-slate-700">
                        Visibility
                      </Label>
                      <div className={"w-full min-w-0 [&_.relative]:flex [&_.relative]:w-full"}>
                        <Select
                          id="media-visibility"
                          modelValue={visibility}
                          onUpdateModelValue={($value: any) => {
                            bindings.visibility.value = $value;
                          }}
                          options={visibilityOptions}
                          aria-label="Visibility"
                          className="h-9 min-w-0 rounded-lg border-[#e0dce9] bg-[#f8f7fb]"
                          onChange={(value: any) =>
                            (bindings.visibility.value = value === "public" ? "public" : "private")
                          }
                        />
                      </div>
                    </div>
                  </fieldset>
                  {canUpdateMedia && !item.deleted_at ? (
                    <div className="rounded-xl border border-dashed border-[#d9d3e8] bg-white p-3.5">
                      <input
                        ref={scopeRef(bindings.replaceInput)}
                        type="file"
                        className="hidden"
                        onChange={(event: any) => onReplace(event.nativeEvent)}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-800">Replace file</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Keeps the same media ID. Previous file is removed only after success.
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5 rounded-lg border-[#d9d5e7] text-violet-700 hover:bg-violet-50"
                          disabled={saving || replacing}
                          onClick={($event: any) => {
                            replaceInput?.click();
                          }}
                        >
                          <RefreshCw className="size-3.5" /> {replacing ? "Replacing…" : "Choose file"}
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-[#e8e4f0] bg-white px-5 py-3.5">
              {item.deleted_at && canRestoreMedia ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-9 rounded-lg"
                    disabled={saving}
                    onClick={onRestore}
                  >
                    {" Restore "}
                  </Button>
                </>
              ) : !item.deleted_at && canDeleteMedia ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 gap-1.5 rounded-lg border-red-200 text-red-600 hover:bg-red-50"
                    disabled={saving || replacing}
                    onClick={onDelete}
                  >
                    <Trash2 className="size-3.5" />
                    {" Delete "}
                  </Button>
                </>
              ) : null}
              <div className="ml-auto flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 rounded-lg border-[#d9d5e7]"
                  onClick={($event: any) => {
                    emit("close");
                  }}
                >
                  {" Cancel "}
                </Button>
                {canUpdateMedia && !item.deleted_at ? (
                  <Button
                    type="button"
                    size="sm"
                    className="h-9 rounded-lg bg-violet-600 px-4 font-semibold text-white hover:bg-violet-700"
                    disabled={saving || replacing || !dirty}
                    onClick={save}
                  >
                    {saving ? "Saving…" : "Save changes"}
                  </Button>
                ) : null}
              </div>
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
          </div>
        ) : null}
      </>
    );
  };
});
export default MediaDetailsPanel;
