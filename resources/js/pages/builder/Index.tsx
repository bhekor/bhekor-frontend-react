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
import { deleteBuilderDocument, listBuilderDocuments, publishBuilderDocument } from "@/lib/builder-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BuilderDocument, BuilderDocumentStatus, BuilderDocumentType, PaginationMeta } from "@/types/builder";
import { Head, Link } from "@inertiajs/react";

import {
  Boxes,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  ExternalLink,
  FileText,
  Filter,
  Grid2X2,
  LayoutGrid,
  LayoutTemplate,
  List,
  Pencil,
  Search,
  Trash2,
} from "lucide-react";
import { derived, mount, field, type Component } from "@/model";
import "./Index.css";

const Index = screen(function IndexController(ctx) {
  type StatusTab = "all" | "published" | "draft";
  type SortField = "title" | "updated_at";
  type ConfirmAction = {
    kind: "publish" | "delete" | "bulk-publish" | "bulk-delete";
    title: string;
    description: string;
    variant: "default" | "destructive";
    confirmLabel: string;
    rows: BuilderDocument[];
  };
  const { canViewBuilder, canCreateBuilder, canDeleteBuilder, canPublishBuilder, canUpdateBuilder } =
    useCmsPermissions();
  const items = field<BuilderDocument[]>([]);
  const meta = field<PaginationMeta>({ page: 1, per_page: 10, total: 0, total_pages: 1 });
  const q = field("");
  const status = field<StatusTab>("all");
  const type = field<BuilderDocumentType | "">("");
  const sort = field("-updated_at");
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
  const typeSelectOptions: SelectOption[] = [
    { value: "", label: "All Types" },
    { value: "page", label: "Page" },
    { value: "template", label: "Template" },
    { value: "reusable_component", label: "Component" },
  ];
  const statusFilterOptions: SelectOption[] = [
    { value: "all", label: "All Statuses" },
    { value: "published", label: "Published" },
    { value: "draft", label: "Draft" },
  ];
  const bulkSelectOptions = derived<SelectOption[]>(() => {
    const options: SelectOption[] = [{ value: "", label: "Bulk Actions" }];
    if (canPublishBuilder.value) {
      options.push({ value: "publish", label: "Publish" });
    }
    if (canDeleteBuilder.value) {
      options.push({ value: "delete", label: "Delete" });
    }
    return options;
  });
  const perPageSelectOptions: SelectOption[] = [
    { value: 10, label: "10 per page" },
    { value: 20, label: "20 per page" },
    { value: 50, label: "50 per page" },
  ];
  const shownCount = derived(() => meta.value.total);
  const from = derived(() => (shownCount.value === 0 ? 0 : (pageNumber.value - 1) * perPage.value + 1));
  const to = derived(() => Math.min(pageNumber.value * perPage.value, shownCount.value));
  const totalPages = derived(() => Math.max(1, meta.value.total_pages || 1));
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
  const headerChecked = derived(() => {
    if (items.value.length === 0 || selected.value.length === 0) return false;
    if (selected.value.length === items.value.length) return true;
    return "indeterminate" as const;
  });
  const emptyTitle = derived(() => {
    if (q.value || type.value || status.value !== "all") return "No matching documents";
    return "No builder documents yet";
  });
  const emptyDescription = derived(() => {
    if (q.value || type.value || status.value !== "all") {
      return "Try adjusting your search or filters to find what you are looking for.";
    }
    return "Create visual page layouts, templates, and reusable components with the Page Builder.";
  });
  function typeLabel(value: BuilderDocumentType | string) {
    if (value === "reusable_component") return "Component";
    if (value === "template") return "Template";
    return "Page";
  }
  function typeIcon(value: BuilderDocumentType | string): Component {
    if (value === "reusable_component") return Boxes;
    if (value === "template") return LayoutTemplate;
    return FileText;
  }
  function rowAuthor(item: BuilderDocument) {
    return item.updated_by?.name || item.created_by?.name || "—";
  }
  function rowDate(item: BuilderDocument) {
    if (!item.updated_at) return "—";
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(item.updated_at));
  }
  function statusLabel(value: string) {
    return value === "published" ? "Published" : "Draft";
  }
  async function load() {
    if (!canViewBuilder.value) {
      loading.value = false;
      return;
    }

    loading.value = true;
    error.value = "";
    try {
      const result = await listBuilderDocuments({
        page: pageNumber.value,
        per_page: perPage.value,
        q: q.value.trim() || undefined,
        status: status.value === "all" ? undefined : (status.value as BuilderDocumentStatus),
        type: type.value || undefined,
        sort: sort.value || undefined,
      });
      items.value = result.items;
      meta.value = result.meta;
    } catch (err) {
      items.value = [];
      if (err instanceof ApiClientError && err.status === 403) {
        error.value = "You do not have permission to view Builder documents.";
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load Builder documents.";
      }
    } finally {
      loading.value = false;
    }
  }
  function selectTab(value: StatusTab) {
    status.value = value;
    pageNumber.value = 1;
    selected.value = [];
    bulkAction.value = "";
    void load();
  }
  function applyFilters() {
    pageNumber.value = 1;
    selected.value = [];
    void load();
  }
  function onStatusFilterChange(value: string) {
    status.value = (value as StatusTab) || "all";
    applyFilters();
  }
  function onTypeFilterChange(value: string) {
    type.value = (value as BuilderDocumentType | "") || "";
    applyFilters();
  }
  function toggleSort(field: SortField) {
    sort.value = sort.value === field ? `-${field}` : sort.value === `-${field}` ? field : `-${field}`;
    pageNumber.value = 1;
    void load();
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
    selected.value = checked === true ? items.value.map((row) => row.id) : [];
  }
  function openConfirm(action: ConfirmAction) {
    confirmAction.value = action;
    confirmOpen.value = true;
  }
  function requestPublish(row: BuilderDocument) {
    if (!canPublishBuilder.value) return;
    openConfirm({
      kind: "publish",
      title: "Publish document?",
      description: `Publish “${row.title}” now?`,
      variant: "default",
      confirmLabel: "Publish",
      rows: [row],
    });
  }
  function requestDelete(row: BuilderDocument) {
    if (!canDeleteBuilder.value) return;
    openConfirm({
      kind: "delete",
      title: "Delete document?",
      description: `Delete “${row.title}”? This soft-deletes the Builder document.`,
      variant: "destructive",
      confirmLabel: "Delete",
      rows: [row],
    });
  }
  function requestBulk() {
    if (!bulkAction.value || !selected.value.length) return;
    const chosen = items.value.filter((row) => selected.value.includes(row.id));
    if (!chosen.length) return;

    if (bulkAction.value === "publish") {
      if (!canPublishBuilder.value) return;
      openConfirm({
        kind: "bulk-publish",
        title: "Publish selected documents?",
        description: `Publish ${chosen.length} selected document${chosen.length === 1 ? "" : "s"}?`,
        variant: "default",
        confirmLabel: "Publish",
        rows: chosen,
      });
      return;
    }

    if (bulkAction.value === "delete") {
      if (!canDeleteBuilder.value) return;
      openConfirm({
        kind: "bulk-delete",
        title: "Delete selected documents?",
        description: `Delete ${chosen.length} selected document${chosen.length === 1 ? "" : "s"}?`,
        variant: "destructive",
        confirmLabel: "Delete",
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
          await publishBuilderDocument(row.id);
        } else if (action.kind === "delete" || action.kind === "bulk-delete") {
          await deleteBuilderDocument(row.id);
        }
      }
      selected.value = [];
      bulkAction.value = "";
      confirmOpen.value = false;
      confirmAction.value = null;
      const count = action.rows.length;
      const label = count === 1 ? `“${action.rows[0].title}”` : `${count} documents`;
      if (action.kind === "publish" || action.kind === "bulk-publish") {
        toast.success(`${label} published.`);
      } else if (action.kind === "delete" || action.kind === "bulk-delete") {
        toast.success(`${label} deleted.`);
      }
      await load();
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Action failed.";
      notifyApiError(err, { fallback: "Action failed.", dedupeKey: "builder-document-action" });
      confirmOpen.value = false;
    } finally {
      acting.value = false;
    }
  }
  function pageTo(value: number) {
    pageNumber.value = value;
    selected.value = [];
    void load();
  }
  function onPerPageChange(value: string) {
    perPage.value = Number(value) || 10;
    pageTo(1);
  }
  mount(load);
  const bindings = {
    canViewBuilder,
    canCreateBuilder,
    canDeleteBuilder,
    canPublishBuilder,
    canUpdateBuilder,
    items,
    meta,
    q,
    status,
    type,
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
    typeSelectOptions,
    statusFilterOptions,
    bulkSelectOptions,
    perPageSelectOptions,
    shownCount,
    from,
    to,
    totalPages,
    pageWindow,
    showPageEllipsis,
    headerChecked,
    emptyTitle,
    emptyDescription,
  };
  return ($slots) => {
    const {
      canViewBuilder,
      canCreateBuilder,
      canDeleteBuilder,
      canPublishBuilder,
      canUpdateBuilder,
      items,
      meta,
      q,
      status,
      type,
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
      typeSelectOptions,
      statusFilterOptions,
      bulkSelectOptions,
      perPageSelectOptions,
      shownCount,
      from,
      to,
      totalPages,
      pageWindow,
      showPageEllipsis,
      headerChecked,
      emptyTitle,
      emptyDescription,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Page Builder" />
        <AppLayout>
          <div data-s458f073fd="" className="builder-page min-h-full text-[#171626]">
            {canViewBuilder ? (
              <main data-s458f073fd="" className="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-6 md:px-7">
                <section data-s458f073fd="" className="flex flex-wrap items-center justify-between gap-4">
                  <div data-s458f073fd="" className="flex items-center gap-4">
                    <span
                      data-s458f073fd=""
                      className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700"
                    >
                      <LayoutGrid className="size-[22px]" />
                    </span>
                    <div data-s458f073fd="">
                      <h1 data-s458f073fd="" className="text-[22px] font-bold leading-tight tracking-[-0.03em]">
                        Page Builder
                      </h1>
                      <p data-s458f073fd="" className="mt-1 text-[15px] text-[#55536a]">
                        {" Manage visual layouts, templates, and reusable components for your website. "}
                      </p>
                    </div>
                  </div>
                  <div data-s458f073fd="" className="flex flex-wrap items-center gap-3">
                    {canCreateBuilder ? (
                      <Button
                        asChild
                        className="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                      >
                        <Link href={adminUrl("/builder/create")}>
                          <span data-s458f073fd="" className="text-lg leading-none">
                            ＋
                          </span>
                          {" New Document "}
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                </section>
                <nav
                  data-s458f073fd=""
                  className="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-[12px] border border-[#e3dfec]/75 bg-white p-0.5"
                >
                  {each(
                    [
                      { key: "all", label: "All Documents" },
                      { key: "published", label: "Published" },
                      { key: "draft", label: "Drafts" },
                    ],
                    (entry, __index) => (
                      <button
                        data-s458f073fd=""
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
                          selectTab(entry.key as StatusTab);
                        }}
                      >
                        {entry.label}{" "}
                        {status === entry.key ? (
                          <span
                            data-s458f073fd=""
                            className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-white"
                          >
                            {shownCount}
                          </span>
                        ) : null}
                      </button>
                    ),
                  )}
                </nav>
                <section data-s458f073fd="" className="flex flex-wrap items-center gap-3">
                  <label
                    data-s458f073fd=""
                    className="flex h-[42px] min-w-[230px] max-w-[342px] flex-1 items-center gap-2.5 rounded-[10px] border border-[#d9d5e7]/75 bg-white px-3.5 text-slate-500"
                  >
                    <Search className="size-[18px]" />
                    <input
                      data-s458f073fd=""
                      value={q ?? ""}
                      onChange={($event: any) => {
                        bindings.q.value = $event.target.value;
                      }}
                      placeholder="Search documents..."
                      aria-label="Search documents"
                      className="w-full border-0 bg-transparent p-0 text-sm text-slate-800 outline-none placeholder:text-slate-500 focus:ring-0"
                      onKeyDown={($event: any) => {
                        if ($event.key !== "Enter") return;
                        $event.preventDefault();
                        (applyFilters as Function)($event);
                      }}
                    />
                  </label>
                  <Select
                    modelValue={type}
                    options={typeSelectOptions}
                    placeholder="All Types"
                    aria-label="Filter by type"
                    className="min-w-[190px]"
                    onChange={onTypeFilterChange}
                  />
                  <Select
                    modelValue={status}
                    options={statusFilterOptions}
                    placeholder="All Statuses"
                    aria-label="Filter by status"
                    className="min-w-[190px]"
                    onChange={onStatusFilterChange}
                  />
                  <div data-s458f073fd="" className="ml-auto flex items-center gap-2">
                    <div
                      data-s458f073fd=""
                      className="flex h-[42px] items-center gap-1 rounded-[10px] border border-[#d9d5e7]/75 bg-white p-0.5"
                    >
                      <button
                        data-s458f073fd=""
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
                        data-s458f073fd=""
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
                      {" Filters "}
                    </Button>
                  </div>
                  {filterOpen ? (
                    <div
                      data-s458f073fd=""
                      className="basis-full rounded-xl border border-[#e5e1ed]/70 bg-white p-3 text-xs text-slate-600"
                    >
                      {" Filter by document type or status. Search applies when you press Enter. "}
                    </div>
                  ) : null}
                </section>
                {error ? (
                  <p
                    data-s458f073fd=""
                    className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900"
                  >
                    {error}{" "}
                    <button
                      data-s458f073fd=""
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
                ) : items.length === 0 ? (
                  <EmptyState
                    title={emptyTitle}
                    description={emptyDescription}
                    icon={
                      <>
                        <span
                          data-s458f073fd=""
                          className="flex size-14 items-center justify-center rounded-[15px] bg-[#f0e7ff] text-violet-700"
                        >
                          <LayoutGrid className="size-7" />
                        </span>
                      </>
                    }
                    action={
                      canCreateBuilder ? (
                        <>
                          <Button
                            asChild
                            className="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                          >
                            <Link href={adminUrl("/builder/create")}>
                              <span data-s458f073fd="" className="text-lg leading-none">
                                ＋
                              </span>
                              {" New Document "}
                            </Link>
                          </Button>
                        </>
                      ) : null
                    }
                  />
                ) : view === "list" ? (
                  <section data-s458f073fd="" className="rounded-[13px] border border-[#e2dfeb]/70 bg-white">
                    <div data-s458f073fd="" className="overflow-x-auto rounded-[13px]">
                      <table
                        data-s458f073fd=""
                        className="w-full min-w-[1050px] table-fixed text-left text-[13px]"
                      >
                        <colgroup data-s458f073fd="">
                          <col data-s458f073fd="" className="w-12" />
                          <col data-s458f073fd="" className="w-[36%]" />
                          <col data-s458f073fd="" className="w-[14%]" />
                          <col data-s458f073fd="" className="w-[12%]" />
                          <col data-s458f073fd="" className="w-[10%]" />
                          <col data-s458f073fd="" className="w-[16%]" />
                          <col data-s458f073fd="" className="w-[12%]" />
                        </colgroup>
                        <thead
                          data-s458f073fd=""
                          className="h-[44px] border-b border-[#e8e5ef]/70 bg-[#fcfbfe] text-slate-800"
                        >
                          <tr data-s458f073fd="">
                            <th data-s458f073fd="" className="px-4">
                              <Checkbox
                                checked={headerChecked}
                                aria-label="Select all documents"
                                onUpdateChecked={setAllSelected}
                              />
                            </th>
                            <th data-s458f073fd="" className="px-3 font-semibold">
                              <button
                                data-s458f073fd=""
                                type="button"
                                className="inline-flex items-center"
                                onClick={($event: any) => {
                                  toggleSort("title");
                                }}
                              >
                                {" Title "}
                                <ChevronsUpDown className="ml-1 inline size-3.5" />
                              </button>
                            </th>
                            <th data-s458f073fd="" className="px-3 font-semibold">
                              Type
                            </th>
                            <th data-s458f073fd="" className="px-3 font-semibold">
                              Status
                            </th>
                            <th data-s458f073fd="" className="px-3 font-semibold">
                              Revision
                            </th>
                            <th data-s458f073fd="" className="px-3 font-semibold">
                              <button
                                data-s458f073fd=""
                                type="button"
                                className="inline-flex items-center"
                                onClick={($event: any) => {
                                  toggleSort("updated_at");
                                }}
                              >
                                {" Last Modified "}
                                <ChevronsUpDown className="ml-1 inline size-3.5" />
                              </button>
                            </th>
                            <th data-s458f073fd="" className="px-3 text-center font-semibold">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody data-s458f073fd="">
                          {each(items, (row, __index) => (
                            <tr
                              data-s458f073fd=""
                              key={row.id}
                              className="h-[62px] border-b border-[#ebe9f1]/75 last:border-0 hover:bg-[#fcfbfe]"
                            >
                              <td data-s458f073fd="" className="px-4">
                                <Checkbox
                                  checked={isSelected(row.id)}
                                  aria-label={`Select ${row.title}`}
                                  onUpdateChecked={(value: boolean) => setSelected(row.id, value)}
                                />
                              </td>
                              <td data-s458f073fd="" className="px-3">
                                <div data-s458f073fd="" className="flex min-w-0 items-center gap-3">
                                  <div
                                    data-s458f073fd=""
                                    className="doc-thumb flex h-[48px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-[8px]"
                                  >
                                    <Dynamic as={typeIcon(row.type)} className="size-7 text-violet-700" />
                                  </div>
                                  <div data-s458f073fd="" className="min-w-0">
                                    {canUpdateBuilder ? (
                                      <Link
                                        href={adminUrl(`/builder/${row.id}/edit`)}
                                        className="block truncate text-[15px] font-bold text-[#171626] hover:text-violet-700"
                                      >
                                        {row.title}
                                      </Link>
                                    ) : (
                                      <span
                                        data-s458f073fd=""
                                        className="block truncate text-[15px] font-bold text-[#171626]"
                                      >
                                        {row.title}
                                      </span>
                                    )}
                                    <p data-s458f073fd="" className="mt-0.5 truncate text-[13px] text-[#6b6780]">
                                      {row.description || "No description"}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td data-s458f073fd="" className="px-3">
                                <span
                                  data-s458f073fd=""
                                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-[8px] bg-[#f2effa] px-2.5 py-1.5 text-[12px] font-medium text-[#302752]"
                                >
                                  <Dynamic as={typeIcon(row.type)} className="size-4" /> {typeLabel(row.type)}
                                </span>
                              </td>
                              <td data-s458f073fd="" className="px-3">
                                <span
                                  data-s458f073fd=""
                                  className={cx(
                                    "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-semibold",
                                    cx(
                                      row.status === "published"
                                        ? "bg-[#e2f7e9] text-[#12652d]"
                                        : "bg-[#efedf5] text-[#555267]",
                                    ),
                                  )}
                                >
                                  <span
                                    data-s458f073fd=""
                                    className={cx(
                                      "size-2 rounded-full",
                                      cx(row.status === "published" ? "bg-[#20a64a]" : "bg-[#89879c]"),
                                    )}
                                  />{" "}
                                  {statusLabel(row.status)}
                                </span>
                              </td>
                              <td data-s458f073fd="" className="px-3 text-slate-700">
                                #{row.revision_number}
                              </td>
                              <td data-s458f073fd="" className="px-3">
                                <div data-s458f073fd="" className="flex items-center gap-2.5">
                                  <span
                                    data-s458f073fd=""
                                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-violet-100 text-[11px] font-bold text-violet-800"
                                  >
                                    {rowAuthor(row).slice(0, 1)}
                                  </span>
                                  <span data-s458f073fd="" className="min-w-0">
                                    <span data-s458f073fd="" className="block truncate text-[12px] font-medium">
                                      {rowDate(row)}
                                    </span>
                                    <span data-s458f073fd="" className="block truncate text-[12px] text-slate-700">
                                      {rowAuthor(row)}
                                    </span>
                                  </span>
                                </div>
                              </td>
                              <td data-s458f073fd="" className="px-2">
                                <div data-s458f073fd="" className="flex items-center justify-center gap-1">
                                  <Link
                                    href={adminUrl(`/builder/${row.id}/edit`)}
                                    className="flex size-8 items-center justify-center rounded-md text-slate-800 hover:bg-violet-50"
                                    aria-label="Edit document"
                                  >
                                    <Pencil className="size-[17px]" />
                                  </Link>
                                  <Link
                                    href={adminUrl(`/builder/${row.id}`)}
                                    className="flex size-8 items-center justify-center rounded-md text-slate-800 hover:bg-violet-50"
                                    aria-label="View document"
                                  >
                                    <ExternalLink className="size-[17px]" />
                                  </Link>
                                  <DropdownMenu modal={false}>
                                    <DropdownMenuTrigger asChild>
                                      <button
                                        data-s458f073fd=""
                                        type="button"
                                        className="flex size-8 items-center justify-center rounded-md hover:bg-violet-50"
                                        aria-label="Document actions"
                                      >
                                        <span data-s458f073fd="" className="text-lg leading-none">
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
                                      <DropdownMenuItem
                                        asChild
                                        className="cursor-pointer rounded-[8px] px-3 py-2 text-xs focus:bg-violet-50"
                                      >
                                        <Link href={adminUrl(`/builder/${row.id}`)}>Open details</Link>
                                      </DropdownMenuItem>
                                      {row.status !== "published" && canPublishBuilder ? (
                                        <DropdownMenuItem
                                          className="cursor-pointer rounded-[8px] px-3 py-2 text-xs focus:bg-violet-50"
                                          onSelect={($event: any) => {
                                            requestPublish(row);
                                          }}
                                        >
                                          {" Publish "}
                                        </DropdownMenuItem>
                                      ) : null}
                                      {canDeleteBuilder ? (
                                        <DropdownMenuItem
                                          className="cursor-pointer rounded-[8px] px-3 py-2 text-xs text-red-600 focus:bg-red-50 focus:text-red-600"
                                          onSelect={($event: any) => {
                                            requestDelete(row);
                                          }}
                                        >
                                          <Trash2 className="mr-1.5 size-3.5" />
                                          {" Delete "}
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
                  <section data-s458f073fd="" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {each(items, (row, __index) => (
                      <article
                        data-s458f073fd=""
                        key={row.id}
                        className="overflow-hidden rounded-[13px] border border-[#e2dfeb]/70 bg-white"
                      >
                        <div data-s458f073fd="" className="doc-thumb flex h-36 items-center justify-center">
                          <Dynamic as={typeIcon(row.type)} className="size-10 text-violet-700" />
                        </div>
                        <div data-s458f073fd="" className="p-4">
                          <div data-s458f073fd="" className="flex items-start justify-between gap-3">
                            <div data-s458f073fd="" className="min-w-0">
                              {canUpdateBuilder ? (
                                <Link
                                  href={adminUrl(`/builder/${row.id}/edit`)}
                                  className="font-semibold hover:text-violet-700"
                                >
                                  {row.title}
                                </Link>
                              ) : (
                                <h2 data-s458f073fd="" className="font-semibold">
                                  {row.title}
                                </h2>
                              )}
                              <p data-s458f073fd="" className="mt-1 truncate text-xs text-slate-500">
                                {row.description || typeLabel(row.type)}
                              </p>
                            </div>
                            <Checkbox
                              size="sm"
                              checked={isSelected(row.id)}
                              aria-label={`Select ${row.title}`}
                              onUpdateChecked={(value: boolean) => setSelected(row.id, value)}
                            />
                          </div>
                          <div data-s458f073fd="" className="mt-3 flex justify-between">
                            <span
                              data-s458f073fd=""
                              className="rounded bg-violet-50 px-2 py-1 text-xs text-violet-700"
                            >
                              {typeLabel(row.type)}
                            </span>
                            <span data-s458f073fd="" className="text-xs text-slate-500">
                              {statusLabel(row.status)}
                            </span>
                          </div>
                        </div>
                      </article>
                    ))}
                  </section>
                )}
                {items.length || selected.length ? (
                  <footer data-s458f073fd="" className="flex flex-wrap items-center gap-3 pt-1">
                    <div data-s458f073fd="" className="flex items-center gap-3">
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
                        {" Apply "}
                      </Button>
                    </div>
                    <div
                      data-s458f073fd=""
                      className="ml-auto flex flex-wrap items-center justify-end gap-4 text-sm text-slate-700"
                    >
                      <span data-s458f073fd="">
                        {"Showing "}
                        {from}–{to}
                        {" of "}
                        {shownCount}
                        {" documents"}
                      </span>
                      <Select
                        modelValue={perPage}
                        options={perPageSelectOptions}
                        aria-label="Documents per page"
                        size="sm"
                        className="min-w-[130px]"
                        onChange={onPerPageChange}
                      />
                      <div
                        data-s458f073fd=""
                        className="flex h-[40px] items-center rounded-[10px] border border-[#d9d5e7]/75 bg-white px-1"
                      >
                        <button
                          data-s458f073fd=""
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
                            data-s458f073fd=""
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
                          <span data-s458f073fd="" className="px-1">
                            …
                          </span>
                        ) : null}
                        {showPageEllipsis ? (
                          <button
                            data-s458f073fd=""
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
                          data-s458f073fd=""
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
                ) : null}
              </main>
            ) : (
              <div
                data-s458f073fd=""
                className="m-6 rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900"
              >
                {" You do not have permission to view Builder documents. "}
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
export default Index;
