import { screen, viewValues, scopeRef, each, cssStyle, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Button } from "@/components/controls";
import { Select, type SelectOption } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import { ApiClientError } from "@/lib/api";
import { formatBytes } from "@/lib/format";
import { uploadMedia } from "@/lib/media-api";
import { cn } from "@/lib/utils";
import { notifyApiError, toast } from "@core/notifications/index";
import type { SharedData } from "@/types";
import type { MediaCategory, MediaItem, MediaVisibility } from "@/types/media";
import { pageData } from "@/model";

import {
  CheckCircle2,
  CloudUpload,
  FileArchive,
  FileAudio,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  X,
} from "lucide-react";
import { derived, cleanupEffect, field, observe } from "@/model";

const MediaUploader = screen(function MediaUploaderController(ctx) {
  const props = ctx.defaults<{
    /** `panel` matches the Add Media upload tab; `embedded` stays compact for admin modals. */
    variant?: "embedded" | "panel";
    folderOptions?: SelectOption[];
    targetFolder?: string;
    defaultVisibility?: MediaVisibility;
  }>()({
    variant: "embedded",
    folderOptions: () => [],
    targetFolder: "Uncategorized",
    defaultVisibility: "public",
  });
  const emit = ctx.emit;
  const { canUploadMedia } = useCmsPermissions();
  const page = pageData<SharedData>();
  const maxBytes = derived(() => page.props.cms?.media_max_upload_bytes ?? 10 * 1024 * 1024);
  type QueueEntry = {
    id: string;
    file: File;
    progress: number;
    error: string | null;
    controller: AbortController;
    done: boolean;
    previewUrl: string | null;
  };
  const dragging = field(false);
  const inputRef = field<HTMLInputElement | null>(null);
  const queue = field<QueueEntry[]>([]);
  const acceptCategory = field<MediaCategory | "">("");
  const visibility = field<MediaVisibility>(props.defaultVisibility);
  const visibilityOptions: SelectOption[] = [
    { value: "public", label: "Public (visible on website)" },
    { value: "private", label: "Private (admin only)" },
  ];
  const categoryFilters: {
    key: MediaCategory | "";
    label: string;
    hint: string;
    icon: typeof ImageIcon;
    accept: string;
  }[] = [
    {
      key: "image",
      label: "Images",
      hint: "JPG, PNG, WebP, GIF",
      icon: ImageIcon,
      accept: ".jpg,.jpeg,.png,.gif,.webp",
    },
    { key: "video", label: "Videos", hint: "MP4, WebM", icon: Film, accept: ".mp4,.webm" },
    { key: "audio", label: "Audio", hint: "MP3, WAV, OGG", icon: FileAudio, accept: ".mp3,.wav,.ogg" },
    {
      key: "document",
      label: "Documents",
      hint: "PDF, DOC, DOCX, XLS, XLSX",
      icon: FileText,
      accept: ".pdf,.doc,.docx,.xls,.xlsx,.txt,.csv",
    },
    { key: "other", label: "Archives", hint: "ZIP", icon: FileArchive, accept: ".zip" },
  ];
  const acceptAttr = derived(() => {
    const match = categoryFilters.find((item) => item.key === acceptCategory.value);
    return match?.accept ?? undefined;
  });
  const busy = derived(() => queue.value.some((item) => !item.done && !item.error));
  const completedCount = derived(() => queue.value.filter((item) => item.done && !item.error).length);
  const uploadSummary = derived(() => {
    if (!queue.value.length) {
      return "";
    }
    return `Uploading ${queue.value.length} file${queue.value.length === 1 ? "" : "s"} (${completedCount.value} of ${queue.value.length} complete)`;
  });
  const folderSelectOptions = derived<SelectOption[]>(() =>
    props.folderOptions.length ? props.folderOptions : [{ value: "Uncategorized", label: "Uncategorized" }],
  );
  observe(
    () => props.targetFolder,
    (value) => {
      if (!value) {
        return;
      }
      if (!folderSelectOptions.value.some((option) => String(option.value) === value)) {
        emit("update:targetFolder", String(folderSelectOptions.value[0]?.value ?? "Uncategorized"));
      }
    },
    { immediate: true },
  );
  function openPicker() {
    inputRef.value?.click();
  }
  function onDrop(event: DragEvent) {
    dragging.value = false;
    const files = event.dataTransfer?.files;
    if (files?.length) {
      void startUploads(Array.from(files));
    }
  }
  function setAcceptCategory(key: MediaCategory | "") {
    acceptCategory.value = acceptCategory.value === key ? "" : key;
  }
  async function startUploads(files: File[]) {
    if (!canUploadMedia.value) {
      return;
    }

    const uploaded: MediaItem[] = [];

    for (const file of files) {
      const previewUrl = file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
      const pending: QueueEntry = {
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
        file,
        progress: 0,
        error: null,
        controller: new AbortController(),
        done: false,
        previewUrl,
      };
      // Mutate the observable entry so progress, errors and completion reach the view.
      queue.value.push(pending);
      const entry = queue.value[queue.value.length - 1];

      if (file.size > maxBytes.value) {
        entry.error = `Exceeds maximum size of ${formatBytes(maxBytes.value)}.`;
        entry.done = true;
        continue;
      }

      try {
        const media = await uploadMedia(file, {
          visibility: visibility.value,
          signal: entry.controller.signal,
          onProgress: (percent) => {
            entry.progress = percent;
          },
        });
        entry.progress = 100;
        entry.done = true;
        uploaded.push(media);
      } catch (err) {
        entry.done = true;
        if (err instanceof ApiClientError && err.code === "ABORTED") {
          entry.error = "Cancelled";
        } else {
          entry.error = err instanceof ApiClientError ? err.message : "Upload failed.";
          notifyApiError(err, { fallback: "Upload failed.", dedupeKey: `media-upload:${entry.id}` });
        }
      }
    }

    if (uploaded.length) {
      toast.success(
        uploaded.length === 1
          ? `“${uploaded[0].original_filename}” uploaded.`
          : `${uploaded.length} files uploaded.`,
      );
      emit("uploaded", uploaded);
    }
  }
  function cancel(id: string) {
    const entry = queue.value.find((item) => item.id === id);
    entry?.controller.abort();
  }
  function clearFinished() {
    queue.value.forEach((item) => {
      if (item.done && item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
    });
    queue.value = queue.value.filter((item) => !item.done);
    emit("clear-completed");
  }
  cleanupEffect(() => {
    queue.value.forEach((item) => {
      if (item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
    });
  });
  const bindings = {
    props,
    emit,
    canUploadMedia,
    page,
    maxBytes,
    dragging,
    inputRef,
    queue,
    acceptCategory,
    visibility,
    visibilityOptions,
    categoryFilters,
    acceptAttr,
    busy,
    completedCount,
    uploadSummary,
    folderSelectOptions,
  };
  return ($slots) => {
    const {
      props,
      emit,
      canUploadMedia,
      page,
      maxBytes,
      dragging,
      inputRef,
      queue,
      acceptCategory,
      visibility,
      visibilityOptions,
      categoryFilters,
      acceptAttr,
      busy,
      completedCount,
      uploadSummary,
      folderSelectOptions,
    } = viewValues(bindings);
    const { variant, folderOptions, targetFolder, defaultVisibility } = props;
    return (
      <>
        {canUploadMedia ? (
          <div className={cx(cn(variant === "panel" ? "flex min-h-0 flex-1 flex-col lg:flex-row" : "space-y-3"))}>
            <div
              className={cx(
                cn("min-h-0 space-y-4", variant === "panel" ? "flex-1 overflow-y-auto p-4 sm:p-5" : ""),
              )}
            >
              <div
                className={cx(
                  "flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-4 py-10 text-center transition",
                  cx(
                    dragging
                      ? "border-violet-500 bg-violet-50/70"
                      : "border-violet-300 bg-gradient-to-b from-violet-50/40 to-white",
                  ),
                )}
                onDragEnter={($event: any) => {
                  $event.preventDefault();
                  bindings.dragging.value = true;
                }}
                onDragOver={($event: any) => {
                  $event.preventDefault();
                  bindings.dragging.value = true;
                }}
                onDragLeave={($event: any) => {
                  $event.preventDefault();
                  bindings.dragging.value = false;
                }}
                onDrop={($event: any) => {
                  $event.preventDefault();
                  (onDrop as Function)($event);
                }}
              >
                <div className="flex size-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                  <CloudUpload className="size-7" />
                </div>
                <div>
                  <p className="text-base font-semibold text-slate-900">{"Drag & Drop Files Here"}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {" Images, Videos, Audio, Documents, Archives · Max "}
                    {formatBytes(maxBytes)}
                    {" per file "}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  className="h-9 rounded-lg bg-violet-600 px-4 hover:bg-violet-700"
                  disabled={busy}
                  onClick={openPicker}
                >
                  {" Choose Files "}
                </Button>
                <input
                  ref={scopeRef(bindings.inputRef)}
                  type="file"
                  className="hidden"
                  multiple
                  accept={acceptAttr}
                  onChange={($event: any) => {
                    startUploads(Array.from(($event.target as HTMLInputElement).files ?? []));
                    ($event.target as HTMLInputElement).value = "";
                  }}
                />
              </div>
              {variant !== "panel" ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e5e1ed] bg-[#faf9fc] px-3 py-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-700">Upload visibility</p>
                    <p className="text-[11px] text-slate-500">
                      Public files can appear on published posts and pages.
                    </p>
                  </div>
                  <Select
                    modelValue={visibility}
                    options={visibilityOptions}
                    aria-label="Upload visibility"
                    className="w-full min-w-0 sm:w-56"
                    onUpdateModelValue={($event: any) => {
                      bindings.visibility.value = $event === "private" ? "private" : "public";
                    }}
                    onChange={($event: any) => {
                      bindings.visibility.value = $event === "private" ? "private" : "public";
                    }}
                  />
                </div>
              ) : null}
              {variant === "panel" ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                  {each(categoryFilters, (filter, __index) => (
                    <button
                      key={filter.key}
                      type="button"
                      className={cx(
                        "rounded-xl border px-3 py-3 text-left transition",
                        cx(
                          acceptCategory === filter.key
                            ? "border-violet-500 bg-violet-50 shadow-sm"
                            : "border-[#e5e1ed] bg-white hover:border-violet-300",
                        ),
                      )}
                      onClick={($event: any) => {
                        setAcceptCategory(filter.key);
                      }}
                    >
                      <Dynamic
                        as={filter.icon}
                        className={cx(
                          "mb-2 size-5",
                          cx(acceptCategory === filter.key ? "text-violet-700" : "text-slate-500"),
                        )}
                      />
                      <p className="text-sm font-semibold text-slate-900">{filter.label}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{filter.hint}</p>
                    </button>
                  ))}
                </div>
              ) : null}
              {queue.length ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{uploadSummary}</h3>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 text-slate-600"
                      onClick={clearFinished}
                    >
                      {" Clear Completed "}
                    </Button>
                  </div>
                  <ul className="space-y-2">
                    {each(queue, (item, __index) => (
                      <li
                        key={item.id}
                        className="flex items-center gap-3 rounded-xl border border-[#e5e1ed] bg-white px-3 py-2.5"
                      >
                        <div className="size-11 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                          {item.previewUrl ? (
                            <img src={item.previewUrl} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-slate-400">
                              <FileText className="size-5" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-slate-900">{item.file.name}</p>
                              <p className="text-xs text-slate-500">{formatBytes(item.file.size)}</p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              {item.error ? (
                                <span className="text-xs font-medium text-destructive">{item.error}</span>
                              ) : item.done ? (
                                <span className="flex items-center gap-1 text-xs font-medium text-emerald-600">
                                  {" Completed "}
                                  <CheckCircle2 className="size-4" />
                                </span>
                              ) : (
                                <span className="flex items-center gap-1 text-xs font-medium text-violet-700">
                                  {item.progress}
                                  {"% "}
                                  <Loader2 className="size-4 animate-spin" />
                                </span>
                              )}
                              {!item.done ? (
                                <button
                                  type="button"
                                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                  aria-label="Cancel upload"
                                  onClick={($event: any) => {
                                    cancel(item.id);
                                  }}
                                >
                                  <X className="size-4" />
                                </button>
                              ) : null}
                            </div>
                          </div>
                          {!item.error ? (
                            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={cx(
                                  "h-full rounded-full transition-all",
                                  cx(item.done ? "bg-emerald-500" : "bg-violet-600"),
                                )}
                                style={cssStyle({ width: `${item.progress}%` })}
                              />
                            </div>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
            {variant === "panel" ? (
              <aside className="w-full shrink-0 space-y-5 border-t border-[#e8e4f0] bg-[#faf9fc] p-4 sm:p-5 lg:w-72 lg:border-l lg:border-t-0">
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-slate-900">Organization</h3>
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-slate-700">Add to folder</p>
                    <Select
                      modelValue={targetFolder}
                      options={folderSelectOptions}
                      aria-label="Add to folder"
                      className="w-full min-w-0"
                      onUpdateModelValue={($event: any) => {
                        emit("update:targetFolder", $event);
                      }}
                      onChange={($event: any) => {
                        emit("update:targetFolder", $event);
                      }}
                    />
                    <p className="text-[11px] text-slate-500">
                      {" New uploads are filed into this folder in your Media Library. "}
                    </p>
                  </div>
                  <div className="space-y-1.5 pt-2">
                    <p className="text-xs font-semibold text-slate-700">Visibility</p>
                    <Select
                      modelValue={visibility}
                      options={visibilityOptions}
                      aria-label="Upload visibility"
                      className="w-full min-w-0"
                      onUpdateModelValue={($event: any) => {
                        bindings.visibility.value = $event === "private" ? "private" : "public";
                      }}
                      onChange={($event: any) => {
                        bindings.visibility.value = $event === "private" ? "private" : "public";
                      }}
                    />
                    <p className="text-[11px] text-slate-500">
                      {" Choose Public so uploaded images can display on published posts and pages. "}
                    </p>
                  </div>
                </div>
              </aside>
            ) : null}
          </div>
        ) : null}
      </>
    );
  };
});
export default MediaUploader;
