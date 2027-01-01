import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import ContentStatusLabel from "@/components/content/ContentStatusLabel";
import PagesManagement from "@/components/content/PagesManagement";
import PostsManagement from "@/components/content/PostsManagement";
import { Button } from "@/components/controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/controls";
import { Input } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import {
  deleteContent,
  listContents,
  listContentTypes,
  publishContent,
  submitContentForReview,
} from "@/lib/content-api";
import { formatDateTime } from "@/lib/datetime";
import { notifyApiError, toast } from "@core/notifications/index";
import type { SharedData } from "@/types";
import type { ContentItem, ContentStatus, ContentType, PaginationMeta } from "@/types/content";
import { Head, Link } from "@inertiajs/react";
import { pageData } from "@/model";

import {
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  FileText,
  Layers,
  Newspaper,
  Plus,
  Search,
  Trash2,
  UserRound,
} from "lucide-react";
import { derived, mount, field, observe } from "@/model";
import "./Index.css";

const Index = screen(function IndexController(ctx) {
  const pageState = pageData<SharedData>();
  const {
    canViewContent,
    canCreateContent,
    canUpdateContent,
    canDeleteContent,
    canPublishContent,
    canSubmitContentForReview,
  } = useCmsPermissions();
  const types = field<ContentType[]>([]);
  const items = field<ContentItem[]>([]);
  const meta = field<PaginationMeta & { status_counts?: Record<string, number> }>({
    page: 1,
    per_page: 20,
    total: 0,
    total_pages: 1,
  });
  const statusCounts = field<Record<string, number>>({});
  const loading = field(true);
  const actingId = field<string | null>(null);
  const error = field<string | null>(null);
  const forbidden = field(false);
  const q = field("");
  const status = field<ContentStatus | "">("");
  const contentType = field("");
  const sort = field("-updated_at");
  const page = field(1);
  const authUser = derived(() => pageState.props.auth?.user);
  const pageTitle = derived(() => {
    if (!contentType.value) {
      return "All Content";
    }
    return types.value.find((type) => type.key === contentType.value)?.name ?? contentType.value;
  });
  const isPostsPage = derived(() => contentType.value === "post");
  const isPagesPage = derived(() => contentType.value === "page");
  const pageDescription = derived(() => {
    if (!contentType.value) {
      return "Browse and manage posts, pages, and other registered content types.";
    }
    return `Manage ${pageTitle.value.toLowerCase()} content.`;
  });
  function readQueryFromUrl() {
    const params = new URLSearchParams(window.location.search);
    contentType.value = params.get("type") ?? "";
    status.value = filters.find(([key]) => key === params.get("status"))?.[0] ?? "";
    q.value = params.get("q") ?? "";
    sort.value = params.get("sort") ?? "-updated_at";
    page.value = Number(params.get("page") || 1) || 1;
  }
  function syncUrl() {
    const params = new URLSearchParams();
    if (contentType.value) {
      params.set("type", contentType.value);
    }
    if (status.value) {
      params.set("status", status.value);
    }
    if (q.value) {
      params.set("q", q.value);
    }
    if (sort.value && sort.value !== "-updated_at") {
      params.set("sort", sort.value);
    }
    if (page.value > 1) {
      params.set("page", String(page.value));
    }
    const query = params.toString();
    const next = query ? adminUrl(`/content?${query}`) : adminUrl("/content");
    window.history.replaceState(window.history.state, "", next);
  }
  async function loadTypes() {
    try {
      types.value = await listContentTypes();
    } catch {
      // Listing can still work without type labels.
    }
  }
  let requestId = 0;
  async function loadContents() {
    if (!canViewContent.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }

    const current = ++requestId;
    loading.value = true;
    syncUrl();
    error.value = null;
    forbidden.value = false;

    try {
      const result = await listContents({
        page: page.value,
        per_page: 20,
        content_type: contentType.value || undefined,
        status: status.value || undefined,
        author: authorFilter.value || undefined,
        q: q.value || undefined,
        sort: sort.value || undefined,
        include_counts: 1,
      });
      if (current !== requestId) return;
      items.value = result.items;
      meta.value = result.meta;
      statusCounts.value = (result.meta as { status_counts?: Record<string, number> }).status_counts ?? {};
    } catch (err) {
      if (current !== requestId) return;
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load content.";
      }
      items.value = [];
    } finally {
      if (current === requestId) loading.value = false;
    }
  }
  function applyFilters() {
    page.value = 1;
    void loadContents();
  }
  function typeLabel(key: string) {
    return types.value.find((type) => type.key === key)?.name ?? key;
  }
  async function onPublish(item: ContentItem) {
    if (!canPublishContent.value) {
      return;
    }
    if (!window.confirm(`Publish “${item.title}” immediately?`)) {
      return;
    }
    actingId.value = item.id;
    try {
      const updated = await publishContent(item.id);
      items.value = items.value.map((row) => (row.id === item.id ? { ...row, ...updated } : row));
      toast.success(`“${item.title}” published.`);
      await loadContents();
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Publish failed.";
      notifyApiError(err, { fallback: "Publish failed.", dedupeKey: "content-publish" });
    } finally {
      actingId.value = null;
    }
  }
  async function onSubmitForReview(item: ContentItem) {
    if (!canSubmitContentForReview.value) {
      return;
    }
    actingId.value = item.id;
    try {
      const updated = await submitContentForReview(item.id);
      items.value = items.value.map((row) => (row.id === item.id ? { ...row, ...updated } : row));
      toast.success(`“${item.title}” submitted for review.`);
      await loadContents();
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Submit for review failed.";
      notifyApiError(err, { fallback: "Submit for review failed.", dedupeKey: "content-review" });
    } finally {
      actingId.value = null;
    }
  }
  const authorFilter = field("");
  const filters = [
    ["", "All"],
    ["published", "Published"],
    ["draft", "Drafts"],
    ["pending_review", "Pending review"],
    ["scheduled", "Scheduled"],
    ["archived", "Archived"],
  ] as const;
  const filtered = derived(() => Boolean(q.value || authorFilter.value || status.value || contentType.value));
  function clearFilters() {
    q.value = authorFilter.value = status.value = contentType.value = "";
    applyFilters();
  }
  async function onDelete(item: ContentItem) {
    if (!canDeleteContent.value) {
      return;
    }
    if (!window.confirm(`Delete “${item.title}”? This soft-deletes the content.`)) {
      return;
    }
    actingId.value = item.id;
    try {
      await deleteContent(item.id);
      toast.success(`“${item.title}” moved to trash.`);
      await loadContents();
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Delete failed.";
      notifyApiError(err, { fallback: "Delete failed.", dedupeKey: "content-delete-index" });
    } finally {
      actingId.value = null;
    }
  }
  function createHref() {
    return contentType.value
      ? adminUrl(`/content/create?type=${encodeURIComponent(contentType.value)}`)
      : adminUrl("/content/create");
  }
  mount(async () => {
    readQueryFromUrl();
    await loadTypes();
    if (!isPostsPage.value && !isPagesPage.value) await loadContents();
  });
  observe(
    () => pageState.url,
    () => {
      readQueryFromUrl();
      if (!isPostsPage.value && !isPagesPage.value) void loadContents();
    },
  );
  const bindings = {
    pageState,
    canViewContent,
    canCreateContent,
    canUpdateContent,
    canDeleteContent,
    canPublishContent,
    canSubmitContentForReview,
    types,
    items,
    meta,
    statusCounts,
    loading,
    actingId,
    error,
    forbidden,
    q,
    status,
    contentType,
    sort,
    page,
    authUser,
    pageTitle,
    isPostsPage,
    isPagesPage,
    pageDescription,
    requestId,
    authorFilter,
    filters,
    filtered,
  };
  return ($slots) => {
    const {
      pageState,
      canViewContent,
      canCreateContent,
      canUpdateContent,
      canDeleteContent,
      canPublishContent,
      canSubmitContentForReview,
      types,
      items,
      meta,
      statusCounts,
      loading,
      actingId,
      error,
      forbidden,
      q,
      status,
      contentType,
      sort,
      page,
      authUser,
      pageTitle,
      isPostsPage,
      isPagesPage,
      pageDescription,
      requestId,
      authorFilter,
      filters,
      filtered,
    } = viewValues(bindings);
    return (
      <>
        {isPagesPage ? (
          <PagesManagement />
        ) : isPostsPage ? (
          <PostsManagement />
        ) : (
          <>
            <Head title={pageTitle} />
            <AppLayout>
              <main
                data-sfc2babec1=""
                className="content-library mx-auto w-full max-w-[1700px] space-y-5 px-4 py-6 md:px-7"
              >
                <header data-sfc2babec1="" className="flex flex-wrap items-center justify-between gap-4">
                  <div data-sfc2babec1="" className="flex items-center gap-4">
                    <span
                      data-sfc2babec1=""
                      className="grid size-11 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700"
                    >
                      <Layers className="size-6" />
                    </span>
                    <div data-sfc2babec1="">
                      <h1 data-sfc2babec1="" className="text-[22px] font-bold tracking-tight">
                        {pageTitle}
                      </h1>
                      <p data-sfc2babec1="" className="text-sm text-muted-foreground">
                        {pageDescription}
                      </p>
                    </div>
                  </div>
                  {canCreateContent ? (
                    <Button asChild className="rounded-lg bg-violet-600 text-white hover:bg-violet-700">
                      <Link href={createHref()}>
                        <Plus />
                        Create content
                      </Link>
                    </Button>
                  ) : null}
                </header>
                {forbidden ? (
                  <p data-sfc2babec1="" role="alert" className="rounded-xl border p-6 text-sm">
                    You need content.view permission to view this list.
                  </p>
                ) : (
                  <section data-sfc2babec1="" className="overflow-hidden rounded-2xl border bg-card shadow-sm">
                    <div
                      data-sfc2babec1=""
                      className="flex gap-5 overflow-x-auto border-b px-5"
                      aria-label="Filter by status"
                      role="group"
                    >
                      {each(filters, ([key, label]) => (
                        <button
                          data-sfc2babec1=""
                          key={key}
                          className={cx(
                            "flex shrink-0 items-center gap-2 border-b-2 py-4 text-sm font-medium transition-colors hover:text-violet-500",
                            cx(
                              status === key
                                ? "border-violet-600 text-violet-600 dark:text-violet-400"
                                : "border-transparent text-muted-foreground",
                            ),
                          )}
                          aria-pressed={status === key}
                          onClick={($event: any) => {
                            bindings.status.value = key;
                            applyFilters();
                          }}
                        >
                          {label}{" "}
                          {!q && !authorFilter && statusCounts[key || "all"] != null ? (
                            <span
                              data-sfc2babec1=""
                              className={cx(
                                "rounded-md px-1.5 text-xs tabular-nums leading-5",
                                cx(status === key ? "bg-violet-500/10" : "bg-muted"),
                              )}
                            >
                              {statusCounts[key || "all"]}
                            </span>
                          ) : null}
                        </button>
                      ))}
                    </div>
                    <form
                      data-sfc2babec1=""
                      className="flex flex-wrap items-center gap-3 p-4"
                      onSubmit={($event: any) => {
                        $event.preventDefault();
                        (applyFilters as Function)($event);
                      }}
                    >
                      <div data-sfc2babec1="" className="relative min-w-0 flex-[1_1_240px]">
                        <Input
                          modelValue={q}
                          onUpdateModelValue={($value: any) => {
                            bindings.q.value = $value;
                          }}
                          type="search"
                          className="rounded-lg pl-10"
                          aria-label="Search by title or slug"
                          placeholder="Search by title or slug"
                          onSearch={($event: any) => {
                            !q && applyFilters();
                          }}
                        />
                        <button
                          data-sfc2babec1=""
                          className="absolute inset-y-0 left-0 grid w-10 place-items-center text-muted-foreground hover:text-violet-600"
                          aria-label="Search"
                        >
                          <Search className="size-4" />
                        </button>
                      </div>
                      <select
                        data-sfc2babec1=""
                        value={contentType ?? ""}
                        onChange={(arg: any) => {
                          (($event: any) => {
                            bindings.contentType.value = $event.target.value;
                          })(arg);
                          (applyFilters as Function)(arg);
                        }}
                        aria-label="Content type"
                        className="h-9 max-w-full rounded-lg border bg-background px-3 text-sm"
                      >
                        <option data-sfc2babec1="" value="">
                          All types
                        </option>
                        {each(types, (type, __index) => (
                          <option data-sfc2babec1="" key={type.key} value={type.key}>
                            {type.name}
                          </option>
                        ))}
                      </select>
                      <select
                        data-sfc2babec1=""
                        value={sort ?? ""}
                        onChange={(arg: any) => {
                          (($event: any) => {
                            bindings.sort.value = $event.target.value;
                          })(arg);
                          (applyFilters as Function)(arg);
                        }}
                        aria-label="Sort by"
                        className="h-9 rounded-lg border bg-background px-3 text-sm"
                      >
                        <option data-sfc2babec1="" value="-updated_at">
                          Last updated
                        </option>
                        <option data-sfc2babec1="" value="-created_at">
                          Newest created
                        </option>
                        <option data-sfc2babec1="" value="title">
                          Title A–Z
                        </option>
                        <option data-sfc2babec1="" value="-title">
                          Title Z–A
                        </option>
                        <option data-sfc2babec1="" value="-published_at">
                          Published date
                        </option>
                      </select>
                      {authUser?.public_id ? (
                        <Button
                          type="button"
                          variant="outline"
                          aria-pressed={!!authorFilter}
                          className="rounded-lg aria-pressed:border-violet-400 aria-pressed:bg-violet-500/10"
                          onClick={($event: any) => {
                            bindings.authorFilter.value = authorFilter ? "" : (authUser?.public_id ?? "");
                            applyFilters();
                          }}
                        >
                          <UserRound />
                          My content
                        </Button>
                      ) : null}
                      {filtered ? (
                        <Button type="button" variant="ghost" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : null}
                    </form>
                    {error ? (
                      <p data-sfc2babec1="" role="alert" className="p-5 text-sm text-destructive">
                        {error}{" "}
                        <Button variant="outline" onClick={loadContents}>
                          Retry
                        </Button>
                      </p>
                    ) : null}
                    {loading ? (
                      <div data-sfc2babec1="" role="status" aria-label="Loading content" className="space-y-3 p-5">
                        {each(5, (i, __index) => (
                          <Skeleton key={i} className="h-12" />
                        ))}
                      </div>
                    ) : !items.length && !error ? (
                      <div data-sfc2babec1="" className="grid justify-items-center gap-3 border-t py-16">
                        <Layers className="size-8 text-violet-500" />
                        <p data-sfc2babec1="" className="font-semibold">
                          {filtered ? "No matching content" : "No content yet"}
                        </p>
                        {filtered ? (
                          <Button variant="outline" onClick={clearFilters}>
                            Clear filters
                          </Button>
                        ) : canCreateContent ? (
                          <Button asChild>
                            <Link href={createHref()}>Create content</Link>
                          </Button>
                        ) : null}
                      </div>
                    ) : items.length ? (
                      <div data-sfc2babec1="" className="content-list">
                        <div
                          data-sfc2babec1=""
                          className="list-heading content-row hidden border-y bg-muted/50 px-5 py-3 text-xs font-semibold text-muted-foreground"
                        >
                          <span data-sfc2babec1="">Title</span>
                          <span data-sfc2babec1="">Status</span>
                          <span data-sfc2babec1="">Author</span>
                          <span data-sfc2babec1="">Updated</span>
                          <span data-sfc2babec1="" className="sr-only">
                            Actions
                          </span>
                        </div>
                        <ul data-sfc2babec1="" className="divide-y">
                          {each(items, (item, __index) => (
                            <li
                              data-sfc2babec1=""
                              key={item.id}
                              className="content-row relative grid items-center gap-y-2 px-5 py-4 text-sm hover:bg-violet-500/[0.035]"
                            >
                              <div data-sfc2babec1="" className="row-title flex min-w-0 items-center gap-3 pr-10">
                                <span
                                  data-sfc2babec1=""
                                  className={cx(
                                    "grid size-10 shrink-0 place-items-center rounded-xl",
                                    cx(
                                      item.content_type === "post"
                                        ? "bg-violet-500/10 text-violet-500"
                                        : "bg-sky-500/10 text-sky-600",
                                    ),
                                  )}
                                >
                                  <Dynamic
                                    as={item.content_type === "post" ? Newspaper : FileText}
                                    className="size-5"
                                  />
                                </span>
                                <div data-sfc2babec1="" className="min-w-0">
                                  <Link
                                    href={adminUrl(`/content/${item.id}/edit`)}
                                    className="block truncate font-semibold hover:text-violet-600"
                                    title={item.title}
                                  >
                                    {item.title || "Untitled"}
                                  </Link>
                                  <p data-sfc2babec1="" className="mt-1 truncate text-xs text-muted-foreground">
                                    {typeLabel(item.content_type)}
                                    {" · "}
                                    {item.slug}
                                  </p>
                                </div>
                              </div>
                              <div data-sfc2babec1="">
                                <span
                                  data-sfc2babec1=""
                                  className={
                                    "inline-flex items-center gap-2 rounded-full bg-muted px-2.5 py-1 [&>span]:text-xs"
                                  }
                                >
                                  <span
                                    data-sfc2babec1=""
                                    className={cx(
                                      "size-1.5 rounded-full",
                                      cx(
                                        item.status === "published"
                                          ? "bg-emerald-500"
                                          : item.status === "pending_review"
                                            ? "bg-sky-500"
                                            : item.status === "scheduled"
                                              ? "bg-amber-500"
                                              : "bg-slate-400",
                                      ),
                                    )}
                                  />
                                  <ContentStatusLabel status={item.status} />
                                </span>
                              </div>
                              <div data-sfc2babec1="" className="truncate pr-3">
                                <span data-sfc2babec1="" className="mobile-label">
                                  {"By "}
                                </span>
                                {item.author?.name ?? "—"}
                              </div>
                              <div data-sfc2babec1="" className="text-xs text-muted-foreground">
                                <span data-sfc2babec1="" className="mobile-label">
                                  {"Updated "}
                                </span>
                                {formatDateTime(item.updated_at)}{" "}
                                {item.published_at ? (
                                  <p data-sfc2babec1="" className="mt-1">
                                    {"Published "}
                                    {formatDateTime(item.published_at)}
                                  </p>
                                ) : null}
                              </div>
                              <div data-sfc2babec1="" className="row-actions absolute right-4 top-4">
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      aria-label={"Actions for " + item.title}
                                      disabled={actingId === item.id}
                                    >
                                      <Ellipsis />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem asChild>
                                      <Link href={adminUrl(`/content/${item.id}/edit`)}>
                                        {canUpdateContent ? "Edit" : "View"}
                                      </Link>
                                    </DropdownMenuItem>
                                    {canSubmitContentForReview && item.status === "draft" ? (
                                      <DropdownMenuItem
                                        onSelect={($event: any) => {
                                          onSubmitForReview(item);
                                        }}
                                      >
                                        Submit for review
                                      </DropdownMenuItem>
                                    ) : null}
                                    {canPublishContent &&
                                    ["draft", "pending_review", "scheduled"].includes(item.status) ? (
                                      <DropdownMenuItem
                                        onSelect={($event: any) => {
                                          onPublish(item);
                                        }}
                                      >
                                        Publish
                                      </DropdownMenuItem>
                                    ) : null}
                                    {canDeleteContent ? (
                                      <DropdownMenuItem
                                        className="text-destructive"
                                        onSelect={($event: any) => {
                                          onDelete(item);
                                        }}
                                      >
                                        <Trash2 />
                                        Move to trash
                                      </DropdownMenuItem>
                                    ) : null}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {!loading && items.length ? (
                      <footer
                        data-sfc2babec1=""
                        className="flex flex-wrap items-center justify-between gap-3 border-t p-4"
                      >
                        <p data-sfc2babec1="" className="text-sm text-muted-foreground">
                          {"Page "}
                          {meta.page}
                          {" of "}
                          {meta.total_pages}
                          {" · "}
                          {meta.total}
                          {" items"}
                        </p>
                        <div data-sfc2babec1="" className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={meta.page <= 1}
                            onClick={($event: any) => {
                              bindings.page.value = meta.page - 1;
                              loadContents();
                            }}
                          >
                            <ChevronLeft className="size-4" />
                            {" Previous "}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={meta.page >= meta.total_pages}
                            onClick={($event: any) => {
                              bindings.page.value = meta.page + 1;
                              loadContents();
                            }}
                          >
                            {" Next "}
                            <ChevronRight className="size-4" />
                          </Button>
                        </div>
                      </footer>
                    ) : null}
                  </section>
                )}
              </main>
            </AppLayout>
          </>
        )}
      </>
    );
  };
});
export default Index;
