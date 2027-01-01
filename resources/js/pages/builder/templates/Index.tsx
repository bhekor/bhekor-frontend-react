import { Checkbox } from "@/components/ui/checkbox/Checkbox";
import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Button } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import { collectPages } from "@/lib/collect-pages";
import { deleteThemeTemplate, listThemeTemplates } from "@/lib/theme-builder-api";
import { notifyApiError, toast } from "@core/notifications/index";
import { TEMPLATE_KINDS, type ThemeTemplate } from "@/types/theme-builder";
import { Head, Link } from "@inertiajs/react";

import {
  Archive,
  BarChart3,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Grid2X2,
  Image as ImagePlaceholder,
  Layers3,
  LayoutTemplate,
  List,
  Monitor,
  Plus,
  Search,
  Sparkles,
  Upload,
} from "lucide-react";
import { derived, mount, field, observe } from "@/model";

const Index = screen(function IndexController(ctx) {
  const { canViewTemplates, canCreateTemplates, canDeleteTemplates, canUpdateTemplates } = useCmsPermissions();
  const items = field<ThemeTemplate[]>([]);
  const loading = field(true);
  const forbidden = field(false);
  const error = field("");
  const actingId = field<string | null>(null);
  const q = field("");
  const kind = field("");
  const status = field("");
  const tab = field("all");
  const layout = field<"grid" | "list">("grid");
  const pageNo = field(1);
  const selected = field<string[]>([]);
  const bulkAction = field("");
  const pageKinds = ["homepage", "single", "archive", "category", "author", "search", "404"];
  function group(value: string | null) {
    if (pageKinds.includes(value ?? "")) return "pages";
    if (value === "header" || value === "footer") return "layouts";
    if (value === "section") return "sections";
    if (value === "block") return "blocks";
    return "other";
  }
  const counts = derived(() => {
    const totals = { all: items.value.length, pages: 0, layouts: 0, sections: 0, blocks: 0, other: 0 };
    for (const item of items.value) totals[group(item.template_kind)]++;
    return totals;
  });
  const shownItems = derived(() =>
    items.value.filter(
      (item) =>
        (tab.value === "all" || tab.value === group(item.template_kind)) &&
        (!kind.value || item.template_kind === kind.value) &&
        (!status.value || item.status === status.value) &&
        [item.title, item.description].some((text) =>
          (text ?? "").toLowerCase().includes(q.value.trim().toLowerCase()),
        ),
    ),
  );
  const pageCount = derived(() => Math.max(1, Math.ceil(shownItems.value.length / 8)));
  const pageNumbers = derived(() => {
    const start = Math.max(1, Math.min(pageNo.value - 2, pageCount.value - 4));
    return Array.from({ length: Math.min(pageCount.value, 5) }, (_, index) => start + index);
  });
  const pagedItems = derived(() => shownItems.value.slice((pageNo.value - 1) * 8, pageNo.value * 8));
  async function load() {
    if (!canViewTemplates.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = "";
    try {
      items.value = await collectPages((page) => listThemeTemplates({ page, per_page: 100 }));
      pageNo.value = Math.min(pageNo.value, pageCount.value);
      selected.value = [];
    } catch (err) {
      items.value = [];
      if (err instanceof ApiClientError && err.status === 403) forbidden.value = true;
      else error.value = err instanceof ApiClientError ? err.message : "Unable to load templates.";
    } finally {
      loading.value = false;
    }
  }
  async function removeMany(ids: string[]) {
    if (
      !canDeleteTemplates.value ||
      actingId.value ||
      !ids.length ||
      !confirm("Delete " + ids.length + " template(s) and their assignments?")
    )
      return;
    actingId.value = ids[0];
    try {
      for (const id of ids) await deleteThemeTemplate(id);
      toast.success(ids.length === 1 ? "Template deleted." : "Templates deleted.");
    } catch (err) {
      notifyApiError(err, { fallback: "Deletion stopped. Check the remaining templates." });
    } finally {
      await load();
      actingId.value = null;
      bulkAction.value = "";
    }
  }
  observe([q, kind, status, tab], () => (pageNo.value = 1));
  observe([pageNo, q, kind, status, tab, layout], () => {
    selected.value = [];
    bulkAction.value = "";
  });
  mount(load);
  function kindLabel(value: string | null | undefined) {
    return value === "section"
      ? "Section"
      : value === "block"
        ? "Block"
        : value === "layout"
          ? "Saved Layout"
          : (TEMPLATE_KINDS.find((item) => item.value === value)?.label ?? value ?? "Template");
  }
  function chooseTab(value: string) {
    tab.value = value;
    pageNo.value = 1;
  }
  function exportTemplates() {
    const blob = new Blob([JSON.stringify(shownItems.value, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "branble-template-summaries.json";
    a.click();
    URL.revokeObjectURL(url);
  }
  const bindings = {
    canViewTemplates,
    canCreateTemplates,
    canDeleteTemplates,
    canUpdateTemplates,
    items,
    loading,
    forbidden,
    error,
    actingId,
    q,
    kind,
    status,
    tab,
    layout,
    pageNo,
    selected,
    bulkAction,
    pageKinds,
    counts,
    shownItems,
    pageCount,
    pageNumbers,
    pagedItems,
  };
  return ($slots) => {
    const {
      canViewTemplates,
      canCreateTemplates,
      canDeleteTemplates,
      canUpdateTemplates,
      items,
      loading,
      forbidden,
      error,
      actingId,
      q,
      kind,
      status,
      tab,
      layout,
      pageNo,
      selected,
      bulkAction,
      pageKinds,
      counts,
      shownItems,
      pageCount,
      pageNumbers,
      pagedItems,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Templates" />
        <AppLayout>
          <div className="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main className="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-5 md:px-7">
              <section className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#f0e7ff] text-violet-700">
                    <Layers3 className="size-[22px]" />
                  </span>
                  <div>
                    <h1 className="text-[22px] font-extrabold leading-tight tracking-[-.03em]">Templates</h1>
                    <p className="mt-1 text-[14px]">
                      Create, manage and reuse page templates, sections, and layout blocks across your website.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  {canCreateTemplates ? (
                    <Button
                      asChild
                      variant="outline"
                      className="h-11 rounded-[10px] border-[#d9d5e7] bg-white px-5"
                    >
                      <Link href={adminUrl("/builder/template-library")}>
                        <Download />
                        Import from library
                      </Link>
                    </Button>
                  ) : null}
                  <Button
                    variant="outline"
                    className="h-11 rounded-[10px] border-[#d9d5e7] bg-white px-5"
                    disabled={!shownItems.length || loading}
                    onClick={exportTemplates}
                  >
                    <Upload className="mr-2 size-4" />
                    Export summaries
                  </Button>
                  {canCreateTemplates ? (
                    <Button
                      asChild
                      className="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5"
                    >
                      <Link href={adminUrl("/builder/templates/create")}>
                        <Plus className="mr-2 size-5" />
                        Create Template
                      </Link>
                    </Button>
                  ) : null}
                </div>
              </section>
              {error ? (
                <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>
              ) : null}
              {forbidden ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  {" You do not have permission to view Theme templates. "}
                </div>
              ) : (
                <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_310px]">
                  <section className="min-w-0">
                    <nav className="mb-5 flex w-fit max-w-full gap-1 overflow-x-auto rounded-[13px] border border-[#e3dfec] bg-white p-1">
                      {each(
                        [
                          { id: "all", label: "All Templates", count: counts.all },
                          { id: "pages", label: "Page Templates", count: counts.pages },
                          { id: "sections", label: "Sections", count: counts.sections },
                          { id: "blocks", label: "Blocks", count: counts.blocks },
                          { id: "layouts", label: "Saved Layouts", count: counts.layouts },
                        ],
                        (t, __index) => (
                          <button
                            key={t.id}
                            className={cx(
                              "flex h-10 shrink-0 items-center gap-2 rounded-[10px] px-4 text-[13px] font-semibold",
                              cx(
                                tab === t.id
                                  ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                                  : "hover:bg-violet-50",
                              ),
                            )}
                            onClick={($event: any) => {
                              chooseTab(t.id);
                            }}
                          >
                            {t.label}
                            <span
                              className={cx(
                                "rounded-full px-2 py-0.5 text-[11px]",
                                cx(tab === t.id ? "bg-white/20" : "bg-[#f0eef6]"),
                              )}
                            >
                              {t.count}
                            </span>
                          </button>
                        ),
                      )}
                    </nav>
                    <div className="mb-5 flex flex-wrap items-center gap-3">
                      <label className="relative w-full max-w-[290px]">
                        <Search className="absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-[#242039]" />
                        <input
                          value={q ?? ""}
                          onChange={($event: any) => {
                            bindings.q.value = $event.target.value;
                          }}
                          className="h-11 w-full rounded-[10px] border border-[#dfdbea] bg-white pl-11 pr-3 text-[13px] shadow-sm outline-none"
                          placeholder="Search templates..."
                        />
                      </label>
                      <label className="relative">
                        <select
                          value={kind ?? ""}
                          onChange={($event: any) => {
                            bindings.kind.value = $event.target.value;
                          }}
                          className="h-11 min-w-[150px] appearance-none rounded-[10px] border border-[#dfdbea] bg-white pl-3.5 pr-9 text-[13px] shadow-sm"
                        >
                          <option value="">All Types</option>
                          {each(TEMPLATE_KINDS, (k, __index) => (
                            <option key={k.value} value={k.value}>
                              {k.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2" />
                      </label>
                      <label className="relative">
                        <select
                          value={status ?? ""}
                          onChange={($event: any) => {
                            bindings.status.value = $event.target.value;
                          }}
                          className="h-11 min-w-[145px] appearance-none rounded-[10px] border border-[#dfdbea] bg-white pl-3.5 pr-9 text-[13px] shadow-sm"
                        >
                          <option value="">All Statuses</option>
                          <option value="draft">Draft</option>
                          <option value="published">Published</option>
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2" />
                      </label>
                      <div className="ml-auto inline-flex h-11 rounded-[10px] border border-[#dfdbea] bg-white p-1 shadow-sm">
                        <button
                          className={cx(
                            "grid w-12 place-items-center rounded-[8px]",
                            cx(layout === "grid" ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white" : ""),
                          )}
                          aria-label="Grid view"
                          onClick={($event: any) => {
                            bindings.layout.value = "grid";
                          }}
                        >
                          <Grid2X2 className="size-[18px]" />
                        </button>
                        <button
                          className={cx(
                            "grid w-12 place-items-center rounded-[8px]",
                            cx(layout === "list" ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white" : ""),
                          )}
                          aria-label="List view"
                          onClick={($event: any) => {
                            bindings.layout.value = "list";
                          }}
                        >
                          <List className="size-[18px]" />
                        </button>
                      </div>
                    </div>
                    {loading ? (
                      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                        {each(8, (n, __index) => (
                          <div key={n} className="h-[230px] animate-pulse rounded-[13px] bg-white" />
                        ))}
                      </div>
                    ) : !pagedItems.length && !error ? (
                      <div className="rounded-xl border bg-white p-6">
                        {items.length ? "No templates match your filters." : "No templates yet."}{" "}
                        {canCreateTemplates && !items.length ? (
                          <Link className="text-violet-700" href={adminUrl("/builder/templates/create")}>
                            Create a template
                          </Link>
                        ) : null}
                      </div>
                    ) : layout === "grid" ? (
                      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                        {each(pagedItems, (item, __index) => (
                          <article
                            key={item.id}
                            className={cx(
                              "group overflow-hidden rounded-[13px] border bg-white p-1.5 shadow-[0_2px_7px_rgba(42,33,72,.05)]",
                              cx(
                                selected.includes(item.id)
                                  ? "border-violet-500 ring-1 ring-violet-400"
                                  : "border-[#e5e2ed]",
                              ),
                            )}
                          >
                            <div className="relative grid h-[124px] place-items-center overflow-hidden rounded-[9px] bg-gradient-to-br from-[#f3ecff] via-[#e8e9ff] to-[#fbe8f0]">
                              <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_35%,rgba(154,104,255,.2),transparent_40%),linear-gradient(135deg,transparent_55%,rgba(126,81,210,.14))]" />
                              <ImagePlaceholder className="relative size-8 text-violet-400" />
                              {canDeleteTemplates ? (
                                <Checkbox
                                  className="absolute left-2.5 top-2.5 size-5"
                                  checked={selected.includes(item.id)}
                                  aria-label={`Select ${item.title}`}
                                  onChange={($event: any) => {
                                    selected.includes(item.id)
                                      ? (bindings.selected.value = selected.filter((id) => id !== item.id))
                                      : (bindings.selected.value = [...selected, item.id]);
                                  }}
                                />
                              ) : null}
                            </div>
                            <div className="px-2 pb-2 pt-2.5">
                              <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#f0e7ff] px-2.5 py-1 text-[10px] font-bold text-violet-800">
                                  <Layers3 className="size-3" />
                                  {kindLabel(item.template_kind)}
                                </span>
                                <details className="relative">
                                  <summary className="cursor-pointer list-none px-1 text-lg leading-none">
                                    ⋮
                                  </summary>
                                  <div className="absolute right-0 z-10 mt-1 w-32 rounded-lg border bg-white p-1 text-xs shadow-lg">
                                    <Link
                                      className="block rounded p-2 hover:bg-violet-50"
                                      href={adminUrl(`/builder/templates/${item.id}`)}
                                    >
                                      Manage
                                    </Link>
                                    {canDeleteTemplates ? (
                                      <button
                                        className="w-full rounded p-2 text-left hover:bg-violet-50"
                                        onClick={($event: any) => {
                                          removeMany([item.id]);
                                        }}
                                      >
                                        {" Delete "}
                                      </button>
                                    ) : null}
                                  </div>
                                </details>
                              </div>
                              <Link
                                href={adminUrl(`/builder/templates/${item.id}`)}
                                className="mt-2 block truncate text-[14px] font-extrabold hover:text-violet-700"
                              >
                                {item.title}
                              </Link>
                              <p className="mt-0.5 truncate text-[11px] text-[#343248]">
                                {item.description || "Reusable design template."}
                              </p>
                              <div className="mt-2 flex gap-1.5">
                                {canUpdateTemplates ? (
                                  <Button asChild variant="outline" className="h-7 rounded-md px-2 text-[10px]">
                                    <Link href={adminUrl(`/builder/${item.id}/edit`)}>Edit</Link>
                                  </Button>
                                ) : null}
                                <span className="ml-auto text-[10px] text-slate-500">{item.status}</span>
                              </div>
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {each(pagedItems, (item, __index) => (
                          <article
                            key={item.id}
                            className="flex items-center gap-4 rounded-xl border border-[#e5e1ed] bg-white p-3"
                          >
                            <div className="grid size-16 place-items-center rounded-lg bg-[#f1eaff]">
                              <ImagePlaceholder className="size-6 text-violet-400" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <b>{item.title}</b>
                              <p className="truncate text-sm text-muted-foreground">{item.description}</p>
                            </div>
                            <span>{kindLabel(item.template_kind)}</span>
                            <Button variant="outline" asChild>
                              <Link href={adminUrl(`/builder/templates/${item.id}`)}>Manage</Link>
                            </Button>
                          </article>
                        ))}
                      </div>
                    )}
                    <footer className="mt-5 flex flex-wrap items-center justify-between gap-3 text-[13px]">
                      {canDeleteTemplates && layout === "grid" ? (
                        <div className="flex items-center gap-2">
                          <select
                            value={bulkAction ?? ""}
                            onChange={($event: any) => {
                              bindings.bulkAction.value = $event.target.value;
                            }}
                            className="h-10 rounded-[9px] border border-[#ded9eb] bg-white px-3"
                          >
                            <option value="">Bulk Actions</option>
                            <option value="delete">Delete selected</option>
                          </select>
                          <Button
                            variant="outline"
                            className="h-10 rounded-[9px] border-violet-400 text-violet-800"
                            disabled={!selected.length || !bulkAction || !!actingId}
                            onClick={($event: any) => {
                              removeMany(selected);
                            }}
                          >
                            Apply
                          </Button>
                        </div>
                      ) : null}
                      <span>
                        {"Showing "}
                        {shownItems.length ? (pageNo - 1) * 8 + 1 : 0}–
                        {Math.min((pageNo - 1) * 8 + pagedItems.length, shownItems.length)}
                        {" of "}
                        {shownItems.length}
                        {" templates"}
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-9"
                          aria-label="Previous page"
                          disabled={pageNo <= 1}
                          onClick={($event: any) => {
                            bindings.pageNo.value = Math.max(1, pageNo - 1);
                          }}
                        >
                          <ChevronLeft className="size-4" />
                        </Button>
                        {each(pageNumbers, (n, __index) => (
                          <Button
                            key={n}
                            size="icon"
                            className={cx("size-9", cx(pageNo === n ? "bg-violet-700 text-white" : ""))}
                            variant="outline"
                            onClick={($event: any) => {
                              bindings.pageNo.value = n;
                            }}
                          >
                            {n}
                          </Button>
                        ))}
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-9"
                          aria-label="Next page"
                          disabled={pageNo >= pageCount}
                          onClick={($event: any) => {
                            bindings.pageNo.value = Math.min(pageCount, pageNo + 1);
                          }}
                        >
                          <ChevronRight className="size-4" />
                        </Button>
                      </div>
                    </footer>
                  </section>
                  <aside className="space-y-3">
                    <section className="rounded-[14px] border border-[#e5e2ed] bg-white p-4 shadow-sm">
                      <h2 className="flex items-center gap-3 text-[17px] font-extrabold">
                        <span className="grid size-9 place-items-center rounded-lg bg-[#f0e7ff] text-violet-700">
                          <Layers3 className="size-5" />
                        </span>
                        {"Template Library "}
                      </h2>
                      <p className="mt-3 text-[14px] leading-[22px]">
                        {
                          " Templates help you save time by reusing layouts, sections, and design blocks across your website. "
                        }
                      </p>
                    </section>
                    <section className="rounded-[14px] border border-[#e5e2ed] bg-white p-3 shadow-sm">
                      <h2 className="mb-2 flex items-center gap-3 text-[16px] font-extrabold">
                        <span className="grid size-8 place-items-center rounded-lg bg-[#f0e7ff] text-violet-700">
                          <Sparkles className="size-5" />
                        </span>
                        {"Quick Actions "}
                      </h2>
                      <div className="divide-y divide-[#eeeaf4]">
                        {canCreateTemplates ? (
                          <Link href={adminUrl("/builder/templates/create")}>Create template</Link>
                        ) : null}
                        <Link href={adminUrl("/builder/template-library")}>Browse template library</Link>
                      </div>
                    </section>
                    <section className="rounded-[14px] border border-[#e5e2ed] bg-white p-4 shadow-sm">
                      <h2 className="mb-2 flex items-center gap-3 text-[16px] font-extrabold">
                        <BarChart3 className="size-5 text-violet-700" />
                        {"Template Types "}
                      </h2>
                      {each(
                        [
                          { label: "Page Templates", count: counts.pages, icon: LayoutTemplate },
                          { label: "Sections", count: counts.sections, icon: Archive },
                          { label: "Blocks", count: counts.blocks, icon: Monitor },
                          { label: "Saved Layouts", count: counts.layouts, icon: Grid2X2 },
                        ],
                        (row, __index) => (
                          <div key={row.label} className="flex h-9 items-center gap-3 text-[13px] font-semibold">
                            <Dynamic as={row.icon} className="size-[18px] text-[#39354e]" />
                            <span className="flex-1">{row.label}</span>
                            <span className="rounded-full bg-[#f0eef6] px-2.5 py-0.5 text-[11px]">
                              {row.count}
                            </span>
                          </div>
                        ),
                      )}
                    </section>
                  </aside>
                </div>
              )}
            </main>
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Index;
