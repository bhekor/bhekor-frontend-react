import { screen, viewValues, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import MediaAttachmentDetails from "@/components/media/MediaAttachmentDetails";
import MediaLibraryGrid from "@/components/media/MediaLibraryGrid";
import MediaList from "@/components/media/MediaList";
import MediaPreview from "@/components/media/MediaPreview";
import MediaUploader from "@/components/media/MediaUploader";
import { Button } from "@/components/controls";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/controls";
import { Input } from "@/components/controls";
import { Select, type SelectOption } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import { useMediaFolders } from "@/composables/useMediaFolders";
import { ApiClientError } from "@/lib/api";
import { formatBytes } from "@/lib/format";
import { listMedia } from "@/lib/media-api";
import type { ContentMediaAssociation, MediaCategory, MediaCategoryCounts, MediaItem } from "@/types/media";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Folder,
  FolderPlus,
  Grid2X2,
  Images,
  List,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { derived, field, observe } from "@/model";

const MediaPicker = screen(function MediaPickerController(ctx) {
  const props = ctx.defaults<{
    open: boolean;
    multiple?: boolean;
    /** Pre-selected media public UUIDs */
    selected?: ContentMediaAssociation[];
    /** Opens the library filtered to this category. Other callers keep the previous filter. */
    initialCategory?: MediaCategory | "";
  }>()({
    multiple: true,
    selected: () => [],
    initialCategory: "",
  });
  const emit = ctx.emit;
  type PickerTab = "upload" | "library";
  type DateRange = "" | "7" | "30";
  type ViewMode = "grid" | "list";
  const { canViewMedia, canUploadMedia } = useCmsPermissions();
  const activeTab = field<PickerTab>("library");
  const items = field<MediaItem[]>([]);
  const itemCache = field<Map<string, MediaItem>>(new Map());
  const loading = field(false);
  const error = field<string | null>(null);
  const q = field("");
  const category = field<MediaCategory | "">("");
  const dateRange = field<DateRange>("");
  const showDeleted = field(false);
  const view = field<ViewMode>("grid");
  const page = field(1);
  const meta = field({ page: 1, per_page: 24, total: 0, total_pages: 1 });
  const categoryCounts = field<MediaCategoryCounts>({});
  const selectedMap = field<Map<string, ContentMediaAssociation>>(new Map());
  const detailsId = field<string | null>(null);
  const uploadFolder = field("Uncategorized");
  const folderError = field<string | null>(null);
  const totalRef = derived(() => meta.value.total);
  const {
    folders,
    activeFolder,
    assignableFolderNames,
    refreshFolderCounts,
    filterItemsByFolder,
    createFolder,
    assignMany,
  } = useMediaFolders({
    categoryCounts,
    total: totalRef,
  });
  const selectedIds = derived(() => [...selectedMap.value.keys()]);
  function previewFromSelection(id: string): MediaItem | null {
    const cached = itemCache.value.get(id) ?? items.value.find((item) => item.id === id);
    if (cached) {
      return cached;
    }
    const assoc = selectedMap.value.get(id);
    if (!assoc) {
      return null;
    }
    const mime = assoc.mime_type || "application/octet-stream";
    const category: MediaCategory = mime.startsWith("image/")
      ? "image"
      : mime.startsWith("video/")
        ? "video"
        : mime.startsWith("audio/")
          ? "audio"
          : mime.includes("pdf") || mime.includes("document") || mime.includes("sheet") || mime.includes("text/")
            ? "document"
            : "other";
    return {
      id,
      original_filename: assoc.title || id,
      mime_type: mime,
      extension: "",
      size_bytes: 0,
      category,
      title: assoc.title ?? null,
      alt_text: null,
      description: null,
      width: null,
      height: null,
      checksum: null,
      created_at: null,
      updated_at: null,
      deleted_at: null,
    };
  }
  const selectedItems = derived(() =>
    selectedIds.value.map((id) => previewFromSelection(id)).filter((item): item is MediaItem => Boolean(item)),
  );
  const selectedBytes = derived(() => selectedItems.value.reduce((sum, item) => sum + (item.size_bytes || 0), 0));
  const visibleItems = derived(() => filterItemsByFolder(items.value));
  const detailsItem = derived(() => {
    if (!detailsId.value) {
      return null;
    }
    return itemCache.value.get(detailsId.value) ?? items.value.find((item) => item.id === detailsId.value) ?? null;
  });
  const folderSelectOptions = derived<SelectOption[]>(() =>
    assignableFolderNames.value.map((name) => ({ value: name, label: name })),
  );
  const categoryOptions: SelectOption[] = [
    { value: "", label: "All Media Types" },
    { value: "image", label: "Images" },
    { value: "video", label: "Videos" },
    { value: "audio", label: "Audio" },
    { value: "document", label: "Documents" },
    { value: "other", label: "Other" },
  ];
  const dateOptions: SelectOption[] = [
    { value: "", label: "All Dates" },
    { value: "7", label: "Last 7 days" },
    { value: "30", label: "Last 30 days" },
  ];
  const pageWindow = derived(() => {
    const totalPages = Math.max(1, meta.value.total_pages);
    const current = page.value;
    const pages: number[] = [];
    const start = Math.max(1, current - 2);
    const end = Math.min(totalPages, start + 4);
    for (let i = start; i <= end; i += 1) {
      pages.push(i);
    }
    return pages;
  });
  const showingLabel = derived(() => {
    if (!meta.value.total) {
      return "Showing 0 items";
    }
    const start = (meta.value.page - 1) * meta.value.per_page + 1;
    const end = Math.min(meta.value.total, meta.value.page * meta.value.per_page);
    return `Showing ${start}–${end} of ${meta.value.total.toLocaleString()} items`;
  });
  const canInsert = derived(() => selectedIds.value.length > 0 && !showDeleted.value);
  const insertLabel = derived(() => {
    const count = selectedIds.value.length;
    if (!count) {
      return "Insert Selected";
    }
    return `Insert Selected (${count})`;
  });
  observe(
    () => props.open,
    (open) => {
      if (!open) {
        return;
      }
      selectedMap.value = new Map(
        (props.selected ?? []).map((item) => [
          item.id,
          {
            id: item.id,
            role: item.role || "attachment",
            sort_order: item.sort_order ?? 0,
            mime_type: item.mime_type,
            title: item.title,
          },
        ]),
      );
      detailsId.value = props.selected?.[0]?.id ?? null;
      if (props.initialCategory) {
        category.value = props.initialCategory;
      }
      page.value = 1;
      showDeleted.value = false;
      activeFolder.value = "All Files";
      activeTab.value = canUploadMedia.value && !props.selected?.length ? "upload" : "library";
      error.value = null;
      folderError.value = null;
      void load();
    },
  );
  function createdAfterIso(): string | undefined {
    if (!dateRange.value) {
      return undefined;
    }
    const days = Number(dateRange.value);
    if (!days) {
      return undefined;
    }
    const date = new Date();
    date.setDate(date.getDate() - days);
    return date.toISOString();
  }
  function rememberItems(rows: MediaItem[]) {
    const next = new Map(itemCache.value);
    rows.forEach((item) => next.set(item.id, item));
    itemCache.value = next;
  }
  async function load() {
    if (!canViewMedia.value) {
      error.value = "You do not have permission to browse media.";
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      const result = await listMedia({
        page: page.value,
        per_page: 24,
        q: q.value.trim() || undefined,
        category: category.value || undefined,
        deleted: showDeleted.value ? 1 : undefined,
        sort: "-created_at",
        created_after: createdAfterIso(),
        include_counts: 1,
      });
      items.value = result.items;
      rememberItems(result.items);
      meta.value = {
        page: result.meta.page,
        per_page: result.meta.per_page,
        total: result.meta.total,
        total_pages: result.meta.total_pages,
      };
      if (result.meta.category_counts) {
        categoryCounts.value = result.meta.category_counts;
      }
      refreshFolderCounts();
      if (
        detailsId.value &&
        !result.items.some((item) => item.id === detailsId.value) &&
        !selectedMap.value.has(detailsId.value)
      ) {
        detailsId.value = result.items[0]?.id ?? selectedIds.value[0] ?? null;
      }
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to load media.";
      items.value = [];
    } finally {
      loading.value = false;
    }
  }
  function applyFilters() {
    page.value = 1;
    void load();
  }
  function chooseFolder(name: string) {
    activeFolder.value = name;
    page.value = 1;
    if (name === "Trash") {
      showDeleted.value = true;
    } else {
      showDeleted.value = false;
    }
    void load();
  }
  function onCreateFolder() {
    const name = window.prompt("Name this folder");
    if (!name?.trim()) {
      return;
    }
    folderError.value = createFolder(name);
  }
  function toggle(item: MediaItem) {
    detailsId.value = item.id;
    rememberItems([item]);
    const next = new Map(selectedMap.value);
    if (next.has(item.id)) {
      next.delete(item.id);
    } else {
      if (!props.multiple) {
        next.clear();
      }
      next.set(item.id, {
        id: item.id,
        role: "attachment",
        sort_order: next.size,
        mime_type: item.mime_type,
        title: item.title || item.original_filename,
      });
    }
    let order = 0;
    for (const value of next.values()) {
      value.sort_order = order++;
    }
    selectedMap.value = next;
  }
  function removeFromSelection(id: string) {
    const next = new Map(selectedMap.value);
    next.delete(id);
    let order = 0;
    for (const value of next.values()) {
      value.sort_order = order++;
    }
    selectedMap.value = next;
    if (detailsId.value === id) {
      detailsId.value = selectedIds.value[0] ?? null;
    }
  }
  function onUploaded(uploaded: MediaItem[]) {
    rememberItems(uploaded);
    const folder = uploadFolder.value || "Uncategorized";
    assignMany(
      uploaded.map((item) => item.id),
      folder,
    );
    for (const item of uploaded) {
      if (!props.multiple && selectedMap.value.size > 0) {
        selectedMap.value = new Map();
      }
      selectedMap.value.set(item.id, {
        id: item.id,
        role: "attachment",
        sort_order: selectedMap.value.size,
        mime_type: item.mime_type,
        title: item.title || item.original_filename,
      });
    }
    selectedMap.value = new Map(selectedMap.value);
    detailsId.value = uploaded[0]?.id ?? detailsId.value;
    activeTab.value = "library";
    showDeleted.value = false;
    activeFolder.value = "All Files";
    page.value = 1;
    void load();
  }
  function onDetailsUpdated(item: MediaItem) {
    rememberItems([item]);
    items.value = items.value.map((row) => (row.id === item.id ? item : row));
    if (selectedMap.value.has(item.id)) {
      const existing = selectedMap.value.get(item.id)!;
      selectedMap.value.set(item.id, {
        ...existing,
        mime_type: item.mime_type,
        title: item.title || item.original_filename,
      });
      selectedMap.value = new Map(selectedMap.value);
    }
  }
  function onDetailsDeleted(id: string) {
    items.value = items.value.filter((item) => item.id !== id);
    removeFromSelection(id);
    void load();
  }
  function onDetailsRestored(item: MediaItem) {
    rememberItems([item]);
    showDeleted.value = false;
    activeFolder.value = "All Files";
    detailsId.value = item.id;
    void load();
  }
  function goToPage(value: number) {
    if (value < 1 || value > meta.value.total_pages) {
      return;
    }
    page.value = value;
    void load();
  }
  function confirm() {
    if (!canInsert.value) {
      return;
    }
    emit("confirm", [...selectedMap.value.values()]);
    emit("update:open", false);
  }
  function close() {
    emit("update:open", false);
  }
  const bindings = {
    props,
    emit,
    canViewMedia,
    canUploadMedia,
    activeTab,
    items,
    itemCache,
    loading,
    error,
    q,
    category,
    dateRange,
    showDeleted,
    view,
    page,
    meta,
    categoryCounts,
    selectedMap,
    detailsId,
    uploadFolder,
    folderError,
    totalRef,
    folders,
    activeFolder,
    assignableFolderNames,
    refreshFolderCounts,
    filterItemsByFolder,
    createFolder,
    assignMany,
    selectedIds,
    selectedItems,
    selectedBytes,
    visibleItems,
    detailsItem,
    folderSelectOptions,
    categoryOptions,
    dateOptions,
    pageWindow,
    showingLabel,
    canInsert,
    insertLabel,
  };
  return ($slots) => {
    const {
      props,
      emit,
      canViewMedia,
      canUploadMedia,
      activeTab,
      items,
      itemCache,
      loading,
      error,
      q,
      category,
      dateRange,
      showDeleted,
      view,
      page,
      meta,
      categoryCounts,
      selectedMap,
      detailsId,
      uploadFolder,
      folderError,
      totalRef,
      folders,
      activeFolder,
      assignableFolderNames,
      refreshFolderCounts,
      filterItemsByFolder,
      createFolder,
      assignMany,
      selectedIds,
      selectedItems,
      selectedBytes,
      visibleItems,
      detailsItem,
      folderSelectOptions,
      categoryOptions,
      dateOptions,
      pageWindow,
      showingLabel,
      canInsert,
      insertLabel,
    } = viewValues(bindings);
    const { open, multiple, selected, initialCategory } = props;
    return (
      <>
        <Dialog
          open={open}
          onUpdateOpen={($event: any) => {
            emit("update:open", $event);
          }}
        >
          <DialogContent className="flex h-[min(92vh,880px)] w-[min(96vw,1180px)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl border-[#e5e1ed] p-0 sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#e8e4f0] px-4 py-3 sm:px-5">
              <div className="min-w-0 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                    <Images className="size-4" />
                  </span>
                  <div>
                    <DialogTitle className="text-lg font-bold text-violet-900">Add Media</DialogTitle>
                    <DialogDescription className="text-xs text-slate-500">
                      {" Upload files or choose from the Media Library. "}
                    </DialogDescription>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {canUploadMedia ? (
                    <button
                      type="button"
                      className={cx(
                        "inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-semibold transition",
                        cx(
                          activeTab === "upload"
                            ? "border-violet-600 bg-violet-600 text-white"
                            : "border-violet-300 bg-white text-violet-700 hover:bg-violet-50",
                        ),
                      )}
                      onClick={($event: any) => {
                        bindings.activeTab.value = "upload";
                      }}
                    >
                      <Upload className="size-4" />
                      {" Upload Files "}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={cx(
                      "inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-semibold transition",
                      cx(
                        activeTab === "library"
                          ? "border-violet-600 bg-violet-600 text-white"
                          : "border-violet-300 bg-white text-violet-700 hover:bg-violet-50",
                      ),
                    )}
                    onClick={($event: any) => {
                      bindings.activeTab.value = "library";
                    }}
                  >
                    <Images className="size-4" />
                    {" Media Library "}
                  </button>
                </div>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#fbfafd]">
              {activeTab === "upload" && canUploadMedia ? (
                <MediaUploader
                  variant="panel"
                  folderOptions={folderSelectOptions}
                  targetFolder={uploadFolder}
                  onUpdateTargetFolder={($event: any) => {
                    bindings.uploadFolder.value = $event;
                  }}
                  onUploaded={onUploaded}
                />
              ) : (
                <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                  <aside className="flex max-h-48 w-full shrink-0 flex-col border-b border-[#e8e4f0] bg-white lg:max-h-none lg:w-56 lg:border-b-0 lg:border-r">
                    <div className="flex items-center justify-between px-3 py-3">
                      <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                        <Folder className="size-4 text-slate-600" />
                        {" Media Folders "}
                      </h2>
                      <button
                        type="button"
                        className="flex size-7 items-center justify-center rounded-md text-slate-600 hover:bg-violet-50 hover:text-violet-700"
                        aria-label="Create folder"
                        onClick={onCreateFolder}
                      >
                        <FolderPlus className="size-4" />
                      </button>
                    </div>
                    {folderError ? <p className="px-3 pb-2 text-xs text-destructive">{folderError}</p> : null}
                    <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
                      {each(folders, (folder, __index) => (
                        <button
                          key={folder.name}
                          type="button"
                          className={cx(
                            "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium transition",
                            cx(
                              activeFolder === folder.name
                                ? "bg-[#f0e7ff] text-violet-700"
                                : "text-slate-700 hover:bg-slate-50",
                            ),
                          )}
                          onClick={($event: any) => {
                            chooseFolder(folder.name);
                          }}
                        >
                          {folder.name === "Trash" ? (
                            <Trash2 className="size-4 shrink-0" />
                          ) : (
                            <Folder className="size-4 shrink-0" />
                          )}
                          <span className="min-w-0 flex-1 truncate">
                            {folder.name === "All Files" ? "All Media" : folder.name}
                          </span>
                          <span className="text-xs tabular-nums text-slate-500">
                            {folder.count.toLocaleString()}
                          </span>
                        </button>
                      ))}
                    </div>
                  </aside>
                  <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                    <div className="flex flex-col gap-2 border-b border-[#e8e4f0] bg-white px-3 py-3 sm:flex-row sm:items-center sm:px-4">
                      <div className="flex items-center gap-1 rounded-lg border border-[#e5e1ed] p-0.5">
                        <button
                          type="button"
                          className={cx(
                            "flex size-8 items-center justify-center rounded-md transition",
                            cx(view === "grid" ? "bg-violet-600 text-white" : "text-slate-500 hover:bg-slate-50"),
                          )}
                          aria-label="Grid view"
                          onClick={($event: any) => {
                            bindings.view.value = "grid";
                          }}
                        >
                          <Grid2X2 className="size-4" />
                        </button>
                        <button
                          type="button"
                          className={cx(
                            "flex size-8 items-center justify-center rounded-md transition",
                            cx(view === "list" ? "bg-violet-600 text-white" : "text-slate-500 hover:bg-slate-50"),
                          )}
                          aria-label="List view"
                          onClick={($event: any) => {
                            bindings.view.value = "list";
                          }}
                        >
                          <List className="size-4" />
                        </button>
                      </div>
                      <Select
                        modelValue={category}
                        options={categoryOptions}
                        aria-label="Media type"
                        size="sm"
                        className="min-w-[150px]"
                        onUpdateModelValue={($event: any) => {
                          bindings.category.value = ($event || "") as MediaCategory | "";
                          applyFilters();
                        }}
                      />
                      <Select
                        modelValue={dateRange}
                        options={dateOptions}
                        aria-label="Date range"
                        size="sm"
                        className="min-w-[140px]"
                        onUpdateModelValue={($event: any) => {
                          bindings.dateRange.value = ($event || "") as DateRange;
                          applyFilters();
                        }}
                      />
                      <div className="relative min-w-0 flex-1">
                        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                        <Input
                          modelValue={q}
                          onUpdateModelValue={($value: any) => {
                            bindings.q.value = $value;
                          }}
                          placeholder="Search media..."
                          className="h-10 rounded-[10px] border-[#d9d5e7]/75 bg-white pl-9 focus-visible:ring-violet-200"
                          onKeyDown={($event: any) => {
                            if ($event.key !== "Enter") return;
                            $event.preventDefault();
                            (applyFilters as Function)($event);
                          }}
                        />
                      </div>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
                      {error ? (
                        <p className="mb-3 text-sm text-destructive" role="alert">
                          {error}
                        </p>
                      ) : null}
                      {loading ? (
                        <div
                          className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5"
                          aria-busy="true"
                        >
                          {each(10, (n, __index) => (
                            <Skeleton key={n} className="aspect-square w-full rounded-xl" />
                          ))}
                        </div>
                      ) : visibleItems.length ? (
                        <>
                          {view === "grid" ? (
                            <MediaLibraryGrid
                              items={visibleItems}
                              selectable
                              selectedIds={selectedIds}
                              selectedId={detailsId}
                              onToggle={toggle}
                            />
                          ) : (
                            <MediaList
                              items={visibleItems}
                              selectable
                              selectedIds={selectedIds}
                              selectedId={detailsId}
                              onToggle={toggle}
                            />
                          )}
                        </>
                      ) : (
                        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#d9d5e7] bg-white px-6 py-16 text-center">
                          <CloudUpload className="mb-3 size-10 text-violet-400" />
                          <p className="font-semibold text-slate-900">No media found</p>
                          <p className="mt-1 max-w-sm text-sm text-slate-500">
                            {canUploadMedia
                              ? "Try another search, change folders, or upload files from the Upload Files tab."
                              : "Try adjusting search or filters."}
                          </p>
                          {canUploadMedia ? (
                            <Button
                              type="button"
                              className="mt-4 bg-violet-600 hover:bg-violet-700"
                              onClick={($event: any) => {
                                bindings.activeTab.value = "upload";
                              }}
                            >
                              {" Upload Files "}
                            </Button>
                          ) : null}
                        </div>
                      )}
                    </div>
                    {meta.total_pages > 1 || meta.total > 0 ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e8e4f0] bg-white px-3 py-2.5 text-sm text-slate-600 sm:px-4">
                        <span>{showingLabel}</span>
                        {meta.total_pages > 1 ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              className="flex size-8 items-center justify-center rounded-md border border-[#e5e1ed] hover:bg-slate-50 disabled:opacity-40"
                              disabled={page <= 1}
                              aria-label="Previous page"
                              onClick={($event: any) => {
                                goToPage(page - 1);
                              }}
                            >
                              <ChevronLeft className="size-4" />
                            </button>
                            {each(pageWindow, (pageNumber, __index) => (
                              <button
                                key={pageNumber}
                                type="button"
                                className={cx(
                                  "flex size-8 items-center justify-center rounded-md text-sm font-medium transition",
                                  cx(
                                    pageNumber === page
                                      ? "bg-violet-600 text-white"
                                      : "text-slate-600 hover:bg-violet-50",
                                  ),
                                )}
                                onClick={($event: any) => {
                                  goToPage(pageNumber);
                                }}
                              >
                                {pageNumber}
                              </button>
                            ))}
                            <button
                              type="button"
                              className="flex size-8 items-center justify-center rounded-md border border-[#e5e1ed] hover:bg-slate-50 disabled:opacity-40"
                              disabled={page >= meta.total_pages}
                              aria-label="Next page"
                              onClick={($event: any) => {
                                goToPage(page + 1);
                              }}
                            >
                              <ChevronRight className="size-4" />
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                  <div className="max-h-72 w-full shrink-0 border-t border-[#e8e4f0] lg:max-h-none lg:w-72 lg:border-l lg:border-t-0">
                    <MediaAttachmentDetails
                      item={detailsItem}
                      onUpdated={onDetailsUpdated}
                      onDeleted={onDetailsDeleted}
                      onRestored={onDetailsRestored}
                    />
                  </div>
                </div>
              )}
            </div>
            <div className="flex flex-col gap-3 border-t border-[#e8e4f0] bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
                <p className="text-sm font-medium text-slate-700">
                  {selectedIds.length ? (
                    <>
                      {selectedIds.length}
                      {" item"}
                      {selectedIds.length === 1 ? "" : "s"}
                      {" selected "}
                      {selectedBytes ? (
                        <span className="text-slate-500">({formatBytes(selectedBytes)})</span>
                      ) : null}
                    </>
                  ) : (
                    <>No items selected</>
                  )}
                </p>
                {selectedItems.length ? (
                  <div className="flex items-center gap-2">
                    {each(selectedItems.slice(0, 6), (item, __index) => (
                      <div
                        key={item.id}
                        className="relative size-10 overflow-hidden rounded-lg border border-[#e5e1ed]"
                      >
                        <MediaPreview item={item} className="h-full w-full" loadImage={!item.deleted_at} />
                        <button
                          type="button"
                          className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-slate-800 text-white"
                          aria-label={`Remove ${item.original_filename}`}
                          onClick={($event: any) => {
                            removeFromSelection(item.id);
                          }}
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    ))}
                    {selectedItems.length > 6 ? (
                      <span className="text-xs text-slate-500">+{selectedItems.length - 6}</span>
                    ) : null}
                  </div>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {activeTab === "upload" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-slate-600"
                    onClick={($event: any) => {
                      bindings.activeTab.value = "library";
                    }}
                  >
                    {" Browse Library "}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  className="border-violet-300 text-violet-700"
                  onClick={close}
                >
                  {" Cancel "}
                </Button>
                <Button
                  type="button"
                  className="bg-violet-600 hover:bg-violet-700"
                  disabled={!canInsert}
                  onClick={confirm}
                >
                  <Check className="mr-1.5 size-4" /> {insertLabel}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </>
    );
  };
});
export default MediaPicker;
