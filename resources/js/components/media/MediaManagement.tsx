import { screen, viewValues, each, cssStyle, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import MediaDetailsPanel from "@/components/media/MediaDetailsPanel";
import MediaPreview from "@/components/media/MediaPreview";
import MediaUploader from "@/components/media/MediaUploader";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import { ConfirmDialog } from "@/components/controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/controls";
import { EmptyState } from "@/components/controls";
import { FilterBar, SearchField } from "@/components/controls";
import { Input } from "@/components/controls";
import { Select, type SelectOption } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { ApiClientError } from "@/lib/api";
import { formatDateTime } from "@/lib/datetime";
import { formatBytes } from "@/lib/format";
import { deleteMedia, listMedia, mediaFileUrl, restoreMedia } from "@/lib/media-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { SharedData } from "@/types";
import type { MediaCategory, MediaCategoryCounts, MediaItem, MediaVisibility } from "@/types/media";
import { Head } from "@inertiajs/react";
import { pageData } from "@/model";

import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  File,
  FileAudio,
  FileText,
  Film,
  Filter,
  Folder,
  FolderPlus,
  Grid2X2,
  Image as ImageIcon,
  List,
  MoreVertical,
  Pencil,
  Play,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { derived, mount, field } from "@/model";
import "./MediaManagement.css";

const MediaManagement = screen(function MediaManagementController(ctx) {
  type FolderInfo = { name: string; count: number; path?: string };
  type MediaCard = { item: MediaItem; thumbnail: string; folder: string };
  type DateRange = "" | "7" | "30";
  type ConfirmKind = "delete" | "restore";
  const FOLDER_LIST_KEY = "bhekor.cms.media.folders";
  const FOLDER_MAP_KEY = "bhekor.cms.media.folderMap";
  const DEFAULT_FOLDERS = [
    "All Files",
    "Uncategorized",
    "Website",
    "Blog",
    "Pages",
    "Themes",
    "Uploads",
    "Temp",
    "Trash",
  ] as const;
  const page = pageData<SharedData>();
  const { canViewMedia, canUploadMedia, canUpdateMedia, canDeleteMedia, canRestoreMedia } = useCmsPermissions();
  const items = field<MediaItem[]>([]);
  const selectedId = field<string | null>(null);
  const loading = field(true);
  const error = field("");
  const forbidden = field(false);
  const q = field("");
  const category = field<MediaCategory | "">("");
  const visibility = field<MediaVisibility | "">("");
  const sort = field("-created_at");
  const dateRange = field<DateRange>("");
  const showDeleted = field(false);
  const view = field<"grid" | "list">("grid");
  const pageNumber = field(1);
  const meta = field({ page: 1, per_page: 24, total: 0, total_pages: 1 });
  const categoryCounts = field<MediaCategoryCounts>({});
  const storageBytes = field(0);
  const storageQuotaBytes = field(10 * 1024 * 1024 * 1024);
  const activeFolder = field("All Files");
  const uploadOpen = field(false);
  const editingDetails = field(false);
  const selectedIds = field<string[]>([]);
  const activeTab = field<MediaCategory | "all">("all");
  const filterOpen = field(false);
  const acting = field(false);
  const confirmOpen = field(false);
  const confirmKind = field<ConfirmKind>("delete");
  const folderMap = field<Record<string, string>>(loadFolderMap());
  const folders = field<FolderInfo[]>(buildFolderInfos(loadFolderNames()));
  const categories: { key: MediaCategory | "all"; label: string }[] = [
    { key: "all", label: "All Media" },
    { key: "image", label: "Images" },
    { key: "video", label: "Videos" },
    { key: "audio", label: "Audio" },
    { key: "document", label: "Documents" },
    { key: "other", label: "Other" },
  ];
  const categorySelectOptions: SelectOption[] = [
    { value: "", label: "All Media Types" },
    { value: "image", label: "Images" },
    { value: "video", label: "Videos" },
    { value: "audio", label: "Audio" },
    { value: "document", label: "Documents" },
    { value: "other", label: "Other" },
  ];
  const dateSelectOptions: SelectOption[] = [
    { value: "", label: "All Dates" },
    { value: "7", label: "Last 7 days" },
    { value: "30", label: "Last 30 days" },
  ];
  const sortSelectOptions: SelectOption[] = [
    { value: "-created_at", label: "Date Added (Newest)" },
    { value: "created_at", label: "Date Added (Oldest)" },
    { value: "title", label: "Name (A–Z)" },
    { value: "-size_bytes", label: "Largest" },
    { value: "size_bytes", label: "Smallest" },
  ];
  const visibilitySelectOptions: SelectOption[] = [
    { value: "", label: "All visibility" },
    { value: "public", label: "Public" },
    { value: "private", label: "Private" },
  ];
  const maxBytes = derived(() => page.props.cms?.media_max_upload_bytes ?? 10 * 1024 * 1024);
  const cards = derived<MediaCard[]>(() => {
    const source: MediaCard[] = items.value.map((item) => ({
      item,
      thumbnail: "",
      folder: folderMap.value[item.id] || "Uncategorized",
    }));

    if (activeFolder.value === "Trash") {
      return source;
    }
    if (activeFolder.value === "All Files") {
      return source;
    }
    if (activeFolder.value === "Uncategorized") {
      return source.filter((card) => card.folder === "Uncategorized");
    }
    return source.filter((card) => card.folder === activeFolder.value);
  });
  const selectedMediaCard = derived(() => {
    const fromCards = cards.value.find((card) => card.item.id === selectedId.value);
    if (fromCards) return fromCards;
    const item = items.value.find((row) => row.id === selectedId.value);
    if (!item) return undefined;
    return { item, thumbnail: "", folder: folderMap.value[item.id] || "Uncategorized" } satisfies MediaCard;
  });
  const total = derived(() => meta.value.total);
  const totalPages = derived(() => Math.max(1, meta.value.total_pages || Math.ceil(total.value / 24) || 1));
  const selectedSize = derived(() =>
    selectedMediaCard.value ? formatBytes(selectedMediaCard.value.item.size_bytes) : "",
  );
  const storageUsedPercent = derived(() => {
    if (!storageQuotaBytes.value) return 0;
    return Math.min(100, Math.round((storageBytes.value / storageQuotaBytes.value) * 100));
  });
  const moveFolderNames = derived(() =>
    folders.value.map((folder) => folder.name).filter((name) => !["All Files", "Trash"].includes(name)),
  );
  const emptyTitle = derived(() => {
    if (showDeleted.value) return "Trash is empty";
    if (
      q.value ||
      category.value ||
      visibility.value ||
      dateRange.value ||
      (activeFolder.value !== "All Files" && activeFolder.value !== "Uncategorized")
    ) {
      return "No media found";
    }
    return "No media yet";
  });
  const emptyDescription = derived(() => {
    if (showDeleted.value) return "Deleted media will appear here until they are restored.";
    if (
      activeFolder.value !== "All Files" &&
      activeFolder.value !== "Uncategorized" &&
      activeFolder.value !== "Trash"
    ) {
      return "Move files into this folder from the card menu, or choose All Files.";
    }
    if (q.value || category.value || visibility.value || dateRange.value) {
      return "Try adjusting your search or filters.";
    }
    return "Upload images, videos, documents, and other assets to get started.";
  });
  const confirmTitle = derived(() => (confirmKind.value === "restore" ? "Restore media?" : "Delete media?"));
  const confirmDescription = derived(() => {
    const count = selectedIds.value.length;
    if (confirmKind.value === "restore") {
      return count === 1
        ? "Restore the selected media item to the library?"
        : `Restore ${count} selected media items to the library?`;
    }
    return count === 1
      ? "Soft-delete the selected media item? You can restore it later from Trash."
      : `Soft-delete ${count} selected media items? You can restore them later from Trash.`;
  });
  const confirmLabel = derived(() => (confirmKind.value === "restore" ? "Restore" : "Delete"));
  function loadFolderNames(): string[] {
    try {
      const raw = localStorage.getItem(FOLDER_LIST_KEY);
      if (!raw) return [...DEFAULT_FOLDERS];
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [...DEFAULT_FOLDERS];
      const names = parsed.map(String).filter(Boolean);
      const merged: string[] = [...DEFAULT_FOLDERS];
      names.forEach((name) => {
        if (!merged.some((existing) => existing.toLowerCase() === name.toLowerCase())) {
          merged.splice(merged.length - 1, 0, name);
        }
      });
      return merged;
    } catch {
      return [...DEFAULT_FOLDERS];
    }
  }
  function loadFolderMap(): Record<string, string> {
    try {
      const raw = localStorage.getItem(FOLDER_MAP_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== "object") return {};
      return parsed as Record<string, string>;
    } catch {
      return {};
    }
  }
  function persistFolders() {
    const defaults = new Set<string>(DEFAULT_FOLDERS);
    const custom = folders.value.map((folder) => folder.name).filter((name) => !defaults.has(name));
    localStorage.setItem(FOLDER_LIST_KEY, JSON.stringify([...DEFAULT_FOLDERS.slice(0, -1), ...custom, "Trash"]));
  }
  function persistFolderMap() {
    localStorage.setItem(FOLDER_MAP_KEY, JSON.stringify(folderMap.value));
  }
  function buildFolderInfos(names: string[]): FolderInfo[] {
    return names.map((name) => ({ name, count: 0 }));
  }
  function refreshFolderCounts() {
    const counts: Record<string, number> = {};
    folders.value.forEach((folder) => {
      counts[folder.name] = 0;
    });

    const all = categoryCounts.value.all ?? meta.value.total;
    const trash = categoryCounts.value.trash ?? 0;
    counts["All Files"] = all;
    counts.Trash = trash;

    let assigned = 0;
    Object.values(folderMap.value).forEach((folderName) => {
      if (!folderName || folderName === "Uncategorized") return;
      counts[folderName] = (counts[folderName] ?? 0) + 1;
      assigned += 1;
    });
    counts.Uncategorized = Math.max(0, all - assigned);

    folders.value = folders.value.map((folder) => ({
      ...folder,
      count: counts[folder.name] ?? 0,
    }));
  }
  function createdAfterIso(): string | undefined {
    if (!dateRange.value) return undefined;
    const days = Number(dateRange.value);
    if (!days) return undefined;
    const date = new Date();
    date.setDate(date.getDate() - days);
    return date.toISOString();
  }
  function countFor(key: MediaCategory | "all"): number {
    return categoryCounts.value[key] ?? (key === "all" ? meta.value.total : 0);
  }
  function folderCount(folder: FolderInfo): number {
    return folder.count;
  }
  async function load() {
    if (!canViewMedia.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = "";
    forbidden.value = false;
    try {
      const result = await listMedia({
        page: pageNumber.value,
        per_page: 24,
        q: q.value.trim() || undefined,
        category: category.value || undefined,
        visibility: visibility.value || undefined,
        deleted: showDeleted.value ? 1 : undefined,
        sort: sort.value || "-created_at",
        created_after: createdAfterIso(),
        include_counts: 1,
      });
      items.value = result.items;
      meta.value = {
        page: result.meta.page,
        per_page: result.meta.per_page,
        total: result.meta.total,
        total_pages: result.meta.total_pages,
      };
      if (result.meta.category_counts) {
        categoryCounts.value = result.meta.category_counts;
      }
      if (typeof result.meta.storage_bytes === "number") {
        storageBytes.value = result.meta.storage_bytes;
      }
      if (typeof result.meta.storage_quota_bytes === "number") {
        storageQuotaBytes.value = result.meta.storage_quota_bytes;
      }
      refreshFolderCounts();
      if (!selectedId.value && result.items.length > 0) {
        selectedId.value = result.items[0].id;
        if (!selectedIds.value.length) {
          selectedIds.value = [result.items[0].id];
        }
      }
      if (selectedId.value && !items.value.some((item) => item.id === selectedId.value)) {
        selectedId.value = result.items[0]?.id ?? null;
        if (selectedId.value && !selectedIds.value.includes(selectedId.value)) {
          selectedIds.value = selectedId.value ? [selectedId.value] : [];
        }
      }
      selectedIds.value = selectedIds.value.filter((id) => items.value.some((item) => item.id === id));
    } catch (err) {
      items.value = [];
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load media.";
      }
    } finally {
      loading.value = false;
    }
  }
  function applyFilters() {
    pageNumber.value = 1;
    selectedIds.value = [];
    void load();
  }
  function selectCategory(value: typeof activeTab.value) {
    activeTab.value = value;
    category.value = value === "all" ? "" : value;
    pageNumber.value = 1;
    selectedIds.value = [];
    void load();
  }
  function onCategorySelectChange(value: string) {
    category.value = (value || "") as MediaCategory | "";
    activeTab.value = category.value === "" ? "all" : category.value;
    applyFilters();
  }
  function onDateSelectChange(value: string) {
    dateRange.value = (value || "") as DateRange;
    applyFilters();
  }
  function onSortSelectChange(value: string) {
    sort.value = value || "-created_at";
    applyFilters();
  }
  function onVisibilitySelectChange(value: string) {
    visibility.value = (value || "") as MediaVisibility | "";
    applyFilters();
  }
  function onUploaded() {
    pageNumber.value = 1;
    showDeleted.value = false;
    activeFolder.value = "All Files";
    uploadOpen.value = false;
    void load();
  }
  function isSelected(id: string) {
    return selectedIds.value.includes(id);
  }
  function setSelected(id: string, checked: boolean | "indeterminate") {
    const next = checked === true;
    selectedIds.value = next
      ? selectedIds.value.includes(id)
        ? selectedIds.value
        : [...selectedIds.value, id]
      : selectedIds.value.filter((value) => value !== id);
    if (next) {
      selectedId.value = id;
    }
  }
  const headerChecked = derived(() => {
    if (cards.value.length === 0 || selectedIds.value.length === 0) return false;
    if (cards.value.every((card) => selectedIds.value.includes(card.item.id))) return true;
    return "indeterminate" as const;
  });
  function setAllSelected(checked: boolean | "indeterminate") {
    selectedIds.value = checked === true ? cards.value.map((card) => card.item.id) : [];
    if (checked === true && cards.value[0]) {
      selectedId.value = cards.value[0].item.id;
    }
  }
  function fileType(item: MediaItem) {
    return item.extension.toUpperCase();
  }
  function cardTypeIcon(item: MediaItem) {
    return item.category === "video"
      ? Film
      : item.category === "audio"
        ? FileAudio
        : item.category === "image"
          ? ImageIcon
          : item.mime_type === "application/pdf"
            ? FileText
            : File;
  }
  function mediaUrl(card: MediaCard) {
    return mediaFileUrl(card.item.id);
  }
  async function copyUrl(card: MediaCard) {
    try {
      await navigator.clipboard.writeText(mediaUrl(card));
    } catch {
      error.value = "Unable to copy the media URL.";
    }
  }
  function downloadCard(card: MediaCard) {
    const anchor = document.createElement("a");
    anchor.href = mediaUrl(card);
    anchor.download = card.item.original_filename;
    anchor.target = "_blank";
    anchor.rel = "noreferrer";
    anchor.click();
  }
  function requestDeleteSelected() {
    if (!selectedIds.value.length || !canDeleteMedia.value) return;
    confirmKind.value = "delete";
    confirmOpen.value = true;
  }
  function requestRestoreSelected() {
    if (!selectedIds.value.length || !canRestoreMedia.value) return;
    confirmKind.value = "restore";
    confirmOpen.value = true;
  }
  async function runConfirmedAction() {
    acting.value = true;
    error.value = "";
    const ids = [...selectedIds.value];
    try {
      if (confirmKind.value === "delete") {
        for (const id of ids) {
          await deleteMedia(id);
        }
      } else {
        for (const id of ids) {
          await restoreMedia(id);
        }
        showDeleted.value = false;
        activeFolder.value = "All Files";
      }
      selectedIds.value = [];
      selectedId.value = null;
      confirmOpen.value = false;
      const count = ids.length;
      toast.success(
        confirmKind.value === "delete"
          ? `${count === 1 ? "Media item" : `${count} media items`} deleted.`
          : `${count === 1 ? "Media item" : `${count} media items`} restored.`,
      );
      await load();
    } catch (err) {
      error.value =
        err instanceof ApiClientError
          ? err.message
          : confirmKind.value === "restore"
            ? "Unable to restore media."
            : "Unable to delete media.";
      notifyApiError(err, {
        fallback: confirmKind.value === "restore" ? "Unable to restore media." : "Unable to delete media.",
        dedupeKey: "media-action",
      });
      confirmOpen.value = false;
    } finally {
      acting.value = false;
    }
  }
  function onUpdated(item: MediaItem) {
    items.value = items.value.map((row) => (row.id === item.id ? item : row));
  }
  function onDeleted(id: string) {
    items.value = items.value.filter((item) => item.id !== id);
    selectedIds.value = selectedIds.value.filter((value) => value !== id);
    selectedId.value = null;
    editingDetails.value = false;
    void load();
  }
  function onRestored(item: MediaItem) {
    selectedId.value = item.id;
    showDeleted.value = false;
    activeFolder.value = "All Files";
    editingDetails.value = false;
    void load();
  }
  function createFolder() {
    const name = window.prompt("Name this folder");
    if (!name?.trim()) return;
    const trimmed = name.trim();
    if (folders.value.some((folder) => folder.name.toLowerCase() === trimmed.toLowerCase())) {
      error.value = "A folder with that name already exists.";
      return;
    }
    folders.value.splice(folders.value.length - 1, 0, { name: trimmed, count: 0 });
    persistFolders();
    refreshFolderCounts();
  }
  function assignFolder(card: MediaCard, folderName: string) {
    if (folderName === "Uncategorized") {
      const next = { ...folderMap.value };
      delete next[card.item.id];
      folderMap.value = next;
    } else {
      folderMap.value = { ...folderMap.value, [card.item.id]: folderName };
    }
    persistFolderMap();
    refreshFolderCounts();
  }
  function openCard(card: MediaCard) {
    selectedId.value = card.item.id;
    setSelected(card.item.id, true);
  }
  function chooseFolder(folder: FolderInfo) {
    activeFolder.value = folder.name;
    activeTab.value = "all";
    category.value = "";
    selectedIds.value = [];
    pageNumber.value = 1;
    if (folder.name === "Trash") {
      showDeleted.value = true;
    } else {
      showDeleted.value = false;
    }
    void load();
  }
  function goToPage(value: number) {
    if (value < 1 || value > totalPages.value) return;
    pageNumber.value = value;
    void load();
  }
  function bulkDownload() {
    selectedIds.value.forEach((id) => {
      const card = cards.value.find((row) => row.item.id === id);
      if (card) downloadCard(card);
    });
  }
  async function bulkCopy() {
    const urls = selectedIds.value
      .map((id) => cards.value.find((row) => row.item.id === id))
      .filter((card): card is MediaCard => Boolean(card))
      .map((card) => mediaUrl(card));
    if (!urls.length) return;
    try {
      await navigator.clipboard.writeText(urls.join("\n"));
    } catch {
      error.value = "Unable to copy media URLs.";
    }
  }
  mount(() => {
    void load();
  });
  const bindings = {
    FOLDER_LIST_KEY,
    FOLDER_MAP_KEY,
    DEFAULT_FOLDERS,
    page,
    canViewMedia,
    canUploadMedia,
    canUpdateMedia,
    canDeleteMedia,
    canRestoreMedia,
    items,
    selectedId,
    loading,
    error,
    forbidden,
    q,
    category,
    visibility,
    sort,
    dateRange,
    showDeleted,
    view,
    pageNumber,
    meta,
    categoryCounts,
    storageBytes,
    storageQuotaBytes,
    activeFolder,
    uploadOpen,
    editingDetails,
    selectedIds,
    activeTab,
    filterOpen,
    acting,
    confirmOpen,
    confirmKind,
    folderMap,
    folders,
    categories,
    categorySelectOptions,
    dateSelectOptions,
    sortSelectOptions,
    visibilitySelectOptions,
    maxBytes,
    cards,
    selectedMediaCard,
    total,
    totalPages,
    selectedSize,
    storageUsedPercent,
    moveFolderNames,
    emptyTitle,
    emptyDescription,
    confirmTitle,
    confirmDescription,
    confirmLabel,
    headerChecked,
  };
  return ($slots) => {
    const {
      FOLDER_LIST_KEY,
      FOLDER_MAP_KEY,
      DEFAULT_FOLDERS,
      page,
      canViewMedia,
      canUploadMedia,
      canUpdateMedia,
      canDeleteMedia,
      canRestoreMedia,
      items,
      selectedId,
      loading,
      error,
      forbidden,
      q,
      category,
      visibility,
      sort,
      dateRange,
      showDeleted,
      view,
      pageNumber,
      meta,
      categoryCounts,
      storageBytes,
      storageQuotaBytes,
      activeFolder,
      uploadOpen,
      editingDetails,
      selectedIds,
      activeTab,
      filterOpen,
      acting,
      confirmOpen,
      confirmKind,
      folderMap,
      folders,
      categories,
      categorySelectOptions,
      dateSelectOptions,
      sortSelectOptions,
      visibilitySelectOptions,
      maxBytes,
      cards,
      selectedMediaCard,
      total,
      totalPages,
      selectedSize,
      storageUsedPercent,
      moveFolderNames,
      emptyTitle,
      emptyDescription,
      confirmTitle,
      confirmDescription,
      confirmLabel,
      headerChecked,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Media Library" />
        <AppLayout>
          <div data-s43925117a="" className="media-page min-h-full text-[#171626]">
            {canViewMedia ? (
              <main
                data-s43925117a=""
                className="media-main mx-auto flex max-w-[1700px] flex-col gap-4 px-5 pb-5 pt-5 md:px-7"
              >
                <section data-s43925117a="" className="flex flex-wrap items-center justify-between gap-4">
                  <div data-s43925117a="" className="flex items-center gap-4">
                    <span
                      data-s43925117a=""
                      className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700"
                    >
                      <ImageIcon className="size-[22px]" />
                    </span>
                    <div data-s43925117a="">
                      <h1 data-s43925117a="" className="text-[22px] font-bold leading-tight tracking-[-0.03em]">
                        Media Library
                      </h1>
                      <p data-s43925117a="" className="mt-1 text-[15px] text-[#55536a]">
                        Manage your website files including images, videos, documents, and other media assets.
                      </p>
                    </div>
                  </div>
                  <div data-s43925117a="" className="flex items-center gap-3">
                    <Button
                      variant="outline"
                      className="h-[44px] rounded-[10px] border-[#dedbea]/70 bg-white px-5"
                      onClick={createFolder}
                    >
                      <FolderPlus className="size-4" />
                      Create Folder
                    </Button>
                    {canUploadMedia ? (
                      <Button
                        className="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                        onClick={($event: any) => {
                          bindings.uploadOpen.value = true;
                        }}
                      >
                        <Upload className="size-4" />
                        Upload Media
                      </Button>
                    ) : null}
                  </div>
                </section>
                <nav
                  data-s43925117a=""
                  className="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-[12px] border border-[#e3dfec]/70 bg-white p-0.5"
                >
                  {each(categories, (entry, __index) => (
                    <button
                      data-s43925117a=""
                      key={entry.key}
                      className={cx(
                        "flex h-[38px] shrink-0 items-center gap-2 rounded-[9px] px-4 text-sm font-medium",
                        cx(
                          activeTab === entry.key
                            ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                            : "text-slate-800 hover:bg-violet-50",
                        ),
                      )}
                      onClick={($event: any) => {
                        selectCategory(entry.key);
                      }}
                    >
                      {entry.label}
                      <span
                        data-s43925117a=""
                        className={cx(
                          "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                          cx(activeTab === entry.key ? "bg-white/15 text-white" : "bg-[#f0eef5] text-slate-700"),
                        )}
                      >
                        {countFor(entry.key)}
                      </span>
                    </button>
                  ))}
                </nav>
                <FilterBar
                  actions={
                    <>
                      <div
                        data-s43925117a=""
                        className="flex h-[42px] items-center gap-1 rounded-[10px] border border-[#d9d5e7]/70 bg-white p-0.5"
                      >
                        <button
                          data-s43925117a=""
                          type="button"
                          className={cx(
                            "flex size-[36px] items-center justify-center rounded-[8px]",
                            cx(
                              view === "grid"
                                ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                                : "text-slate-700 hover:bg-violet-50",
                            ),
                          )}
                          aria-label="Grid view"
                          onClick={($event: any) => {
                            bindings.view.value = "grid";
                          }}
                        >
                          <Grid2X2 className="size-[18px]" />
                        </button>
                        <button
                          data-s43925117a=""
                          type="button"
                          className={cx(
                            "flex size-[36px] items-center justify-center rounded-[8px]",
                            cx(
                              view === "list"
                                ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                                : "text-slate-700 hover:bg-violet-50",
                            ),
                          )}
                          aria-label="List view"
                          onClick={($event: any) => {
                            bindings.view.value = "list";
                          }}
                        >
                          <List className="size-[18px]" />
                        </button>
                      </div>
                      <Select
                        modelValue={sort}
                        onUpdateModelValue={($value: any) => {
                          bindings.sort.value = $value;
                        }}
                        options={sortSelectOptions}
                        placeholder="Sort"
                        aria-label="Sort media"
                        className="min-w-[190px]"
                        onChange={onSortSelectChange}
                      />
                      <Button
                        variant="outline"
                        className="h-[42px] rounded-[10px] border-[#d9d5e7]/70 bg-white px-4"
                        onClick={($event: any) => {
                          bindings.filterOpen.value = !filterOpen;
                        }}
                      >
                        <Filter className="size-4" />
                        Filters
                      </Button>
                    </>
                  }
                  panel={
                    filterOpen ? (
                      <>
                        <div data-s43925117a="" className="rounded-xl border border-[#e5e1ed]/70 bg-white p-3">
                          <div
                            data-s43925117a=""
                            className="flex flex-wrap items-center gap-3 text-xs text-slate-600"
                          >
                            <span data-s43925117a="" className="font-semibold text-slate-800">
                              Visibility
                            </span>
                            <Select
                              modelValue={visibility}
                              onUpdateModelValue={($value: any) => {
                                bindings.visibility.value = $value;
                              }}
                              options={visibilitySelectOptions}
                              placeholder="All visibility"
                              aria-label="Filter by visibility"
                              size="sm"
                              className="min-w-[160px]"
                              onChange={onVisibilitySelectChange}
                            />
                            <span data-s43925117a="" className="text-slate-500">
                              Search applies when you press Enter. Visibility and dates update the library
                              immediately.
                            </span>
                          </div>
                        </div>
                      </>
                    ) : null
                  }
                >
                  <SearchField
                    modelValue={q}
                    onUpdateModelValue={($value: any) => {
                      bindings.q.value = $value;
                    }}
                    placeholder="Search media..."
                    aria-label="Search media"
                    className="min-w-[200px] border-[#d9d5e7]/70"
                    onSubmit={applyFilters}
                  />
                  <Select
                    modelValue={category}
                    onUpdateModelValue={($value: any) => {
                      bindings.category.value = $value;
                    }}
                    options={categorySelectOptions}
                    placeholder="All Media Types"
                    aria-label="Filter by media type"
                    className="min-w-[180px]"
                    onChange={onCategorySelectChange}
                  />
                  <Select
                    modelValue={dateRange}
                    onUpdateModelValue={($value: any) => {
                      bindings.dateRange.value = $value;
                    }}
                    options={dateSelectOptions}
                    placeholder="All Dates"
                    aria-label="Filter by date"
                    className="min-w-[160px]"
                    onChange={onDateSelectChange}
                  />
                </FilterBar>
                {error ? (
                  <p
                    data-s43925117a=""
                    className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900"
                  >
                    {error}{" "}
                    <button
                      data-s43925117a=""
                      className="ml-2 underline"
                      onClick={($event: any) => {
                        bindings.error.value = "";
                      }}
                    >
                      Dismiss
                    </button>
                  </p>
                ) : null}
                {forbidden ? (
                  <section
                    data-s43925117a=""
                    className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900"
                  >
                    You do not have permission to view media.
                  </section>
                ) : (
                  <div
                    data-s43925117a=""
                    className="media-layout grid min-h-0 flex-1 items-stretch gap-3 overflow-hidden xl:grid-cols-[245px_minmax(0,1fr)_316px]"
                  >
                    <aside
                      data-s43925117a=""
                      className="media-side-panel flex min-h-0 flex-col rounded-[13px] border border-[#e4e1ed]/65 bg-white p-2.5"
                    >
                      <div data-s43925117a="" className="flex items-center justify-between px-1.5 py-1">
                        <h2 data-s43925117a="" className="flex items-center gap-2 text-[16px] font-bold">
                          <Folder className="size-5 text-slate-700" />
                          Folders
                        </h2>
                        <button
                          data-s43925117a=""
                          className="flex size-7 items-center justify-center rounded-md text-slate-700 hover:bg-violet-50"
                          aria-label="Create folder"
                          onClick={createFolder}
                        >
                          <span data-s43925117a="" className="text-xl leading-none">
                            ＋
                          </span>
                        </button>
                      </div>
                      <div data-s43925117a="" className="mt-2 flex-1 space-y-1 overflow-y-auto">
                        {each(folders, (folder, __index) => (
                          <button
                            data-s43925117a=""
                            key={folder.name}
                            className={cx(
                              "flex min-h-[36px] w-full items-center gap-2 rounded-[8px] px-2 text-left text-[13px] font-medium",
                              cx(
                                activeFolder === folder.name
                                  ? "bg-[#f0e7ff] text-violet-700"
                                  : "text-slate-800 hover:bg-slate-50",
                              ),
                            )}
                            onClick={($event: any) => {
                              chooseFolder(folder);
                            }}
                          >
                            {["Website", "Blog", "Pages", "Themes", "Uploads", "Temp"].includes(folder.name) ? (
                              <ChevronRight className="size-3.5 shrink-0 text-slate-500" />
                            ) : folder.name !== "Trash" ? (
                              <Folder className="size-[17px] shrink-0" />
                            ) : (
                              <Trash2 className="size-[17px] shrink-0" />
                            )}
                            <span data-s43925117a="" className="flex-1 truncate">
                              {folder.name}
                            </span>
                            <span
                              data-s43925117a=""
                              className={cx(
                                "rounded-full bg-[#f0eef5] px-2 py-0.5 text-[11px]",
                                cx(activeFolder === folder.name ? "bg-white/70" : ""),
                              )}
                            >
                              {folderCount(folder)}
                            </span>
                          </button>
                        ))}
                      </div>
                      <div data-s43925117a="" className="mt-auto rounded-[11px] border border-[#e5e1ed]/70 p-3">
                        <h3 data-s43925117a="" className="flex items-center gap-2 text-[13px] font-bold">
                          <span data-s43925117a="" className="text-violet-700">
                            ▤
                          </span>
                          Storage Usage
                        </h3>
                        <div
                          data-s43925117a=""
                          className="mt-1 flex items-center justify-between text-[11px] text-slate-600"
                        >
                          <span data-s43925117a="">
                            {formatBytes(storageBytes)}
                            {" of "}
                            {formatBytes(storageQuotaBytes)}
                            {" used"}
                          </span>
                          <strong data-s43925117a="">{storageUsedPercent}%</strong>
                        </div>
                        <div data-s43925117a="" className="mt-2 h-2 overflow-hidden rounded-full bg-[#eae6f5]">
                          <div
                            data-s43925117a=""
                            className="h-full rounded-full bg-gradient-to-r from-violet-700 to-violet-500"
                            style={cssStyle({ width: `${storageUsedPercent}%` })}
                          />
                        </div>
                      </div>
                    </aside>
                    <section
                      data-s43925117a=""
                      className="media-content-panel min-w-0 rounded-[13px] border border-[#e4e1ed]/65 bg-white p-3"
                    >
                      {loading ? (
                        <div data-s43925117a="" className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
                          {each(8, (n, __index) => (
                            <div
                              data-s43925117a=""
                              key={n}
                              className="h-[160px] animate-pulse rounded-lg bg-violet-50"
                            />
                          ))}
                        </div>
                      ) : cards.length === 0 ? (
                        <EmptyState
                          title={emptyTitle}
                          description={emptyDescription}
                          className="h-64 border-0 bg-transparent py-10"
                          icon={
                            <>
                              <ImageIcon className="size-9 text-violet-400" />
                            </>
                          }
                          action={
                            canUploadMedia && !showDeleted ? (
                              <>
                                <Button
                                  className="h-[40px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-white shadow-none"
                                  onClick={($event: any) => {
                                    bindings.uploadOpen.value = true;
                                  }}
                                >
                                  <Upload className="size-4" />
                                  Upload Media
                                </Button>
                              </>
                            ) : null
                          }
                        />
                      ) : view === "grid" ? (
                        <div
                          data-s43925117a=""
                          className="media-grid grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4"
                        >
                          {each(cards, (card, __index) => (
                            <article
                              data-s43925117a=""
                              key={card.item.id}
                              className={cx(
                                "group relative cursor-pointer overflow-hidden rounded-[11px] border bg-white text-left transition-colors",
                                cx(
                                  isSelected(card.item.id) || selectedId === card.item.id
                                    ? "border-[#8b35f2] ring-1 ring-[#8b35f2]/40"
                                    : "border-[#e5e2ed]/65 hover:border-[#c8b1f4]",
                                ),
                              )}
                              onClick={($event: any) => {
                                openCard(card);
                              }}
                            >
                              <div
                                data-s43925117a=""
                                className="media-thumb relative h-[104px] overflow-hidden rounded-t-[10px] bg-slate-100"
                              >
                                <MediaPreview
                                  item={card.item}
                                  className="size-full"
                                  loadImage={!card.item.deleted_at}
                                />
                                {card.item.category === "video" ? (
                                  <span
                                    data-s43925117a=""
                                    className="absolute inset-0 flex items-center justify-center"
                                  >
                                    <span
                                      data-s43925117a=""
                                      className="flex size-10 items-center justify-center rounded-full bg-black/55 text-white"
                                    >
                                      <Play className="ml-0.5 size-5 fill-current" />
                                    </span>
                                  </span>
                                ) : null}
                                {card.item.category === "video" ? (
                                  <span
                                    data-s43925117a=""
                                    className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white"
                                  >
                                    02:41
                                  </span>
                                ) : null}
                                <div
                                  data-s43925117a=""
                                  className="absolute left-2 top-2 z-10"
                                  onClick={($event: any) => {
                                    $event.stopPropagation();
                                  }}
                                >
                                  <Checkbox
                                    size="sm"
                                    className="size-[19px] rounded-[4px] border-slate-500/60 bg-white/90 shadow-none"
                                    checked={isSelected(card.item.id)}
                                    aria-label={`Select ${card.item.original_filename}`}
                                    onUpdateChecked={(value: boolean) => setSelected(card.item.id, value)}
                                  />
                                </div>
                              </div>
                              <div data-s43925117a="" className="flex min-h-[49px] items-center gap-2 px-2.5">
                                <Dynamic
                                  as={cardTypeIcon(card.item)}
                                  className="size-[17px] shrink-0 text-slate-600"
                                />
                                <div data-s43925117a="" className="min-w-0 flex-1">
                                  <p
                                    data-s43925117a=""
                                    className="truncate text-[11px] font-semibold text-slate-900"
                                  >
                                    {card.item.original_filename}
                                  </p>
                                  <p data-s43925117a="" className="truncate text-[10px] text-slate-600">
                                    {fileType(card.item)}
                                    {" · "}
                                    {formatBytes(card.item.size_bytes)}
                                  </p>
                                </div>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <button
                                      data-s43925117a=""
                                      type="button"
                                      className="flex size-6 items-center justify-center rounded text-slate-600 hover:bg-violet-50"
                                      aria-label="Media actions"
                                      onClick={($event: any) => {
                                        $event.stopPropagation();
                                      }}
                                    >
                                      <MoreVertical className="size-4" />
                                    </button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent
                                    align="end"
                                    className="max-h-56 min-w-36 overflow-y-auto rounded-lg border border-[#e5e1ed]/70 bg-white p-1 shadow-lg"
                                  >
                                    <DropdownMenuItem
                                      className="rounded px-2 py-1.5 text-[11px] focus:bg-violet-50"
                                      onSelect={($event: any) => {
                                        copyUrl(card);
                                      }}
                                    >
                                      Copy URL
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      className="rounded px-2 py-1.5 text-[11px] focus:bg-violet-50"
                                      onSelect={($event: any) => {
                                        downloadCard(card);
                                      }}
                                    >
                                      Download
                                    </DropdownMenuItem>
                                    {!showDeleted ? (
                                      <>
                                        <p
                                          data-s43925117a=""
                                          className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400"
                                        >
                                          Move to
                                        </p>
                                        {each(moveFolderNames, (name, __index) => (
                                          <DropdownMenuItem
                                            key={name}
                                            className="rounded px-2 py-1.5 text-[11px] focus:bg-violet-50"
                                            onSelect={($event: any) => {
                                              assignFolder(card, name);
                                            }}
                                          >
                                            {name}
                                          </DropdownMenuItem>
                                        ))}
                                      </>
                                    ) : null}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </article>
                          ))}
                        </div>
                      ) : (
                        <div data-s43925117a="" className="overflow-x-auto">
                          <table data-s43925117a="" className="w-full min-w-[650px] text-left text-xs">
                            <thead data-s43925117a="" className="border-b text-slate-600">
                              <tr data-s43925117a="">
                                <th data-s43925117a="" className="w-10 p-3">
                                  <Checkbox
                                    checked={headerChecked}
                                    aria-label="Select all media"
                                    onUpdateChecked={setAllSelected}
                                  />
                                </th>
                                <th data-s43925117a="" className="p-3">
                                  File
                                </th>
                                <th data-s43925117a="" className="p-3">
                                  Type
                                </th>
                                <th data-s43925117a="" className="p-3">
                                  Size
                                </th>
                                <th data-s43925117a="" className="p-3">
                                  Date added
                                </th>
                              </tr>
                            </thead>
                            <tbody data-s43925117a="">
                              {each(cards, (card, __index) => (
                                <tr
                                  data-s43925117a=""
                                  key={card.item.id}
                                  className={cx(
                                    "cursor-pointer border-b last:border-0 hover:bg-violet-50",
                                    cx(isSelected(card.item.id) ? "bg-violet-50/70" : ""),
                                  )}
                                  onClick={($event: any) => {
                                    openCard(card);
                                  }}
                                >
                                  <td
                                    data-s43925117a=""
                                    className="p-3"
                                    onClick={($event: any) => {
                                      $event.stopPropagation();
                                    }}
                                  >
                                    <Checkbox
                                      checked={isSelected(card.item.id)}
                                      aria-label={`Select ${card.item.original_filename}`}
                                      onUpdateChecked={(value: boolean) => setSelected(card.item.id, value)}
                                    />
                                  </td>
                                  <td data-s43925117a="" className="flex items-center gap-3 p-2.5">
                                    <MediaPreview
                                      item={card.item}
                                      className="size-10 rounded"
                                      loadImage={!card.item.deleted_at}
                                    />
                                    <span data-s43925117a="">{card.item.original_filename}</span>
                                  </td>
                                  <td data-s43925117a="" className="p-3">
                                    {card.item.mime_type}
                                  </td>
                                  <td data-s43925117a="" className="p-3">
                                    {formatBytes(card.item.size_bytes)}
                                  </td>
                                  <td data-s43925117a="" className="p-3">
                                    {card.item.created_at
                                      ? new Date(card.item.created_at).toLocaleDateString()
                                      : "—"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      {!loading && total > 24 ? (
                        <div
                          data-s43925117a=""
                          className="mt-3 flex items-center justify-between text-xs text-slate-600"
                        >
                          <span data-s43925117a="">
                            {"Page "}
                            {pageNumber}
                            {" of "}
                            {totalPages}
                            {" · "}
                            {total}
                            {" items"}
                          </span>
                          <div data-s43925117a="" className="flex gap-1">
                            <button
                              data-s43925117a=""
                              className="rounded p-1.5 hover:bg-violet-50 disabled:opacity-40"
                              disabled={pageNumber <= 1}
                              onClick={($event: any) => {
                                goToPage(pageNumber - 1);
                              }}
                            >
                              <ChevronLeft className="size-4" />
                            </button>
                            <button
                              data-s43925117a=""
                              className="rounded p-1.5 hover:bg-violet-50 disabled:opacity-40"
                              disabled={pageNumber >= totalPages}
                              onClick={($event: any) => {
                                goToPage(pageNumber + 1);
                              }}
                            >
                              <ChevronRight className="size-4" />
                            </button>
                          </div>
                        </div>
                      ) : null}
                      {selectedIds.length ? (
                        <div
                          data-s43925117a=""
                          className="selection-action-bar fixed bottom-0 z-40 flex flex-wrap items-center gap-2 border-t border-[#e4e1ed]/70 bg-white/95 px-3 py-2 backdrop-blur-sm"
                        >
                          <span data-s43925117a="" className="mr-auto text-xs font-semibold">
                            {selectedIds.length}
                            {" item"}
                            {selectedIds.length === 1 ? "" : "s"}
                            {" selected"}
                          </span>
                          <Button variant="outline" size="sm" className="h-8 bg-white" onClick={bulkDownload}>
                            <Download className="size-3.5" />
                            Download
                          </Button>
                          <Button variant="outline" size="sm" className="h-8 bg-white" onClick={bulkCopy}>
                            <Copy className="size-3.5" />
                            Copy
                          </Button>
                          {showDeleted && canRestoreMedia ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 bg-white text-violet-700"
                              disabled={acting}
                              onClick={requestRestoreSelected}
                            >
                              <RotateCcw className="size-3.5" />
                              Restore
                            </Button>
                          ) : null}
                          {!showDeleted && canDeleteMedia ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 border-red-200 bg-white text-red-600"
                              disabled={acting}
                              onClick={requestDeleteSelected}
                            >
                              <Trash2 className="size-3.5" />
                              Delete
                            </Button>
                          ) : null}
                        </div>
                      ) : null}
                    </section>
                    {selectedMediaCard ? (
                      <aside
                        data-s43925117a=""
                        className="media-side-panel min-h-0 space-y-3 rounded-[13px] border border-[#e4e1ed]/65 bg-white p-4"
                      >
                        <div data-s43925117a="" className="flex items-center justify-between">
                          <h2 data-s43925117a="" className="text-[16px] font-bold">
                            Media Details
                          </h2>
                          <button
                            data-s43925117a=""
                            className="rounded-md p-1 text-slate-500 hover:bg-violet-50"
                            aria-label="Close media details"
                            onClick={($event: any) => {
                              bindings.selectedId.value = null;
                            }}
                          >
                            <X className="size-5" />
                          </button>
                        </div>
                        <div
                          data-s43925117a=""
                          className="flex h-[154px] items-center justify-center overflow-hidden rounded-[9px] bg-slate-100"
                        >
                          <MediaPreview
                            item={selectedMediaCard.item}
                            className="size-full"
                            loadImage={!selectedMediaCard.item.deleted_at}
                          />
                        </div>
                        <div data-s43925117a="">
                          <h3 data-s43925117a="" className="truncate text-[14px] font-bold">
                            {selectedMediaCard.item.original_filename}
                          </h3>
                          <p data-s43925117a="" className="text-xs text-slate-600">
                            {fileType(selectedMediaCard.item)}
                            {" · "}
                            {selectedSize}
                          </p>
                        </div>
                        <dl data-s43925117a="" className="space-y-2 text-[12px]">
                          <div data-s43925117a="" className="flex justify-between gap-2">
                            <dt data-s43925117a="" className="text-slate-500">
                              Uploaded
                            </dt>
                            <dd data-s43925117a="" className="font-medium">
                              {selectedMediaCard.item.created_at
                                ? formatDateTime(selectedMediaCard.item.created_at)
                                : "—"}
                            </dd>
                          </div>
                          <div data-s43925117a="" className="flex justify-between gap-2">
                            <dt data-s43925117a="" className="text-slate-500">
                              Uploaded by
                            </dt>
                            <dd data-s43925117a="" className="flex items-center gap-1.5 font-medium">
                              <span
                                data-s43925117a=""
                                className="flex size-5 items-center justify-center rounded-full bg-violet-100 text-[9px] font-bold text-violet-700"
                              >
                                {(selectedMediaCard.item.uploaded_by?.name ?? "A").slice(0, 1)}
                              </span>
                              {selectedMediaCard.item.uploaded_by?.name ?? "—"}
                            </dd>
                          </div>
                          {selectedMediaCard.item.width ? (
                            <div data-s43925117a="" className="flex justify-between gap-2">
                              <dt data-s43925117a="" className="text-slate-500">
                                Dimensions
                              </dt>
                              <dd data-s43925117a="" className="font-medium">
                                {selectedMediaCard.item.width}
                                {" × "}
                                {selectedMediaCard.item.height}
                              </dd>
                            </div>
                          ) : null}
                          <div data-s43925117a="" className="flex justify-between gap-2">
                            <dt data-s43925117a="" className="text-slate-500">
                              Mime Type
                            </dt>
                            <dd data-s43925117a="" className="max-w-[160px] truncate font-medium">
                              {selectedMediaCard.item.mime_type}
                            </dd>
                          </div>
                        </dl>
                        <div data-s43925117a="" className="space-y-1">
                          <label data-s43925117a="" className="text-xs font-bold">
                            URL
                          </label>
                          <div data-s43925117a="" className="flex min-w-0 items-center gap-1">
                            <Input
                              readOnly
                              modelValue={mediaUrl(selectedMediaCard)}
                              className="h-8 min-w-0 flex-1 rounded-md border border-[#e5e1ed]/70 bg-[#fbfaff] px-2 text-[10px] shadow-none focus-visible:ring-0"
                            />
                            <button
                              data-s43925117a=""
                              type="button"
                              className="flex size-8 shrink-0 items-center justify-center rounded-md border border-[#e5e1ed]/70 hover:bg-violet-50"
                              aria-label="Copy URL"
                              onClick={($event: any) => {
                                copyUrl(selectedMediaCard);
                              }}
                            >
                              <Copy className="size-4" />
                            </button>
                          </div>
                        </div>
                        {(canUpdateMedia && !selectedMediaCard.item.deleted_at) ||
                        (canRestoreMedia && selectedMediaCard.item.deleted_at) ? (
                          <Button
                            variant="outline"
                            className="mt-1 h-[42px] w-full rounded-[9px] border-[#a86ce6] bg-gradient-to-b from-white to-[#f5ecff] font-semibold text-[#6b21c7] shadow-none hover:border-[#8b35f2] hover:from-[#fcf9ff] hover:to-[#efe2ff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
                            onClick={($event: any) => {
                              bindings.editingDetails.value = true;
                            }}
                          >
                            <Pencil className="size-4" />
                            Edit Media
                          </Button>
                        ) : null}
                      </aside>
                    ) : null}
                  </div>
                )}
              </main>
            ) : (
              <div data-s43925117a="" className="mx-auto max-w-[1700px] px-5 pb-6 pt-5 md:px-7">
                <div
                  data-s43925117a=""
                  className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900"
                >
                  {" You do not have permission to view media. "}
                </div>
              </div>
            )}
            {editingDetails && selectedMediaCard ? (
              <div
                data-s43925117a=""
                className="fixed inset-0 z-50 flex items-center justify-center bg-[#17122a]/40 p-4 backdrop-blur-[2px]"
                onClick={($event: any) => {
                  if ($event.target !== $event.currentTarget) return;
                  bindings.editingDetails.value = false;
                }}
              >
                <section
                  data-s43925117a=""
                  className="w-full max-w-[860px]"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Edit media"
                >
                  <MediaDetailsPanel
                    item={selectedMediaCard.item}
                    onUpdated={onUpdated}
                    onDeleted={onDeleted}
                    onRestored={onRestored}
                    onClose={($event: any) => {
                      bindings.editingDetails.value = false;
                    }}
                  />
                </section>
              </div>
            ) : null}
            {uploadOpen ? (
              <div
                data-s43925117a=""
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4"
                onClick={($event: any) => {
                  if ($event.target !== $event.currentTarget) return;
                  bindings.uploadOpen.value = false;
                }}
              >
                <section
                  data-s43925117a=""
                  className="w-full max-w-2xl rounded-2xl border border-[#e5e1ed]/70 bg-white p-5 shadow-xl"
                >
                  <div data-s43925117a="" className="mb-4 flex items-center justify-between">
                    <h2 data-s43925117a="" className="text-lg font-bold">
                      Upload Media
                    </h2>
                    <button
                      data-s43925117a=""
                      className="rounded-md p-1 hover:bg-violet-50"
                      aria-label="Close upload dialog"
                      onClick={($event: any) => {
                        bindings.uploadOpen.value = false;
                      }}
                    >
                      <X className="size-5" />
                    </button>
                  </div>
                  <p data-s43925117a="" className="mb-4 text-sm text-slate-500">
                    {"Upload images, videos, audio, and documents. Maximum "}
                    {formatBytes(maxBytes)}
                    {" per file."}
                  </p>
                  {canUploadMedia ? <MediaUploader onUploaded={onUploaded} /> : null}
                </section>
              </div>
            ) : null}
            <ConfirmDialog
              open={confirmOpen}
              onUpdateOpen={($value: any) => {
                bindings.confirmOpen.value = $value;
              }}
              title={confirmTitle}
              description={confirmDescription}
              confirmLabel={confirmLabel}
              variant={confirmKind === "delete" ? "destructive" : "default"}
              loading={acting}
              onConfirm={runConfirmedAction}
            />
          </div>
        </AppLayout>
      </>
    );
  };
});
export default MediaManagement;
