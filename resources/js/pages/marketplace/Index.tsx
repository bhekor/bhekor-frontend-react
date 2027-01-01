import { Checkbox } from "@/components/ui/checkbox/Checkbox";
import { screen, viewValues, each, toggleValue, checkedValue, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Button } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import { listMarketplaceCategories, listMarketplacePackages } from "@/lib/marketplace-api";
import { notifyApiError } from "@core/notifications/index";
import type { MarketplaceCategory, MarketplacePackage } from "@/types/marketplace";
import { Head, Link } from "@inertiajs/react";
import { pageData } from "@/model";

import { Boxes, Layers3, LayoutGrid, Monitor, Puzzle, Store, Upload } from "lucide-react";
import { mount, field, observe } from "@/model";

const Index = screen(function IndexController(ctx) {
  const { canViewMarketplace, canManageMarketplace } = useCmsPermissions();
  const items = field<MarketplacePackage[]>([]);
  const categories = field<MarketplaceCategory[]>([]);
  const loading = field(true);
  const forbidden = field(false);
  const error = field("");
  const search = field("");
  const typeFilter = field("");
  const categoryFilter = field("");
  const featuredOnly = field(false);
  const categoryNav = [
    { key: "", name: "Explore", icon: Store },
    { key: "theme", name: "Themes", icon: Layers3 },
    { key: "starter_site", name: "Starter Websites", icon: Monitor },
    { key: "template", name: "Templates", icon: LayoutGrid },
    { key: "widget", name: "Widgets", icon: Boxes },
    { key: "extension", name: "Plugins", icon: Puzzle },
    { key: "component", name: "Components", icon: Boxes },
  ];
  const page = field(1),
    pages = field(1),
    total = field(0);
  const initialType = new URLSearchParams(pageData().url.split("?")[1]).get("type");
  typeFilter.value = categoryNav.find((tab) => tab.key === initialType)?.key ?? "";
  function selectCategory(type: string) {
    typeFilter.value = type;
  }
  let request = 0;
  async function load() {
    if (!canViewMarketplace.value || forbidden.value) return;
    const current = ++request;
    loading.value = true;
    error.value = "";
    try {
      const result = await listMarketplacePackages({
        page: page.value,
        perPage: 24,
        q: search.value.trim() || undefined,
        type: typeFilter.value || undefined,
        category: categoryFilter.value || undefined,
        featured: featuredOnly.value || undefined,
      });
      if (current !== request) return;
      items.value = result.items;
      pages.value = result.meta.total_pages;
      total.value = result.meta.total;
    } catch (err) {
      if (current !== request) return;
      if (err instanceof ApiClientError && err.status === 403) forbidden.value = true;
      else error.value = err instanceof ApiClientError ? err.message : "Unable to load marketplace.";
    } finally {
      if (current === request) loading.value = false;
    }
  }
  function navigate(n: number) {
    page.value = n;
    void load();
  }
  observe([typeFilter, search, categoryFilter, featuredOnly], () => navigate(1));
  mount(() => {
    if (!canViewMarketplace.value) {
      forbidden.value = true;
      return;
    }
    void load();
    listMarketplaceCategories()
      .then((result) => (categories.value = result))
      .catch((err) => notifyApiError(err, { fallback: "Unable to load categories." }));
  });
  const bindings = {
    canViewMarketplace,
    canManageMarketplace,
    items,
    categories,
    loading,
    forbidden,
    error,
    search,
    typeFilter,
    categoryFilter,
    featuredOnly,
    categoryNav,
    page,
    pages,
    total,
    initialType,
    request,
  };
  return ($slots) => {
    const {
      canViewMarketplace,
      canManageMarketplace,
      items,
      categories,
      loading,
      forbidden,
      error,
      search,
      typeFilter,
      categoryFilter,
      featuredOnly,
      categoryNav,
      page,
      pages,
      total,
      initialType,
      request,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Marketplace" />
        <AppLayout>
          <div className="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main className="mx-auto max-w-[1700px] space-y-4 px-5 pb-7 pt-5 md:px-7">
              <section className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700">
                    <Store className="size-[22px]" />
                  </span>
                  <div>
                    <h1 className="text-[22px] font-extrabold leading-tight tracking-[-0.03em] text-[#101126]">
                      Marketplace
                    </h1>
                    <p className="mt-1 text-[14px] text-[#25243e]">
                      {
                        " Discover, install, and manage themes, starter websites, templates, widgets, and plugins for Branble CMS. "
                      }
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {canManageMarketplace ? (
                    <Button
                      asChild
                      className="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px] font-semibold text-white shadow-none hover:from-[#9748f5] hover:to-[#7125e4]"
                    >
                      <Link href={adminUrl("/marketplace/manage/create")}>
                        <Upload className="size-4" />
                        Submit Item
                      </Link>
                    </Button>
                  ) : null}
                </div>
              </section>
              <input
                value={search ?? ""}
                onChange={($event: any) => {
                  bindings.search.value = $event.target.value;
                }}
                type="search"
                aria-label="Search Marketplace"
                placeholder="Search Marketplace..."
                className="h-10 w-full max-w-xl rounded-[10px] border border-[#d9d5e7] bg-white px-4 text-sm"
              />
              {error ? (
                <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                  {error}{" "}
                  <button className="underline" onClick={load}>
                    Retry
                  </button>
                </p>
              ) : null}
              {forbidden ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                  {" You do not have permission to view the marketplace. "}
                </p>
              ) : !error ? (
                <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                  <div className="min-w-0 space-y-4">
                    <nav className="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-[13px] border border-[#e3dfec]/80 bg-white/90 p-1">
                      {each(categoryNav, (tab, __index) => (
                        <button
                          key={tab.key}
                          className={cx(
                            "flex h-[42px] shrink-0 items-center gap-2.5 rounded-[10px] px-4 text-[13px] font-semibold",
                            cx(
                              typeFilter === tab.key
                                ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                                : "text-[#17172b] hover:bg-violet-50",
                            ),
                          )}
                          onClick={($event: any) => {
                            selectCategory(tab.key);
                          }}
                        >
                          <Dynamic as={tab.icon} className="size-[19px]" />
                          {tab.name}
                        </button>
                      ))}
                    </nav>
                    {loading ? (
                      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                        {each(4, (n, __index) => (
                          <div key={n} className="h-[305px] animate-pulse rounded-[13px] bg-white" />
                        ))}
                      </div>
                    ) : items.length ? (
                      <div className="grid gap-2.5 sm:grid-cols-2 2xl:grid-cols-4">
                        {each(items, (item, __index) => (
                          <article
                            key={item.id}
                            className="overflow-hidden rounded-[13px] border border-[#e5e2ed] bg-white p-2.5 shadow-[0_2px_5px_rgba(42,33,72,.035)]"
                          >
                            <Link
                              href={adminUrl(`/marketplace/packages/${item.id}`)}
                              className="block space-y-2 p-3"
                            >
                              {item.thumbnail_path ? (
                                <img
                                  src={item.thumbnail_path}
                                  alt=""
                                  className="aspect-video w-full rounded-lg object-cover"
                                />
                              ) : null}
                              <h3 className="font-bold">{item.name}</h3>
                              {item.vendor ? <p>{item.vendor}</p> : null}
                              <p className="text-sm text-slate-600">{item.description}</p>
                              <span className="text-sm text-violet-700">View details</span>
                            </Link>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="rounded-xl bg-white p-6">
                        No packages found. Try another category or search term.
                      </p>
                    )}
                    {!loading && total ? (
                      <footer className="flex items-center gap-3">
                        {total}
                        {" packages "}
                        <Button
                          variant="outline"
                          disabled={page <= 1}
                          onClick={($event: any) => {
                            navigate(page - 1);
                          }}
                        >
                          Previous
                        </Button>{" "}
                        {page}
                        {" / "}
                        {pages}{" "}
                        <Button
                          variant="outline"
                          disabled={page >= pages}
                          onClick={($event: any) => {
                            navigate(page + 1);
                          }}
                        >
                          Next
                        </Button>
                      </footer>
                    ) : null}
                  </div>
                  <aside className="space-y-4 rounded-xl border bg-white p-5">
                    <h2 className="font-bold">Filters</h2>
                    <select
                      value={categoryFilter ?? ""}
                      onChange={($event: any) => {
                        bindings.categoryFilter.value = $event.target.value;
                      }}
                      aria-label="Category"
                      className="w-full rounded-lg border p-2"
                    >
                      <option value="">All categories</option>
                      {each(categories, (cat, __index) => (
                        <option key={cat.id} value={cat.key}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                    <label className="flex items-center gap-2">
                      <Checkbox
                        checked={checkedValue(featuredOnly, "on")}
                        onChange={($event: any) => {
                          bindings.featuredOnly.value = toggleValue(featuredOnly, "on", $event.target.checked);
                        }}
                      />
                      Featured only
                    </label>
                    <Button
                      variant="outline"
                      onClick={($event: any) => {
                        bindings.search.value = "";
                        bindings.typeFilter.value = "";
                        bindings.categoryFilter.value = "";
                        bindings.featuredOnly.value = false;
                      }}
                    >
                      Reset filters
                    </Button>
                  </aside>
                </div>
              ) : null}
            </main>
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Index;
