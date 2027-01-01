import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import { ConfirmDialog } from "@/components/controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/controls";
import { EmptyState } from "@/components/controls";
import { Select, type SelectOption } from "@/components/controls";
import { ContentListSkeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import { deleteContent, listContents, publishContent, restoreContent } from "@/lib/content-api";
import { mediaFileUrl } from "@/lib/media-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type {
  ContentItem,
  ContentListParams,
  ContentStatus,
  ContentStatusCounts,
  PaginationMeta,
} from "@/types/content";
import { Head, Link } from "@inertiajs/react";
import { pageData } from "@/model";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  ExternalLink,
  FileText,
  Filter,
  Grid2X2,
  Home,
  Image as ImageIcon,
  List,
  Mail,
  Search,
  Table2,
} from "lucide-react";
import { derived, mount, field, type Component } from "@/model";
import "./PagesManagement.css";

const PagesManagement = screen(function PagesManagementController(ctx) {
  type PageTab = "all" | "published" | "draft" | "scheduled" | "trash";
  type SortField = "title" | "updated_at";
  type ConfirmAction = {
    kind: "publish" | "trash" | "restore" | "bulk-publish" | "bulk-trash" | "bulk-restore";
    title: string;
    description: string;
    variant: "default" | "destructive";
    confirmLabel: string;
    rows: ContentItem[];
  };
  type PageRow = ContentItem & {
    template: string;
    image: string;
    icon: Component;
    tone: string;
  };
  const pageProps = pageData();
  const siteUrl = derived(() => (pageProps.props as { cms?: { site_url?: string } }).cms?.site_url ?? "/");
  const {
    canViewBuilder,
    canViewContent,
    canCreateContent,
    canUpdateContent,
    canDeleteContent,
    canPublishContent,
    canRestoreContent,
  } = useCmsPermissions();
  const items = field<ContentItem[]>([]);
  const meta = field<PaginationMeta>({ page: 1, per_page: 10, total: 0, total_pages: 1 });
  const statusCounts = field<ContentStatusCounts>({});
  const templateOptions = field<string[]>([]);
  const q = field("");
  const status = field<PageTab>("all");
  const template = field("");
  const sort = field<string>("-updated_at");
  const perPage = field(10);
  const pageNumber = field(1);
  const view = field<"list" | "grid">("list");
  const selected = field<string[]>([]);
  const bulkAction = field("");
  const loading = field(true);
  const error = field("");
  const filterOpen = field(false);
  const acting = field(false);
  const confirmOpen = field(false);
  const confirmAction = field<ConfirmAction | null>(null);
  const brokenThumbnails = field<Record<string, boolean>>({});
  function featuredThumbnail(item: ContentItem): string {
    const media = (item.media ?? []).filter((entry) => !entry.mime_type || entry.mime_type.startsWith("image/"));
    const featured = media.find((entry) => entry.role === "featured") ?? media[0];
    return featured?.id ? mediaFileUrl(featured.id) : "";
  }
  function markThumbnailBroken(id: string) {
    brokenThumbnails.value = { ...brokenThumbnails.value, [id]: true };
  }
  function visibleThumbnail(row: PageRow): string {
    return row.image && !brokenThumbnails.value[row.id] ? row.image : "";
  }
  function templateFor(item: ContentItem): string {
    if (typeof item.fields?.template === "string" && item.fields.template.trim()) {
      return item.fields.template;
    }
    return item.builder_document_id ? "Custom" : "Default";
  }
  function iconForTemplate(name: string): Component {
    if (name === "Homepage") return Home;
    if (name === "Contact") return Mail;
    if (name === "Services") return Table2;
    if (name === "Blog Archive") return ImageIcon;
    return FileText;
  }
  const rows = derived<PageRow[]>(() =>
    items.value
      .map((item) => {
        const name = templateFor(item);
        return {
          ...item,
          template: name,
          image: featuredThumbnail(item),
          icon: iconForTemplate(name),
          tone: "default",
        };
      })
      .filter((row) => !template.value || row.template === template.value),
  );
  const shownCount = derived(() => meta.value.total);
  const from = derived(() => (shownCount.value === 0 ? 0 : (pageNumber.value - 1) * perPage.value + 1));
  const to = derived(() => Math.min(pageNumber.value * perPage.value, shownCount.value));
  const totalPages = derived(() =>
    Math.max(1, meta.value.total_pages || Math.ceil(shownCount.value / perPage.value) || 1),
  );
  const pageWindow = derived(() => {
    const total = totalPages.value;
    const size = 5;
    if (total <= size) {
      return Array.from({ length: total }, (_, index) => index + 1);
    }
    const half = Math.floor(size / 2);
    let start = Math.max(1, pageNumber.value - half);
    let end = start + size - 1;
    if (end > total) {
      end = total;
      start = Math.max(1, end - size + 1);
    }
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  });
  const showPageEllipsis = derived(
    () => totalPages.value > 5 && (pageWindow.value.at(-1) ?? 0) < totalPages.value,
  );
  const templateSelectOptions = derived<SelectOption[]>(() => [
    { value: "", label: "All Templates" },
    ...templateOptions.value.map((value) => ({ value, label: value })),
  ]);
  const statusFilterOptions = derived<SelectOption[]>(() => [
    { value: "all", label: "All Statuses" },
    { value: "published", label: "Published" },
    { value: "draft", label: "Draft" },
    { value: "scheduled", label: "Scheduled" },
  ]);
  const bulkSelectOptions = derived<SelectOption[]>(() => {
    if (status.value === "trash") {
      return [
        { value: "", label: "Bulk Actions" },
        { value: "restore", label: "Restore" },
      ];
    }
    return [
      { value: "", label: "Bulk Actions" },
      { value: "publish", label: "Publish" },
      { value: "trash", label: "Move to Trash" },
    ];
  });
  const perPageSelectOptions = derived<SelectOption[]>(() => [
    { value: 10, label: "10 per page" },
    { value: 20, label: "20 per page" },
    { value: 50, label: "50 per page" },
  ]);
  const headerChecked = derived(() => {
    if (rows.value.length === 0 || selected.value.length === 0) return false;
    if (selected.value.length === rows.value.length) return true;
    return "indeterminate" as const;
  });
  const emptyTitle = derived(() => {
    if (status.value === "trash") return "Trash is empty";
    if (q.value || template.value) return "No matching pages";
    return "No pages yet";
  });
  const emptyDescription = derived(() => {
    if (status.value === "trash") return "Deleted pages will appear here until they are restored.";
    if (q.value || template.value) return "Try adjusting your search or filters to find what you are looking for.";
    return "Create and manage the pages of your website, such as your homepage, about page, and contact page.";
  });
  function listParams(): ContentListParams {
    const editorial =
      status.value === "all" || status.value === "trash" ? undefined : (status.value as ContentStatus);
    return {
      content_type: "page",
      status: editorial,
      deleted: status.value === "trash" ? 1 : undefined,
      q: q.value.trim() || undefined,
      sort: sort.value || undefined,
      page: pageNumber.value,
      per_page: perPage.value,
      include_counts: 1,
    };
  }
  function mergeTemplateOptions(source: ContentItem[]) {
    const seen = new Set(templateOptions.value);
    source.forEach((item) => {
      const name = templateFor(item);
      if (name && !seen.has(name)) {
        seen.add(name);
        templateOptions.value = [...templateOptions.value, name].sort((a, b) => a.localeCompare(b));
      }
    });
  }
  async function loadPages() {
    loading.value = true;
    error.value = "";
    try {
      const result = await listContents(listParams());
      items.value = result.items;
      meta.value = result.meta;
      statusCounts.value =
        (result.meta as PaginationMeta & { status_counts?: ContentStatusCounts }).status_counts ?? {};
      mergeTemplateOptions(result.items);
    } catch (err) {
      items.value = [];
      if (err instanceof ApiClientError && err.status === 403) {
        error.value = "You do not have permission to view pages.";
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load pages.";
      }
    } finally {
      loading.value = false;
    }
  }
  function selectTab(value: PageTab) {
    status.value = value;
    pageNumber.value = 1;
    selected.value = [];
    bulkAction.value = "";
    void loadPages();
  }
  function applyFilters() {
    pageNumber.value = 1;
    selected.value = [];
    void loadPages();
  }
  function onStatusFilterChange(value: string) {
    if (value === "trash") {
      selectTab("trash");
      return;
    }
    status.value = (value as PageTab) || "all";
    applyFilters();
  }
  function onTemplateFilterChange() {
    pageNumber.value = 1;
    selected.value = [];
  }
  function countFor(key: PageTab) {
    if (key === "all") {
      return (
        statusCounts.value.all ??
        Object.entries(statusCounts.value)
          .filter(([name]) => !["all", "trash"].includes(name))
          .reduce((sum, [, value]) => sum + Number(value || 0), 0)
      );
    }
    return statusCounts.value[key] ?? 0;
  }
  function toggleSort(field: SortField) {
    sort.value = sort.value === field ? `-${field}` : sort.value === `-${field}` ? field : `-${field}`;
    pageNumber.value = 1;
    void loadPages();
  }
  function isSelected(id: string) {
    return selected.value.includes(id);
  }
  function setSelected(id: string, checked: boolean | "indeterminate") {
    const next = checked === true;
    selected.value = next
      ? selected.value.includes(id)
        ? selected.value
        : [...selected.value, id]
      : selected.value.filter((value) => value !== id);
  }
  function setAllSelected(checked: boolean | "indeterminate") {
    selected.value = checked === true ? rows.value.map((row) => row.id) : [];
  }
  function rowAuthor(row: PageRow) {
    return row.author?.name ?? "—";
  }
  function rowDate(row: PageRow) {
    if (!row.updated_at) return "—";
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(row.updated_at));
  }
  function rowHref(row: PageRow) {
    return adminUrl(`/content/${row.id}/edit`);
  }
  function previewHref(row: PageRow) {
    const base = siteUrl.value.replace(/\/$/, "") || "";
    const slug = row.slug.replace(/^\//, "");
    if (!slug || slug === "/") {
      return base || "/";
    }
    return `${base}/pages/${slug}`;
  }
  function rowStatusLabel(value: string) {
    return value === "published"
      ? "Published"
      : value === "scheduled"
        ? "Scheduled"
        : value === "pending_review"
          ? "Draft"
          : "Draft";
  }
  function openConfirm(action: ConfirmAction) {
    confirmAction.value = action;
    confirmOpen.value = true;
  }
  function requestPublish(row: PageRow) {
    if (!canPublishContent.value) return;
    openConfirm({
      kind: "publish",
      title: "Publish page?",
      description: `Publish “${row.title}” now?`,
      variant: "default",
      confirmLabel: "Publish",
      rows: [row],
    });
  }
  function requestDelete(row: PageRow) {
    if (!canDeleteContent.value) return;
    openConfirm({
      kind: "trash",
      title: "Move to trash?",
      description: `Move “${row.title}” to trash?`,
      variant: "destructive",
      confirmLabel: "Move to trash",
      rows: [row],
    });
  }
  function requestRestore(row: PageRow) {
    if (!canRestoreContent.value) return;
    openConfirm({
      kind: "restore",
      title: "Restore page?",
      description: `Restore “${row.title}” from trash?`,
      variant: "default",
      confirmLabel: "Restore",
      rows: [row],
    });
  }
  function requestBulk() {
    if (!bulkAction.value || !selected.value.length) return;
    const chosen = rows.value.filter((row) => selected.value.includes(row.id));
    if (!chosen.length) return;

    if (bulkAction.value === "publish") {
      if (!canPublishContent.value) return;
      openConfirm({
        kind: "bulk-publish",
        title: "Publish selected pages?",
        description: `Publish ${chosen.length} selected page${chosen.length === 1 ? "" : "s"}?`,
        variant: "default",
        confirmLabel: "Publish",
        rows: chosen,
      });
      return;
    }

    if (bulkAction.value === "trash") {
      if (!canDeleteContent.value) return;
      openConfirm({
        kind: "bulk-trash",
        title: "Move selected pages to trash?",
        description: `Move ${chosen.length} selected page${chosen.length === 1 ? "" : "s"} to trash?`,
        variant: "destructive",
        confirmLabel: "Move to trash",
        rows: chosen,
      });
      return;
    }

    if (bulkAction.value === "restore") {
      if (!canRestoreContent.value) return;
      openConfirm({
        kind: "bulk-restore",
        title: "Restore selected pages?",
        description: `Restore ${chosen.length} selected page${chosen.length === 1 ? "" : "s"} from trash?`,
        variant: "default",
        confirmLabel: "Restore",
        rows: chosen,
      });
    }
  }
  async function runConfirmedAction() {
    const action = confirmAction.value;
    if (!action) return;

    acting.value = true;
    error.value = "";
    try {
      for (const row of action.rows) {
        if (action.kind === "publish" || action.kind === "bulk-publish") {
          await publishContent(row.id);
        } else if (action.kind === "trash" || action.kind === "bulk-trash") {
          await deleteContent(row.id);
        } else if (action.kind === "restore" || action.kind === "bulk-restore") {
          await restoreContent(row.id);
        }
      }
      selected.value = [];
      bulkAction.value = "";
      confirmOpen.value = false;
      confirmAction.value = null;
      const count = action.rows.length;
      const label = count === 1 ? `“${action.rows[0].title}”` : `${count} pages`;
      if (action.kind === "publish" || action.kind === "bulk-publish") {
        toast.success(`${label} published successfully.`);
      } else if (action.kind === "trash" || action.kind === "bulk-trash") {
        toast.success(`${label} moved to trash.`);
      } else if (action.kind === "restore" || action.kind === "bulk-restore") {
        toast.success(`${label} restored.`);
      }
      await loadPages();
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Action failed.";
      notifyApiError(err, { fallback: "Action failed.", dedupeKey: "page-action" });
      confirmOpen.value = false;
    } finally {
      acting.value = false;
    }
  }
  function pageTo(value: number) {
    pageNumber.value = value;
    selected.value = [];
    void loadPages();
  }
  function onPerPageChange(value: string) {
    perPage.value = Number(value) || 10;
    pageTo(1);
  }
  mount(loadPages);
  const bindings = {
    pageProps,
    siteUrl,
    canViewBuilder,
    canViewContent,
    canCreateContent,
    canUpdateContent,
    canDeleteContent,
    canPublishContent,
    canRestoreContent,
    items,
    meta,
    statusCounts,
    templateOptions,
    q,
    status,
    template,
    sort,
    perPage,
    pageNumber,
    view,
    selected,
    bulkAction,
    loading,
    error,
    filterOpen,
    acting,
    confirmOpen,
    confirmAction,
    brokenThumbnails,
    rows,
    shownCount,
    from,
    to,
    totalPages,
    pageWindow,
    showPageEllipsis,
    templateSelectOptions,
    statusFilterOptions,
    bulkSelectOptions,
    perPageSelectOptions,
    headerChecked,
    emptyTitle,
    emptyDescription,
  };
  return ($slots) => {
    const {
      pageProps,
      siteUrl,
      canViewBuilder,
      canViewContent,
      canCreateContent,
      canUpdateContent,
      canDeleteContent,
      canPublishContent,
      canRestoreContent,
      items,
      meta,
      statusCounts,
      templateOptions,
      q,
      status,
      template,
      sort,
      perPage,
      pageNumber,
      view,
      selected,
      bulkAction,
      loading,
      error,
      filterOpen,
      acting,
      confirmOpen,
      confirmAction,
      brokenThumbnails,
      rows,
      shownCount,
      from,
      to,
      totalPages,
      pageWindow,
      showPageEllipsis,
      templateSelectOptions,
      statusFilterOptions,
      bulkSelectOptions,
      perPageSelectOptions,
      headerChecked,
      emptyTitle,
      emptyDescription,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Pages" />
        <AppLayout>
          <div data-s2958d86b4="" className="pages-page min-h-full text-[#171626]">
            {canViewContent ? (
              <main data-s2958d86b4="" className="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-6 md:px-7">
                <section data-s2958d86b4="" className="flex flex-wrap items-center justify-between gap-4">
                  <div data-s2958d86b4="" className="flex items-center gap-4">
                    <span
                      data-s2958d86b4=""
                      className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700"
                    >
                      <FileText className="size-[22px]" />
                    </span>
                    <div data-s2958d86b4="">
                      <h1 data-s2958d86b4="" className="text-[22px] font-bold leading-tight tracking-[-0.03em]">
                        Pages
                      </h1>
                      <p data-s2958d86b4="" className="mt-1 text-[15px] text-[#55536a]">
                        Create and manage the pages of your website, such as your homepage, about page, and contact
                        page.
                      </p>
                    </div>
                  </div>
                  <div data-s2958d86b4="" className="flex flex-wrap items-center gap-3">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="outline"
                          className="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white px-5"
                          disabled
                          title="Import and export will be available in a future release"
                          aria-disabled="true"
                        >
                          {" Import / Export "}
                          <ChevronDown className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="min-w-[180px] rounded-[12px] border border-[#e5e1ed] bg-white p-1.5 shadow-[0_12px_32px_rgba(23,22,38,0.12)]"
                      >
                        <DropdownMenuItem
                          disabled
                          className="cursor-not-allowed gap-2 rounded-[8px] px-3 py-2 text-sm text-slate-700 opacity-50"
                        >
                          <ArrowUpFromLine className="size-4" />
                          {" Import "}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled
                          className="cursor-not-allowed gap-2 rounded-[8px] px-3 py-2 text-sm text-slate-700 opacity-50"
                        >
                          <ArrowDownToLine className="size-4" />
                          {" Export "}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    {canCreateContent ? (
                      <Button
                        asChild
                        className="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                      >
                        <Link href={adminUrl("/content/create?type=page")}>
                          <span data-s2958d86b4="" className="text-lg leading-none">
                            ＋
                          </span>
                          Create Page
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                </section>
                <nav
                  data-s2958d86b4=""
                  className="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-[12px] border border-[#e3dfec]/75 bg-white p-0.5"
                >
                  {each(
                    [
                      { key: "all", label: "All Pages" },
                      { key: "published", label: "Published" },
                      { key: "draft", label: "Drafts" },
                      { key: "scheduled", label: "Scheduled" },
                      { key: "trash", label: "Trash" },
                    ],
                    (entry, __index) => (
                      <button
                        data-s2958d86b4=""
                        key={entry.key}
                        className={cx(
                          "flex h-[38px] shrink-0 items-center gap-2 rounded-[9px] px-4 text-sm font-medium",
                          cx(
                            status === entry.key
                              ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                              : "text-slate-800 hover:bg-violet-50",
                          ),
                        )}
                        onClick={($event: any) => {
                          selectTab(entry.key as PageTab);
                        }}
                      >
                        {entry.label}{" "}
                        <span
                          data-s2958d86b4=""
                          className={cx(
                            "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                            cx(status === entry.key ? "bg-white/15 text-white" : "bg-[#f0eef5] text-slate-700"),
                          )}
                        >
                          {countFor(entry.key as PageTab)}
                        </span>
                      </button>
                    ),
                  )}
                </nav>
                <section data-s2958d86b4="" className="flex flex-wrap items-center gap-3">
                  <label
                    data-s2958d86b4=""
                    className="flex h-[42px] min-w-[230px] max-w-[342px] flex-1 items-center gap-2.5 rounded-[10px] border border-[#d9d5e7]/75 bg-white px-3.5 text-slate-500"
                  >
                    <Search className="size-[18px]" />
                    <input
                      data-s2958d86b4=""
                      value={q ?? ""}
                      onChange={($event: any) => {
                        bindings.q.value = $event.target.value;
                      }}
                      placeholder="Search pages..."
                      aria-label="Search pages"
                      className="w-full border-0 bg-transparent p-0 text-sm text-slate-800 outline-none placeholder:text-slate-500 focus:ring-0"
                      onKeyDown={($event: any) => {
                        if ($event.key !== "Enter") return;
                        $event.preventDefault();
                        (applyFilters as Function)($event);
                      }}
                    />
                  </label>
                  <Select
                    modelValue={template}
                    onUpdateModelValue={($value: any) => {
                      bindings.template.value = $value;
                    }}
                    options={templateSelectOptions}
                    placeholder="All Templates"
                    aria-label="Filter by template"
                    className="min-w-[190px]"
                    onChange={onTemplateFilterChange}
                  />
                  <Select
                    modelValue={status === "trash" ? "all" : status}
                    options={statusFilterOptions}
                    placeholder="All Statuses"
                    aria-label="Filter by status"
                    className="min-w-[190px]"
                    onChange={onStatusFilterChange}
                  />
                  <div data-s2958d86b4="" className="ml-auto flex items-center gap-2">
                    <div
                      data-s2958d86b4=""
                      className="flex h-[42px] items-center gap-1 rounded-[10px] border border-[#d9d5e7]/75 bg-white p-0.5"
                    >
                      <button
                        data-s2958d86b4=""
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
                      <button
                        data-s2958d86b4=""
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
                        <Grid2X2 className="size-[17px]" />
                      </button>
                    </div>
                    <Button
                      variant="outline"
                      className="h-[42px] rounded-[10px] border-[#d9d5e7]/75 bg-white px-4"
                      onClick={($event: any) => {
                        bindings.filterOpen.value = !filterOpen;
                      }}
                    >
                      <Filter className="size-4" />
                      Filters
                    </Button>
                  </div>
                  {filterOpen ? (
                    <div
                      data-s2958d86b4=""
                      className="basis-full rounded-xl border border-[#e5e1ed]/70 bg-white p-3 text-xs text-slate-600"
                    >
                      {
                        " Choose a template or status to narrow the pages list. Search applies when you press Enter. "
                      }
                    </div>
                  ) : null}
                </section>
                {error ? (
                  <p
                    data-s2958d86b4=""
                    className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900"
                  >
                    {error}{" "}
                    <button
                      data-s2958d86b4=""
                      className="ml-2 underline"
                      onClick={($event: any) => {
                        bindings.error.value = "";
                      }}
                    >
                      Dismiss
                    </button>
                  </p>
                ) : null}
                {loading ? (
                  <ContentListSkeleton variant="pages" view={view} rows={perPage > 10 ? 8 : 6} />
                ) : rows.length === 0 ? (
                  <EmptyState
                    title={emptyTitle}
                    description={emptyDescription}
                    icon={
                      <>
                        <span
                          data-s2958d86b4=""
                          className="flex size-14 items-center justify-center rounded-[15px] bg-[#f0e7ff] text-violet-700"
                        >
                          <FileText className="size-7" />
                        </span>
                      </>
                    }
                    action={
                      canCreateContent && status !== "trash" ? (
                        <>
                          <Button
                            asChild
                            className="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                          >
                            <Link href={adminUrl("/content/create?type=page")}>
                              <span data-s2958d86b4="" className="text-lg leading-none">
                                ＋
                              </span>
                              {" Create Page "}
                            </Link>
                          </Button>
                        </>
                      ) : null
                    }
                  />
                ) : view === "list" ? (
                  <section data-s2958d86b4="" className="rounded-[13px] border border-[#e2dfeb]/70 bg-white">
                    <div data-s2958d86b4="" className="overflow-x-auto rounded-[13px]">
                      <table
                        data-s2958d86b4=""
                        className="w-full min-w-[1050px] table-fixed text-left text-[13px]"
                      >
                        <colgroup data-s2958d86b4="">
                          <col data-s2958d86b4="" className="w-12" />
                          <col data-s2958d86b4="" className="w-[38%]" />
                          <col data-s2958d86b4="" className="w-[15%]" />
                          <col data-s2958d86b4="" className="w-[13%]" />
                          <col data-s2958d86b4="" className="w-[22%]" />
                          <col data-s2958d86b4="" className="w-[12%]" />
                        </colgroup>
                        <thead
                          data-s2958d86b4=""
                          className="h-[44px] border-b border-[#e8e5ef]/70 bg-[#fcfbfe] text-slate-800"
                        >
                          <tr data-s2958d86b4="">
                            <th data-s2958d86b4="" className="px-4">
                              <Checkbox
                                checked={headerChecked}
                                aria-label="Select all pages"
                                onUpdateChecked={setAllSelected}
                              />
                            </th>
                            <th data-s2958d86b4="" className="px-3 font-semibold">
                              <button
                                data-s2958d86b4=""
                                type="button"
                                className="inline-flex items-center"
                                onClick={($event: any) => {
                                  toggleSort("title");
                                }}
                              >
                                {"Title "}
                                <ChevronsUpDown className="ml-1 inline size-3.5" />
                              </button>
                            </th>
                            <th data-s2958d86b4="" className="px-3 font-semibold">
                              Template
                            </th>
                            <th data-s2958d86b4="" className="px-3 font-semibold">
                              Status
                            </th>
                            <th data-s2958d86b4="" className="px-3 font-semibold">
                              <button
                                data-s2958d86b4=""
                                type="button"
                                className="inline-flex items-center"
                                onClick={($event: any) => {
                                  toggleSort("updated_at");
                                }}
                              >
                                {"Last Modified "}
                                <ChevronsUpDown className="ml-1 inline size-3.5" />
                              </button>
                            </th>
                            <th data-s2958d86b4="" className="px-3 text-center font-semibold">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody data-s2958d86b4="">
                          {each(rows, (row, __index) => (
                            <tr
                              data-s2958d86b4=""
                              key={row.id}
                              className="h-[62px] border-b border-[#ebe9f1]/75 last:border-0 hover:bg-[#fcfbfe]"
                            >
                              <td data-s2958d86b4="" className="px-4">
                                <Checkbox
                                  checked={isSelected(row.id)}
                                  aria-label={`Select ${row.title}`}
                                  onUpdateChecked={(value: boolean) => setSelected(row.id, value)}
                                />
                              </td>
                              <td data-s2958d86b4="" className="px-3">
                                <div data-s2958d86b4="" className="flex min-w-0 items-center gap-3">
                                  <div
                                    data-s2958d86b4=""
                                    className={cx(
                                      "page-thumb flex h-[48px] w-[88px] shrink-0 items-center justify-center overflow-hidden rounded-[8px]",
                                      cx(`thumb-${row.tone}`),
                                    )}
                                  >
                                    {visibleThumbnail(row) ? (
                                      <img
                                        data-s2958d86b4=""
                                        src={visibleThumbnail(row)}
                                        alt=""
                                        className="size-full object-cover"
                                        onError={($event: any) => {
                                          markThumbnailBroken(row.id);
                                        }}
                                      />
                                    ) : (
                                      <Dynamic as={row.icon} className="size-8 text-violet-700" />
                                    )}
                                  </div>
                                  <div data-s2958d86b4="" className="min-w-0">
                                    {status !== "trash" && canUpdateContent ? (
                                      <Link
                                        href={rowHref(row)}
                                        className="block truncate text-[15px] font-bold text-[#171626] hover:text-violet-700"
                                      >
                                        {row.title}
                                      </Link>
                                    ) : (
                                      <span
                                        data-s2958d86b4=""
                                        className="block truncate text-[15px] font-bold text-[#171626]"
                                      >
                                        {row.title}
                                      </span>
                                    )}
                                    <a
                                      data-s2958d86b4=""
                                      href={previewHref(row)}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="mt-0.5 inline-flex items-center gap-1 text-[13px] text-[#443c70] hover:text-violet-700"
                                    >
                                      <ExternalLink className="size-3.5" />
                                      {row.slug.startsWith("/") ? row.slug : `/${row.slug}`}
                                    </a>
                                  </div>
                                </div>
                              </td>
                              <td data-s2958d86b4="" className="px-3">
                                <span
                                  data-s2958d86b4=""
                                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-[8px] bg-[#f2effa] px-2.5 py-1.5 text-[12px] font-medium text-[#302752]"
                                >
                                  <Dynamic as={row.icon} className="size-4" />
                                  {row.template}
                                </span>
                              </td>
                              <td data-s2958d86b4="" className="px-3">
                                <span
                                  data-s2958d86b4=""
                                  className={cx(
                                    "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-semibold",
                                    cx(
                                      row.status === "published"
                                        ? "bg-[#e2f7e9] text-[#12652d]"
                                        : row.status === "scheduled"
                                          ? "bg-[#fff4cc] text-[#865400]"
                                          : "bg-[#efedf5] text-[#555267]",
                                    ),
                                  )}
                                >
                                  <span
                                    data-s2958d86b4=""
                                    className={cx(
                                      "size-2 rounded-full",
                                      cx(
                                        row.status === "published"
                                          ? "bg-[#20a64a]"
                                          : row.status === "scheduled"
                                            ? "bg-[#e7a20c]"
                                            : "bg-[#89879c]",
                                      ),
                                    )}
                                  />
                                  {rowStatusLabel(row.status)}
                                </span>
                              </td>
                              <td data-s2958d86b4="" className="px-3">
                                <div data-s2958d86b4="" className="flex items-center gap-2.5">
                                  <span
                                    data-s2958d86b4=""
                                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-violet-100 text-[11px] font-bold text-violet-800"
                                  >
                                    {rowAuthor(row).slice(0, 1)}
                                  </span>
                                  <span data-s2958d86b4="" className="min-w-0">
                                    <span data-s2958d86b4="" className="block truncate text-[12px] font-medium">
                                      {rowDate(row)}
                                    </span>
                                    <span data-s2958d86b4="" className="block truncate text-[12px] text-slate-700">
                                      {rowAuthor(row)}
                                    </span>
                                  </span>
                                </div>
                              </td>
                              <td data-s2958d86b4="" className="px-2">
                                <div data-s2958d86b4="" className="flex items-center justify-center gap-1">
                                  {status !== "trash" ? (
                                    <Link
                                      href={rowHref(row)}
                                      className="flex size-8 items-center justify-center rounded-md text-slate-800 hover:bg-violet-50"
                                      aria-label="Edit page"
                                    >
                                      <FileText className="size-[17px]" />
                                    </Link>
                                  ) : null}
                                  <a
                                    data-s2958d86b4=""
                                    href={previewHref(row)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex size-8 items-center justify-center rounded-md text-slate-800 hover:bg-violet-50"
                                    aria-label="Preview page"
                                  >
                                    <ExternalLink className="size-[17px]" />
                                  </a>
                                  <DropdownMenu modal={false}>
                                    <DropdownMenuTrigger asChild>
                                      <button
                                        data-s2958d86b4=""
                                        type="button"
                                        className="flex size-8 items-center justify-center rounded-md hover:bg-violet-50"
                                        aria-label="Page actions"
                                      >
                                        <span data-s2958d86b4="" className="text-lg leading-none">
                                          ⋮
                                        </span>
                                      </button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent
                                      align="end"
                                      sideOffset={8}
                                      collisionPadding={16}
                                      className="z-50 min-w-40 rounded-[12px] border border-[#e5e1ed] bg-white p-1.5 shadow-[0_12px_32px_rgba(23,22,38,0.12)]"
                                    >
                                      {status !== "trash" ? (
                                        <DropdownMenuItem asChild>
                                          <Link href={rowHref(row)}>Edit with Content Editor</Link>
                                        </DropdownMenuItem>
                                      ) : null}
                                      {status !== "trash" &&
                                      canViewBuilder &&
                                      row.builder_document_id &&
                                      row.editor_compatibility?.visual.available ? (
                                        <DropdownMenuItem asChild>
                                          <Link href={adminUrl("/builder/" + row.builder_document_id + "/edit")}>
                                            Edit with Page Builder
                                          </Link>
                                        </DropdownMenuItem>
                                      ) : null}
                                      {row.slug === "/" || row.slug === "home" || row.slug === "homepage" ? (
                                        <DropdownMenuItem
                                          disabled
                                          className="cursor-not-allowed rounded-[8px] px-3 py-2 text-xs opacity-50"
                                        >
                                          {" Homepage settings "}
                                        </DropdownMenuItem>
                                      ) : null}
                                      {status !== "trash" && row.status !== "published" && canPublishContent ? (
                                        <DropdownMenuItem
                                          className="cursor-pointer rounded-[8px] px-3 py-2 text-xs focus:bg-violet-50"
                                          onSelect={($event: any) => {
                                            requestPublish(row);
                                          }}
                                        >
                                          {" Publish "}
                                        </DropdownMenuItem>
                                      ) : null}
                                      {status === "trash" && canRestoreContent ? (
                                        <DropdownMenuItem
                                          className="cursor-pointer rounded-[8px] px-3 py-2 text-xs focus:bg-violet-50"
                                          onSelect={($event: any) => {
                                            requestRestore(row);
                                          }}
                                        >
                                          {" Restore "}
                                        </DropdownMenuItem>
                                      ) : null}
                                      {status !== "trash" && canDeleteContent ? (
                                        <DropdownMenuItem
                                          className="cursor-pointer rounded-[8px] px-3 py-2 text-xs text-red-600 focus:bg-red-50 focus:text-red-600"
                                          onSelect={($event: any) => {
                                            requestDelete(row);
                                          }}
                                        >
                                          {" Move to trash "}
                                        </DropdownMenuItem>
                                      ) : null}
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                ) : (
                  <section data-s2958d86b4="" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {each(rows, (row, __index) => (
                      <article
                        data-s2958d86b4=""
                        key={row.id}
                        className="overflow-hidden rounded-[13px] border border-[#e2dfeb]/70 bg-white"
                      >
                        <div
                          data-s2958d86b4=""
                          className={cx(
                            "page-thumb flex h-36 items-center justify-center overflow-hidden",
                            cx(`thumb-${row.tone}`),
                          )}
                        >
                          {visibleThumbnail(row) ? (
                            <img
                              data-s2958d86b4=""
                              src={visibleThumbnail(row)}
                              alt=""
                              className="size-full object-cover"
                              onError={($event: any) => {
                                markThumbnailBroken(row.id);
                              }}
                            />
                          ) : (
                            <Dynamic as={row.icon} className="size-10 text-violet-700" />
                          )}
                        </div>
                        <div data-s2958d86b4="" className="p-4">
                          <div data-s2958d86b4="" className="flex items-start justify-between gap-3">
                            <div data-s2958d86b4="" className="min-w-0">
                              {status !== "trash" && canUpdateContent ? (
                                <Link href={rowHref(row)} className="font-semibold hover:text-violet-700">
                                  {row.title}
                                </Link>
                              ) : (
                                <h2 data-s2958d86b4="" className="font-semibold">
                                  {row.title}
                                </h2>
                              )}
                              <p data-s2958d86b4="" className="mt-1 text-xs text-slate-500">
                                {row.slug.startsWith("/") ? row.slug : `/${row.slug}`}
                              </p>
                            </div>
                            <Checkbox
                              size="sm"
                              checked={isSelected(row.id)}
                              aria-label={`Select ${row.title}`}
                              onUpdateChecked={(value: boolean) => setSelected(row.id, value)}
                            />
                          </div>
                          <div data-s2958d86b4="" className="mt-3 flex justify-between">
                            <span
                              data-s2958d86b4=""
                              className="rounded bg-violet-50 px-2 py-1 text-xs text-violet-700"
                            >
                              {row.template}
                            </span>
                            <span data-s2958d86b4="" className="text-xs text-slate-500">
                              {rowStatusLabel(row.status)}
                            </span>
                          </div>
                        </div>
                      </article>
                    ))}
                  </section>
                )}
                <footer data-s2958d86b4="" className="flex flex-wrap items-center gap-3 pt-1">
                  <div data-s2958d86b4="" className="flex items-center gap-3">
                    <Select
                      modelValue={bulkAction}
                      onUpdateModelValue={($value: any) => {
                        bindings.bulkAction.value = $value;
                      }}
                      options={bulkSelectOptions}
                      placeholder="Bulk Actions"
                      aria-label="Bulk actions"
                      size="sm"
                      className="min-w-[145px]"
                    />
                    <Button
                      variant="outline"
                      className="h-[40px] border-violet-300 px-4 text-violet-700"
                      disabled={!selected.length || !bulkAction || acting}
                      onClick={requestBulk}
                    >
                      Apply
                    </Button>
                  </div>
                  <div
                    data-s2958d86b4=""
                    className="ml-auto flex flex-wrap items-center justify-end gap-4 text-sm text-slate-700"
                  >
                    <span data-s2958d86b4="">
                      {"Showing "}
                      {from}–{to}
                      {" of "}
                      {shownCount}
                      {" pages"}
                    </span>
                    <Select
                      modelValue={perPage}
                      options={perPageSelectOptions}
                      aria-label="Pages per page"
                      size="sm"
                      className="min-w-[130px]"
                      onChange={onPerPageChange}
                    />
                    <div
                      data-s2958d86b4=""
                      className="flex h-[40px] items-center rounded-[10px] border border-[#d9d5e7]/75 bg-white px-1"
                    >
                      <button
                        data-s2958d86b4=""
                        className="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40"
                        disabled={pageNumber <= 1}
                        aria-label="Previous page"
                        onClick={($event: any) => {
                          pageTo(pageNumber - 1);
                        }}
                      >
                        <ChevronLeft className="size-4" />
                      </button>
                      {each(pageWindow, (number, __index) => (
                        <button
                          data-s2958d86b4=""
                          key={number}
                          className={cx(
                            "size-8 rounded-md text-sm",
                            cx(
                              pageNumber === number
                                ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] font-semibold text-white"
                                : "hover:bg-violet-50",
                            ),
                          )}
                          onClick={($event: any) => {
                            pageTo(number);
                          }}
                        >
                          {number}
                        </button>
                      ))}
                      {showPageEllipsis ? (
                        <span data-s2958d86b4="" className="px-1">
                          …
                        </span>
                      ) : null}
                      {showPageEllipsis ? (
                        <button
                          data-s2958d86b4=""
                          type="button"
                          className="px-1 hover:bg-violet-50"
                          onClick={($event: any) => {
                            pageTo(totalPages);
                          }}
                        >
                          {totalPages}
                        </button>
                      ) : null}
                      <button
                        data-s2958d86b4=""
                        className="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40"
                        disabled={pageNumber >= totalPages}
                        aria-label="Next page"
                        onClick={($event: any) => {
                          pageTo(pageNumber + 1);
                        }}
                      >
                        <ChevronRight className="size-4" />
                      </button>
                    </div>
                  </div>
                </footer>
              </main>
            ) : (
              <div
                data-s2958d86b4=""
                className="m-6 rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900"
              >
                You do not have permission to view pages.
              </div>
            )}
          </div>
          <ConfirmDialog
            open={confirmOpen}
            onUpdateOpen={($value: any) => {
              bindings.confirmOpen.value = $value;
            }}
            title={confirmAction?.title}
            description={confirmAction?.description}
            confirmLabel={confirmAction?.confirmLabel}
            variant={confirmAction?.variant ?? "default"}
            loading={acting}
            onConfirm={runConfirmedAction}
          />
        </AppLayout>
      </>
    );
  };
});
export default PagesManagement;
