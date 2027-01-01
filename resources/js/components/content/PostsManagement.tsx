import { screen, viewValues, each } from "@/model";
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
import { listTerms } from "@/lib/taxonomy-api";
import { listUsers } from "@/lib/users-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type {
  ContentItem,
  ContentListParams,
  ContentStatus,
  ContentStatusCounts,
  PaginationMeta,
} from "@/types/content";
import type { DirectoryUser } from "@/types/identity";
import type { TermItem } from "@/types/taxonomy";
import { Head, Link } from "@inertiajs/react";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  EllipsisVertical,
  FileText,
  Filter,
  Grid2X2,
  ImageIcon,
  List,
  Search,
} from "lucide-react";
import { derived, mount, field } from "@/model";
import "./PostsManagement.css";

const PostsManagement = screen(function PostsManagementController(ctx) {
  type PostTab = "all" | "published" | "draft" | "scheduled" | "trash";
  type SortField = "title" | "published_at" | "updated_at" | "created_at";
  type ConfirmAction = {
    kind: "publish" | "trash" | "restore" | "bulk-publish" | "bulk-trash" | "bulk-restore";
    title: string;
    description: string;
    variant: "default" | "destructive";
    confirmLabel: string;
    rows: ContentItem[];
  };
  type PostRow = ContentItem & { category: string; tags: string[]; thumbnail: string; tone: string };
  const {
    canViewContent,
    canCreateContent,
    canUpdateContent,
    canDeleteContent,
    canPublishContent,
    canRestoreContent,
    canViewUsers,
    canViewTerm,
  } = useCmsPermissions();
  const items = field<ContentItem[]>([]);
  const meta = field<PaginationMeta>({ page: 1, per_page: 10, total: 0, total_pages: 1 });
  const counts = field<ContentStatusCounts>({});
  const categoryOptions = field<TermItem[]>([]);
  const tagOptions = field<TermItem[]>([]);
  const authorOptions = field<DirectoryUser[]>([]);
  const q = field("");
  const tab = field<PostTab>("all");
  const category = field("");
  const tag = field("");
  const author = field("");
  const sort = field<string>("-updated_at");
  const view = field<"list" | "grid">("list");
  const bulkAction = field("");
  const selected = field<string[]>([]);
  const perPage = field(10);
  const loading = field(true);
  const error = field("");
  const filterOpen = field(false);
  const acting = field(false);
  const pageNumber = field(1);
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
  function visibleThumbnail(row: PostRow): string {
    return row.thumbnail && !brokenThumbnails.value[row.id] ? row.thumbnail : "";
  }
  const rows = derived<PostRow[]>(() =>
    items.value.map((item) => {
      const categoryTerm = item.terms?.find((term) => term.taxonomy === "category") ?? item.terms?.[0];
      const itemTags = item.terms?.filter((term) => term.taxonomy === "tag").map((term) => term.name) ?? [];
      return {
        ...item,
        category: categoryTerm?.name ?? "Uncategorized",
        tags: itemTags,
        thumbnail: featuredThumbnail(item),
        tone: "default",
      };
    }),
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
  const categorySelectOptions = derived<SelectOption[]>(() => [
    { value: "", label: "All Categories" },
    ...categoryOptions.value.map((option) => ({ value: option.slug, label: option.name })),
  ]);
  const tagSelectOptions = derived<SelectOption[]>(() => [
    { value: "", label: "All Tags" },
    ...tagOptions.value.map((option) => ({ value: option.slug, label: option.name })),
  ]);
  const authorSelectOptions = derived<SelectOption[]>(() => [
    { value: "", label: "All Authors" },
    ...authorOptions.value.map((option) => ({ value: option.id, label: option.name })),
  ]);
  const bulkSelectOptions = derived<SelectOption[]>(() => {
    if (tab.value === "trash") {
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
  const emptyTitle = derived(() => {
    if (tab.value === "trash") return "Trash is empty";
    if (q.value || category.value || tag.value || author.value) return "No matching posts";
    return "No posts yet";
  });
  const emptyDescription = derived(() => {
    if (tab.value === "trash") return "Deleted posts will appear here until they are restored.";
    if (q.value || category.value || tag.value || author.value) {
      return "Try adjusting your search or filters to find what you are looking for.";
    }
    return "Create, manage, and publish blog posts and articles on your website.";
  });
  function onFilterSelect() {
    applyFilters();
  }
  function onPerPageChange(value: string) {
    perPage.value = Number(value) || 10;
    pageTo(1);
  }
  function listParams(): ContentListParams {
    const status = tab.value === "all" || tab.value === "trash" ? undefined : (tab.value as ContentStatus);
    return {
      content_type: "post",
      status,
      deleted: tab.value === "trash" ? 1 : undefined,
      q: q.value.trim() || undefined,
      category: category.value || undefined,
      tag: tag.value || undefined,
      author: author.value || undefined,
      sort: sort.value || undefined,
      page: pageNumber.value,
      per_page: perPage.value,
      include_counts: 1,
    };
  }
  async function loadFilterOptions() {
    const tasks: Promise<void>[] = [];

    if (canViewTerm.value) {
      tasks.push(
        listTerms("category", { per_page: 100, sort: "name" })
          .then((result) => {
            categoryOptions.value = result.items;
          })
          .catch(() => {
            categoryOptions.value = [];
          }),
        listTerms("tag", { per_page: 100, sort: "name" })
          .then((result) => {
            tagOptions.value = result.items;
          })
          .catch(() => {
            tagOptions.value = [];
          }),
      );
    }

    if (canViewUsers.value) {
      tasks.push(
        listUsers({ per_page: 100, sort: "name" })
          .then((result) => {
            authorOptions.value = result.items;
          })
          .catch(() => {
            authorOptions.value = [];
          }),
      );
    }

    await Promise.all(tasks);
  }
  function mergeFilterFallbacks(rows: ContentItem[]) {
    if (categoryOptions.value.length === 0) {
      const seen = new Map<string, TermItem>();
      rows.forEach((item) => {
        item.terms
          ?.filter((term) => term.taxonomy === "category")
          .forEach((term) => {
            if (!seen.has(term.slug)) {
              seen.set(term.slug, {
                id: term.id,
                name: term.name,
                slug: term.slug,
                description: null,
                sort_order: 0,
                parent_id: term.parent_id,
                taxonomy: term.taxonomy,
              });
            }
          });
      });
      categoryOptions.value = [...seen.values()];
    }

    if (tagOptions.value.length === 0) {
      const seen = new Map<string, TermItem>();
      rows.forEach((item) => {
        item.terms
          ?.filter((term) => term.taxonomy === "tag")
          .forEach((term) => {
            if (!seen.has(term.slug)) {
              seen.set(term.slug, {
                id: term.id,
                name: term.name,
                slug: term.slug,
                description: null,
                sort_order: 0,
                parent_id: term.parent_id,
                taxonomy: term.taxonomy,
              });
            }
          });
      });
      tagOptions.value = [...seen.values()];
    }

    if (authorOptions.value.length === 0) {
      const seen = new Map<string, DirectoryUser>();
      rows.forEach((item) => {
        if (item.author?.id && item.author.name && !seen.has(item.author.id)) {
          seen.set(item.author.id, {
            id: item.author.id,
            name: item.author.name,
            email: "",
            is_active: true,
            email_verified_at: null,
            created_at: null,
            updated_at: null,
          });
        }
      });
      authorOptions.value = [...seen.values()];
    }
  }
  async function loadPosts() {
    loading.value = true;
    error.value = "";
    try {
      const result = await listContents(listParams());
      items.value = result.items;
      meta.value = result.meta;
      counts.value = (result.meta as PaginationMeta & { status_counts?: ContentStatusCounts }).status_counts ?? {};
      mergeFilterFallbacks(result.items);
    } catch (err) {
      items.value = [];
      if (err instanceof ApiClientError && err.status === 403) {
        error.value = "You do not have permission to view posts.";
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load posts.";
      }
    } finally {
      loading.value = false;
    }
  }
  function selectTab(value: PostTab) {
    tab.value = value;
    pageNumber.value = 1;
    selected.value = [];
    bulkAction.value = "";
    void loadPosts();
  }
  function applyFilters() {
    pageNumber.value = 1;
    selected.value = [];
    void loadPosts();
  }
  function countFor(key: PostTab) {
    if (key === "all") {
      return (
        counts.value.all ??
        Object.entries(counts.value)
          .filter(([status]) => !["all", "trash"].includes(status))
          .reduce((sum, [, value]) => sum + Number(value || 0), 0)
      );
    }
    return counts.value[key] ?? 0;
  }
  function toggleSort(field: SortField) {
    sort.value = sort.value === field ? `-${field}` : sort.value === `-${field}` ? field : `-${field}`;
    pageNumber.value = 1;
    void loadPosts();
  }
  function isSelected(id: string) {
    return selected.value.includes(id);
  }
  const headerChecked = derived(() => {
    if (rows.value.length === 0 || selected.value.length === 0) {
      return false;
    }
    if (selected.value.length === rows.value.length) {
      return true;
    }
    return "indeterminate" as const;
  });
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
  function rowAuthor(row: PostRow) {
    return row.author?.name ?? "—";
  }
  function rowDate(row: PostRow) {
    const source = row.published_at ?? row.scheduled_publish_at ?? row.updated_at;
    if (!source) {
      return "—";
    }
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(source));
  }
  function rowHref(row: PostRow) {
    return adminUrl(`/content/${row.id}/edit`);
  }
  function statusLabel(status: string) {
    if (status === "published") return "Published";
    if (status === "scheduled") return "Scheduled";
    if (status === "pending_review") return "Draft";
    if (status === "archived") return "Draft";
    return "Draft";
  }
  function openConfirm(action: ConfirmAction) {
    confirmAction.value = action;
    confirmOpen.value = true;
  }
  function requestPublish(row: PostRow) {
    if (!canPublishContent.value) return;
    openConfirm({
      kind: "publish",
      title: "Publish post?",
      description: `Publish “${row.title}” now?`,
      variant: "default",
      confirmLabel: "Publish",
      rows: [row],
    });
  }
  function requestDelete(row: PostRow) {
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
  function requestRestore(row: PostRow) {
    if (!canRestoreContent.value) return;
    openConfirm({
      kind: "restore",
      title: "Restore post?",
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
        title: "Publish selected posts?",
        description: `Publish ${chosen.length} selected post${chosen.length === 1 ? "" : "s"}?`,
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
        title: "Move selected posts to trash?",
        description: `Move ${chosen.length} selected post${chosen.length === 1 ? "" : "s"} to trash?`,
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
        title: "Restore selected posts?",
        description: `Restore ${chosen.length} selected post${chosen.length === 1 ? "" : "s"} from trash?`,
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
      const label = count === 1 ? `“${action.rows[0].title}”` : `${count} posts`;
      if (action.kind === "publish" || action.kind === "bulk-publish") {
        toast.success(`${label} published successfully.`);
      } else if (action.kind === "trash" || action.kind === "bulk-trash") {
        toast.success(`${label} moved to trash.`);
      } else if (action.kind === "restore" || action.kind === "bulk-restore") {
        toast.success(`${label} restored.`);
      }
      await loadPosts();
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Action failed.";
      notifyApiError(err, { fallback: "Action failed.", dedupeKey: "content-action" });
      confirmOpen.value = false;
    } finally {
      acting.value = false;
    }
  }
  function pageTo(value: number) {
    pageNumber.value = value;
    selected.value = [];
    void loadPosts();
  }
  mount(async () => {
    await Promise.all([loadFilterOptions(), loadPosts()]);
  });
  const bindings = {
    canViewContent,
    canCreateContent,
    canUpdateContent,
    canDeleteContent,
    canPublishContent,
    canRestoreContent,
    canViewUsers,
    canViewTerm,
    items,
    meta,
    counts,
    categoryOptions,
    tagOptions,
    authorOptions,
    q,
    tab,
    category,
    tag,
    author,
    sort,
    view,
    bulkAction,
    selected,
    perPage,
    loading,
    error,
    filterOpen,
    acting,
    pageNumber,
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
    categorySelectOptions,
    tagSelectOptions,
    authorSelectOptions,
    bulkSelectOptions,
    perPageSelectOptions,
    emptyTitle,
    emptyDescription,
    headerChecked,
  };
  return ($slots) => {
    const {
      canViewContent,
      canCreateContent,
      canUpdateContent,
      canDeleteContent,
      canPublishContent,
      canRestoreContent,
      canViewUsers,
      canViewTerm,
      items,
      meta,
      counts,
      categoryOptions,
      tagOptions,
      authorOptions,
      q,
      tab,
      category,
      tag,
      author,
      sort,
      view,
      bulkAction,
      selected,
      perPage,
      loading,
      error,
      filterOpen,
      acting,
      pageNumber,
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
      categorySelectOptions,
      tagSelectOptions,
      authorSelectOptions,
      bulkSelectOptions,
      perPageSelectOptions,
      emptyTitle,
      emptyDescription,
      headerChecked,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Posts" />
        <AppLayout>
          <div data-s207128455="" className="posts-page min-h-full text-[#171626]">
            {canViewContent ? (
              <main data-s207128455="" className="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-6 md:px-7">
                <section data-s207128455="" className="flex flex-wrap items-center justify-between gap-4">
                  <div data-s207128455="" className="flex items-center gap-4">
                    <span
                      data-s207128455=""
                      className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700"
                    >
                      <FileText className="size-[22px]" />
                    </span>
                    <div data-s207128455="">
                      <h1 data-s207128455="" className="text-[22px] font-bold leading-tight tracking-[-0.03em]">
                        Posts
                      </h1>
                      <p data-s207128455="" className="mt-1 text-[15px] text-[#55536a]">
                        Create, manage, and publish blog posts and articles on your website.
                      </p>
                    </div>
                  </div>
                  <div data-s207128455="" className="flex flex-wrap items-center gap-3">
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
                        <Link href={adminUrl("/content/create?type=post")}>
                          <span data-s207128455="" className="text-lg leading-none">
                            ＋
                          </span>
                          Create Post
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                </section>
                <nav
                  data-s207128455=""
                  className="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-[12px] border border-[#e3dfec]/75 bg-white p-0.5"
                >
                  {each(
                    [
                      { key: "all", label: "All Posts" },
                      { key: "published", label: "Published" },
                      { key: "draft", label: "Drafts" },
                      { key: "scheduled", label: "Scheduled" },
                      { key: "trash", label: "Trash" },
                    ],
                    (entry, __index) => (
                      <button
                        data-s207128455=""
                        key={entry.key}
                        className={cx(
                          "flex h-[38px] shrink-0 items-center gap-2 rounded-[9px] px-4 text-sm font-medium transition-colors",
                          cx(
                            tab === entry.key
                              ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                              : "text-slate-800 hover:bg-violet-50",
                          ),
                        )}
                        onClick={($event: any) => {
                          selectTab(entry.key as PostTab);
                        }}
                      >
                        {entry.label}
                        <span
                          data-s207128455=""
                          className={cx(
                            "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                            cx(tab === entry.key ? "bg-white/15 text-white" : "bg-[#f0eef5] text-slate-700"),
                          )}
                        >
                          {countFor(entry.key as PostTab)}
                        </span>
                      </button>
                    ),
                  )}
                </nav>
                <section data-s207128455="" className="flex flex-wrap items-center gap-3">
                  <label
                    data-s207128455=""
                    className="flex h-[42px] min-w-[230px] max-w-[342px] flex-1 items-center gap-2.5 rounded-[10px] border border-[#d9d5e7]/75 bg-white px-3.5 text-slate-500"
                  >
                    <Search className="size-[18px]" />
                    <input
                      data-s207128455=""
                      value={q ?? ""}
                      onChange={($event: any) => {
                        bindings.q.value = $event.target.value;
                      }}
                      placeholder="Search posts..."
                      aria-label="Search posts"
                      className="w-full border-0 bg-transparent p-0 text-sm text-slate-800 outline-none placeholder:text-slate-500 focus:ring-0"
                      onKeyDown={($event: any) => {
                        if ($event.key !== "Enter") return;
                        $event.preventDefault();
                        (applyFilters as Function)($event);
                      }}
                    />
                  </label>
                  <Select
                    modelValue={category}
                    onUpdateModelValue={($value: any) => {
                      bindings.category.value = $value;
                    }}
                    options={categorySelectOptions}
                    placeholder="All Categories"
                    aria-label="Filter by category"
                    className="min-w-[160px]"
                    onChange={onFilterSelect}
                  />
                  <Select
                    modelValue={tag}
                    onUpdateModelValue={($value: any) => {
                      bindings.tag.value = $value;
                    }}
                    options={tagSelectOptions}
                    placeholder="All Tags"
                    aria-label="Filter by tag"
                    className="min-w-[150px]"
                    onChange={onFilterSelect}
                  />
                  <Select
                    modelValue={author}
                    onUpdateModelValue={($value: any) => {
                      bindings.author.value = $value;
                    }}
                    options={authorSelectOptions}
                    placeholder="All Authors"
                    aria-label="Filter by author"
                    className="min-w-[160px]"
                    onChange={onFilterSelect}
                  />
                  <div data-s207128455="" className="ml-auto flex items-center gap-2">
                    <div
                      data-s207128455=""
                      className="flex h-[42px] items-center gap-1 rounded-[10px] border border-[#d9d5e7]/75 bg-white p-0.5"
                    >
                      <button
                        data-s207128455=""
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
                        data-s207128455=""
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
                      data-s207128455=""
                      className="basis-full rounded-xl border border-[#e5e1ed]/70 bg-white p-3 text-xs text-slate-600"
                    >
                      Choose a category, tag, or author to narrow the posts list. Search applies when you press
                      Enter.
                    </div>
                  ) : null}
                </section>
                {error ? (
                  <p
                    data-s207128455=""
                    className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900"
                  >
                    {error}{" "}
                    <button
                      data-s207128455=""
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
                  <ContentListSkeleton variant="posts" view={view} rows={perPage > 10 ? 8 : 6} />
                ) : rows.length === 0 ? (
                  <EmptyState
                    title={emptyTitle}
                    description={emptyDescription}
                    icon={
                      <>
                        <span
                          data-s207128455=""
                          className="flex size-14 items-center justify-center rounded-[15px] bg-[#f0e7ff] text-violet-700"
                        >
                          <FileText className="size-7" />
                        </span>
                      </>
                    }
                    action={
                      canCreateContent && tab !== "trash" ? (
                        <>
                          <Button
                            asChild
                            className="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                          >
                            <Link href={adminUrl("/content/create?type=post")}>
                              <span data-s207128455="" className="text-lg leading-none">
                                ＋
                              </span>
                              {" Create Post "}
                            </Link>
                          </Button>
                        </>
                      ) : null
                    }
                  />
                ) : view === "list" ? (
                  <section data-s207128455="" className="rounded-[13px] border border-[#e2dfeb]/70 bg-white">
                    <div data-s207128455="" className="overflow-x-auto rounded-[13px]">
                      <table
                        data-s207128455=""
                        className="w-full min-w-[1050px] table-fixed text-left text-[13px]"
                      >
                        <colgroup data-s207128455="">
                          <col data-s207128455="" className="w-12" />
                          <col data-s207128455="" className="w-[34%]" />
                          <col data-s207128455="" className="w-[10%]" />
                          <col data-s207128455="" className="w-[15%]" />
                          <col data-s207128455="" className="w-[12%]" />
                          <col data-s207128455="" className="w-[11%]" />
                          <col data-s207128455="" className="w-[12%]" />
                          <col data-s207128455="" className="w-14" />
                        </colgroup>
                        <thead
                          data-s207128455=""
                          className="h-[44px] border-b border-[#e8e5ef]/70 bg-[#fcfbfe] text-slate-800"
                        >
                          <tr data-s207128455="">
                            <th data-s207128455="" className="px-4">
                              <Checkbox
                                checked={headerChecked}
                                aria-label="Select all posts"
                                onUpdateChecked={setAllSelected}
                              />
                            </th>
                            <th data-s207128455="" className="px-3 font-semibold">
                              <button
                                data-s207128455=""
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
                            <th data-s207128455="" className="px-3 font-semibold">
                              Categories
                            </th>
                            <th data-s207128455="" className="px-3 font-semibold">
                              Tags
                            </th>
                            <th data-s207128455="" className="px-3 font-semibold">
                              Author
                            </th>
                            <th data-s207128455="" className="px-3 font-semibold">
                              Status
                            </th>
                            <th data-s207128455="" className="px-3 font-semibold">
                              <button
                                data-s207128455=""
                                type="button"
                                className="inline-flex items-center"
                                onClick={($event: any) => {
                                  toggleSort("published_at");
                                }}
                              >
                                {"Date "}
                                <ChevronsUpDown className="ml-1 inline size-3.5" />
                              </button>
                            </th>
                            <th data-s207128455="" />
                          </tr>
                        </thead>
                        <tbody data-s207128455="">
                          {each(rows, (row, __index) => (
                            <tr
                              data-s207128455=""
                              key={row.id}
                              className="h-[68px] border-b border-[#ebe9f1]/75 last:border-0 hover:bg-[#fcfbfe]"
                            >
                              <td data-s207128455="" className="px-4">
                                <Checkbox
                                  checked={isSelected(row.id)}
                                  aria-label={`Select ${row.title}`}
                                  onUpdateChecked={(value: boolean) => setSelected(row.id, value)}
                                />
                              </td>
                              <td data-s207128455="" className="px-3">
                                <div data-s207128455="" className="flex min-w-0 items-center gap-3">
                                  <div
                                    data-s207128455=""
                                    className={cx(
                                      "post-thumb flex h-[48px] w-[78px] shrink-0 items-center justify-center overflow-hidden rounded-[8px] bg-[#f3effa]",
                                      cx(`thumb-${row.tone}`),
                                    )}
                                  >
                                    {visibleThumbnail(row) ? (
                                      <img
                                        data-s207128455=""
                                        src={visibleThumbnail(row)}
                                        alt=""
                                        className="size-full object-cover"
                                        onError={($event: any) => {
                                          markThumbnailBroken(row.id);
                                        }}
                                      />
                                    ) : (
                                      <ImageIcon className="size-6 text-violet-400" />
                                    )}
                                  </div>
                                  <div data-s207128455="" className="min-w-0">
                                    {tab !== "trash" && canUpdateContent ? (
                                      <Link
                                        href={rowHref(row)}
                                        className="block truncate font-semibold text-[#171626] hover:text-violet-700"
                                      >
                                        {row.title}
                                      </Link>
                                    ) : (
                                      <span
                                        data-s207128455=""
                                        className="block truncate font-semibold text-[#171626]"
                                      >
                                        {row.title}
                                      </span>
                                    )}
                                    <p data-s207128455="" className="mt-0.5 truncate text-[12px] text-slate-600">
                                      {row.excerpt}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td data-s207128455="" className="px-3">
                                <span
                                  data-s207128455=""
                                  className="inline-flex max-w-full rounded-[8px] bg-[#f1e8ff] px-2.5 py-1.5 text-[12px] font-medium text-[#6423c5]"
                                >
                                  {row.category}
                                </span>
                              </td>
                              <td data-s207128455="" className="px-3">
                                <div data-s207128455="" className="flex items-center gap-1.5 overflow-hidden">
                                  {each(row.tags.slice(0, 2), (value, __index) => (
                                    <span
                                      data-s207128455=""
                                      key={value}
                                      className="max-w-[98px] truncate rounded-full bg-[#f1eff6] px-2 py-1 text-[11px] text-slate-800"
                                    >
                                      {value}
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td data-s207128455="" className="px-3">
                                <div data-s207128455="" className="flex min-w-0 items-center gap-2">
                                  <span
                                    data-s207128455=""
                                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#e9e3f6] text-[11px] font-bold text-[#5c397d]"
                                  >
                                    {rowAuthor(row).slice(0, 1)}
                                  </span>
                                  <span data-s207128455="" className="truncate">
                                    {rowAuthor(row)}
                                  </span>
                                </div>
                              </td>
                              <td data-s207128455="" className="px-3">
                                <span
                                  data-s207128455=""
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
                                    data-s207128455=""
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
                                  {statusLabel(row.status)}
                                </span>
                              </td>
                              <td data-s207128455="" className="whitespace-pre-line px-3 text-[12px] leading-5">
                                {rowDate(row).replace(" · ", "\n")}
                              </td>
                              <td data-s207128455="" className="px-3 pr-4 text-right">
                                <DropdownMenu modal={false}>
                                  <DropdownMenuTrigger asChild>
                                    <button
                                      data-s207128455=""
                                      type="button"
                                      className="inline-flex size-8 items-center justify-center rounded-md text-slate-600 hover:bg-violet-50"
                                      aria-label="Post actions"
                                    >
                                      <EllipsisVertical className="size-[18px]" />
                                    </button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent
                                    align="end"
                                    sideOffset={8}
                                    collisionPadding={16}
                                    className="z-50 min-w-40 rounded-[12px] border border-[#e5e1ed] bg-white p-1.5 shadow-[0_12px_32px_rgba(23,22,38,0.12)]"
                                  >
                                    {tab !== "trash" ? (
                                      <DropdownMenuItem
                                        asChild
                                        className="cursor-pointer rounded-[8px] px-3 py-2 text-xs focus:bg-violet-50"
                                      >
                                        <Link href={rowHref(row)}>
                                          {canUpdateContent ? "Edit post" : "View post"}
                                        </Link>
                                      </DropdownMenuItem>
                                    ) : null}
                                    {tab !== "trash" && row.status !== "published" && canPublishContent ? (
                                      <DropdownMenuItem
                                        className="cursor-pointer rounded-[8px] px-3 py-2 text-xs focus:bg-violet-50"
                                        onSelect={($event: any) => {
                                          requestPublish(row);
                                        }}
                                      >
                                        {" Publish "}
                                      </DropdownMenuItem>
                                    ) : null}
                                    {tab === "trash" && canRestoreContent ? (
                                      <DropdownMenuItem
                                        className="cursor-pointer rounded-[8px] px-3 py-2 text-xs focus:bg-violet-50"
                                        onSelect={($event: any) => {
                                          requestRestore(row);
                                        }}
                                      >
                                        {" Restore "}
                                      </DropdownMenuItem>
                                    ) : null}
                                    {tab !== "trash" && canDeleteContent ? (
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
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                ) : (
                  <section data-s207128455="" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {each(rows, (row, __index) => (
                      <article
                        data-s207128455=""
                        key={row.id}
                        className="overflow-hidden rounded-[13px] border border-[#e2dfeb]/70 bg-white"
                      >
                        <div
                          data-s207128455=""
                          className={cx(
                            "post-thumb flex h-36 items-center justify-center bg-[#f3effa]",
                            cx(`thumb-${row.tone}`),
                          )}
                        >
                          {visibleThumbnail(row) ? (
                            <img
                              data-s207128455=""
                              src={visibleThumbnail(row)}
                              alt=""
                              className="size-full object-cover"
                              onError={($event: any) => {
                                markThumbnailBroken(row.id);
                              }}
                            />
                          ) : (
                            <ImageIcon className="size-10 text-violet-400" />
                          )}
                        </div>
                        <div data-s207128455="" className="p-4">
                          <div data-s207128455="" className="flex items-start justify-between gap-3">
                            <div data-s207128455="">
                              {tab !== "trash" && canUpdateContent ? (
                                <Link href={rowHref(row)} className="font-semibold hover:text-violet-700">
                                  {row.title}
                                </Link>
                              ) : (
                                <p data-s207128455="" className="font-semibold">
                                  {row.title}
                                </p>
                              )}
                              <p data-s207128455="" className="mt-1 line-clamp-2 text-xs text-slate-600">
                                {row.excerpt}
                              </p>
                            </div>
                            <Checkbox
                              size="sm"
                              checked={isSelected(row.id)}
                              aria-label={`Select ${row.title}`}
                              onUpdateChecked={(value: boolean) => setSelected(row.id, value)}
                            />
                          </div>
                          <div data-s207128455="" className="mt-3 flex items-center justify-between">
                            <span
                              data-s207128455=""
                              className="rounded-md bg-violet-50 px-2 py-1 text-xs text-violet-700"
                            >
                              {row.category}
                            </span>
                            <span data-s207128455="" className="text-xs text-slate-500">
                              {statusLabel(row.status)}
                            </span>
                          </div>
                        </div>
                      </article>
                    ))}
                  </section>
                )}
                <footer data-s207128455="" className="flex flex-wrap items-center gap-3 pt-1">
                  <div data-s207128455="" className="flex items-center gap-3">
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
                    data-s207128455=""
                    className="ml-auto flex flex-wrap items-center justify-end gap-4 text-sm text-slate-700"
                  >
                    <span data-s207128455="">
                      {"Showing "}
                      {from}–{to}
                      {" of "}
                      {shownCount}
                      {" posts"}
                    </span>
                    <Select
                      modelValue={perPage}
                      options={perPageSelectOptions}
                      aria-label="Posts per page"
                      size="sm"
                      className="min-w-[130px]"
                      onChange={onPerPageChange}
                    />
                    <div
                      data-s207128455=""
                      className="flex h-[40px] items-center rounded-[10px] border border-[#d9d5e7]/75 bg-white px-1"
                    >
                      <button
                        data-s207128455=""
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
                          data-s207128455=""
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
                        <span data-s207128455="" className="px-1">
                          …
                        </span>
                      ) : null}
                      {showPageEllipsis ? (
                        <button
                          data-s207128455=""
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
                        data-s207128455=""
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
                data-s207128455=""
                className="m-6 rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900"
              >
                You do not have permission to view posts.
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
export default PostsManagement;
