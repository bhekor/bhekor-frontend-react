import { screen, viewValues, each, numeric, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Button } from "@/components/controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/controls";
import { Input } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import { collectPages } from "@/lib/collect-pages";
import { activateExtension, deactivateExtension, listExtensions, uninstallExtension } from "@/lib/extensions-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { ExtensionPackage } from "@/types/extensions";
import { Head, Link } from "@inertiajs/react";

import {
  BarChart3,
  ChevronRight,
  CircleHelp,
  ExternalLink,
  FileUp,
  Grid2X2,
  Layers3,
  List,
  MoreVertical,
  PauseCircle,
  PlayCircle,
  Puzzle,
  Search,
  Settings,
  Shield,
  ShoppingCart,
} from "lucide-react";
import { derived, mount, field } from "@/model";

const Index = screen(function IndexController(ctx) {
  const {
    canViewMarketplace,
    canViewExtensions,
    canInstallExtensions,
    canActivateExtensions,
    canDeactivateExtensions,
    canDeleteExtensions,
  } = useCmsPermissions();
  const items = field<ExtensionPackage[]>([]);
  const loading = field(true);
  const forbidden = field(false);
  const error = field("");
  const actingId = field<string | null>(null);
  const selectedId = field("");
  const search = field("");
  const statusFilter = field("");
  const typeFilter = field("");
  const viewMode = field<"grid" | "list">("grid");
  const visiblePlugins = derived(() => {
    const rows = items.value;
    const query = search.value.trim().toLowerCase();
    return rows.filter(
      (item) =>
        (!query || `${item.name} ${item.extension_id} ${item.description ?? ""}`.toLowerCase().includes(query)) &&
        (!statusFilter.value || (statusFilter.value === "active" ? item.is_active : !item.is_active)) &&
        (!typeFilter.value ||
          (typeFilter.value === "universal" ? item.package_type === "universal" : item.package_type === "native")),
    );
  });
  const selectedPlugin = derived(
    () => visiblePlugins.value.find((item) => item.id === selectedId.value) ?? visiblePlugins.value[0],
  );
  function pluginIcon(id: string) {
    if (id.includes("form") || id.includes("redis")) return Layers3;
    if (id.includes("seo")) return Search;
    if (id.includes("analytics")) return BarChart3;
    if (id.includes("commerce")) return ShoppingCart;
    if (id.includes("security")) return Shield;
    return Puzzle;
  }
  function iconFor(item: ExtensionPackage) {
    return pluginIcon(item.extension_id);
  }
  function runtimeLabel(item: ExtensionPackage) {
    if (item.package_type === "universal") return "Universal";
    if (item.runtime_target === "all") return "Runtime (All)";
    const target = item.runtime_target || "Native";
    return `Runtime (${target.charAt(0).toUpperCase()}${target.slice(1)})`;
  }
  function selectPlugin(item: ExtensionPackage) {
    selectedId.value = item.id;
  }
  async function load() {
    if (!canViewExtensions.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = "";
    try {
      items.value = await collectPages((page) => listExtensions(page, 100));
      forbidden.value = false;
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) forbidden.value = true;
      else error.value = err instanceof ApiClientError ? err.message : "Unable to load extensions.";
    } finally {
      loading.value = false;
    }
  }
  async function activate(id: string) {
    actingId.value = id;
    try {
      await activateExtension(id);
      await load();
      toast.success("Plugin activated.");
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Activation failed.";
      notifyApiError(err, { fallback: "Activation failed.", dedupeKey: "extension-activate" });
    } finally {
      actingId.value = null;
    }
  }
  async function deactivate(id: string) {
    actingId.value = id;
    try {
      await deactivateExtension(id);
      await load();
      toast.success("Plugin deactivated.");
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Deactivation failed.";
      notifyApiError(err, { fallback: "Deactivation failed.", dedupeKey: "extension-deactivate" });
    } finally {
      actingId.value = null;
    }
  }
  async function remove(item: ExtensionPackage) {
    if (!window.confirm(`Uninstall ${item.name}? Content it created will be preserved.`)) return;
    actingId.value = item.id;
    try {
      await uninstallExtension(item.id);
      await load();
      toast.success(`“${item.name}” uninstalled.`);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Uninstall failed.";
      notifyApiError(err, { fallback: "Uninstall failed.", dedupeKey: "extension-uninstall" });
    } finally {
      actingId.value = null;
    }
  }
  mount(() => {
    void load();
  });
  const bindings = {
    canViewMarketplace,
    canViewExtensions,
    canInstallExtensions,
    canActivateExtensions,
    canDeactivateExtensions,
    canDeleteExtensions,
    items,
    loading,
    forbidden,
    error,
    actingId,
    selectedId,
    search,
    statusFilter,
    typeFilter,
    viewMode,
    visiblePlugins,
    selectedPlugin,
  };
  return ($slots) => {
    const {
      canViewMarketplace,
      canViewExtensions,
      canInstallExtensions,
      canActivateExtensions,
      canDeactivateExtensions,
      canDeleteExtensions,
      items,
      loading,
      forbidden,
      error,
      actingId,
      selectedId,
      search,
      statusFilter,
      typeFilter,
      viewMode,
      visiblePlugins,
      selectedPlugin,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Plugins" />
        <AppLayout>
          <div className="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main className="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-5 md:px-7">
              <section className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700">
                    <Puzzle className="size-[22px]" />
                  </span>
                  <div>
                    <h1 className="text-[22px] font-extrabold leading-tight tracking-[-0.03em] text-[#101126]">
                      Plugins
                    </h1>
                    <p className="mt-1 text-[15px] text-[#25243e]">
                      {" Install, activate, and manage plugins and extensions for your Branble CMS website. "}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {canInstallExtensions ? (
                    <Button
                      asChild
                      variant="outline"
                      className="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white px-4 text-[13px]"
                    >
                      <Link href={adminUrl("/extensions/install")}>
                        <FileUp className="size-4" />
                        Upload Plugin
                      </Link>
                    </Button>
                  ) : null}
                  {canViewMarketplace ? (
                    <Button
                      asChild
                      className="h-[44px] rounded-[10px] border border-[#5716cf] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px] font-semibold text-white shadow-none hover:from-[#9748f5] hover:to-[#7125e4]"
                    >
                      <Link href={adminUrl("/marketplace?type=extension")}>
                        <ShoppingCart className="size-[18px]" />
                        Browse Marketplace
                      </Link>
                    </Button>
                  ) : null}
                </div>
              </section>
              {error ? (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                  {error}{" "}
                  <button className="underline" onClick={load}>
                    Reload plugins
                  </button>
                </div>
              ) : null}
              {forbidden ? (
                <div className="rounded-[13px] border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
                  {" You do not have permission to view plugins. "}
                </div>
              ) : !error ? (
                <>
                  <h2 className="font-semibold">Installed Plugins ({items.length})</h2>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="relative min-w-[210px] max-w-[360px] flex-1">
                      <Search className="absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-[#17172b]" />
                      <Input
                        modelValue={search}
                        onUpdateModelValue={($value: any) => {
                          bindings.search.value = $value;
                        }}
                        placeholder="Search plugins..."
                        aria-label="Search plugins"
                        className="h-[40px] rounded-[10px] border-[#d9d5e7]/80 bg-white pl-11 text-[13px]"
                      />
                    </label>
                    <select
                      aria-label="Filter by extension status"
                      value={statusFilter ?? ""}
                      onChange={($event: any) => {
                        bindings.statusFilter.value = $event.target.value;
                      }}
                      className="h-[40px] min-w-[140px] rounded-[10px] border border-[#d9d5e7]/80 bg-white px-3 text-[12px]"
                    >
                      <option value="">All Statuses</option>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                    <select
                      aria-label="Filter by extension type"
                      value={typeFilter ?? ""}
                      onChange={($event: any) => {
                        bindings.typeFilter.value = $event.target.value;
                      }}
                      className="h-[40px] min-w-[140px] rounded-[10px] border border-[#d9d5e7]/80 bg-white px-3 text-[12px]"
                    >
                      <option value="">All Types</option>
                      <option value="universal">Universal</option>
                      <option value="native">Native</option>
                    </select>
                    <div className="ml-auto flex h-[40px] items-center gap-1 rounded-[9px] border border-[#d9d5e7] bg-white p-0.5">
                      <button
                        aria-label="Grid view"
                        className={cx(
                          "flex size-[34px] items-center justify-center rounded-[7px]",
                          cx(
                            viewMode === "grid"
                              ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                              : "text-slate-700",
                          ),
                        )}
                        onClick={($event: any) => {
                          bindings.viewMode.value = "grid";
                        }}
                      >
                        <Grid2X2 className="size-[18px]" />
                      </button>
                      <button
                        aria-label="List view"
                        className={cx(
                          "flex size-[34px] items-center justify-center rounded-[7px]",
                          cx(
                            viewMode === "list"
                              ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                              : "text-slate-700",
                          ),
                        )}
                        onClick={($event: any) => {
                          bindings.viewMode.value = "list";
                        }}
                      >
                        <List className="size-[18px]" />
                      </button>
                    </div>
                  </div>
                  {loading ? (
                    <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                      {each(6, (n, __index) => (
                        <div key={n} className="h-[215px] animate-pulse rounded-[13px] bg-white" />
                      ))}
                    </div>
                  ) : (
                    <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_350px]">
                      <div className="min-w-0">
                        {viewMode === "grid" ? (
                          <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                            {each(visiblePlugins, (item, __index) => (
                              <article
                                key={item.id}
                                className={cx(
                                  "cursor-pointer rounded-[13px] border bg-white p-3.5 transition-colors",
                                  cx(
                                    selectedPlugin?.id === item.id
                                      ? "border-violet-600 ring-1 ring-violet-500"
                                      : "border-[#e2dfeb]/90 hover:border-[#cbb3ef]",
                                  ),
                                )}
                                onClick={($event: any) => {
                                  selectPlugin(item);
                                }}
                              >
                                <div className="mb-2">
                                  <span
                                    className={cx(
                                      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold",
                                      cx(
                                        item.is_active
                                          ? "bg-[#dcf7e4] text-[#18823e]"
                                          : "bg-[#efedf5] text-[#5d5a70]",
                                      ),
                                    )}
                                  >
                                    <span
                                      className={cx(
                                        "size-2 rounded-full",
                                        cx(item.is_active ? "bg-[#20a64a]" : "bg-[#aaa7b7]"),
                                      )}
                                    />
                                    {item.is_active ? "Active" : "Inactive"}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2.5">
                                  <span className="flex size-[48px] shrink-0 items-center justify-center rounded-[10px] bg-[#f0e7ff] text-violet-700">
                                    <Dynamic as={iconFor(item)} className="size-[30px]" />
                                  </span>
                                  <div className="min-w-0">
                                    <h2 className="truncate text-[16px] font-extrabold tracking-tight">
                                      {item.name}
                                    </h2>
                                    <div className="mt-1 flex flex-wrap gap-1.5">
                                      <span className="rounded-full bg-[#f0eef6] px-2.5 py-1 text-[10px] font-semibold">
                                        v{item.version}
                                      </span>
                                      <span className="rounded-full bg-[#eee4ff] px-2.5 py-1 text-[10px] font-semibold text-violet-800">
                                        {runtimeLabel(item)}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                <p className="mt-3 line-clamp-2 min-h-[38px] text-[12px] leading-[19px] text-[#26243c]">
                                  {item.description || "No description provided."}
                                </p>
                                <div className="mt-2 flex items-center justify-between border-t border-[#eeebf3] pt-2">
                                  <div className="flex items-center divide-x divide-[#e7e3ec] text-[11px] font-semibold">
                                    <Link
                                      href={adminUrl(`/extensions/${item.id}`)}
                                      className="flex items-center gap-1.5 px-2 text-[#26243c] hover:text-violet-700"
                                      onClick={($event: any) => {
                                        $event.stopPropagation();
                                      }}
                                    >
                                      <Settings className="size-4" />
                                      Settings
                                    </Link>
                                    {item.is_active && canDeactivateExtensions ? (
                                      <button
                                        className="flex items-center gap-1.5 px-2 text-[#26243c] hover:text-violet-700"
                                        disabled={actingId === item.id}
                                        onClick={($event: any) => {
                                          $event.stopPropagation();
                                          deactivate(item.id);
                                        }}
                                      >
                                        <PauseCircle className="size-4" />
                                        Deactivate
                                      </button>
                                    ) : !item.is_active && canActivateExtensions ? (
                                      <button
                                        className="flex items-center gap-1.5 px-2 text-[#26243c] hover:text-violet-700"
                                        disabled={actingId === item.id}
                                        onClick={($event: any) => {
                                          $event.stopPropagation();
                                          activate(item.id);
                                        }}
                                      >
                                        <PlayCircle className="size-4" />
                                        {"Activate "}
                                      </button>
                                    ) : null}
                                  </div>
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <button
                                        className="rounded-[8px] border border-[#e7e3ec] p-1.5 hover:bg-[#f8f6fc]"
                                        aria-label="More plugin actions"
                                        onClick={($event: any) => {
                                          $event.stopPropagation();
                                        }}
                                      >
                                        <MoreVertical className="size-4" />
                                      </button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                      <DropdownMenuItem
                                        onSelect={($event: any) => {
                                          selectPlugin(item);
                                        }}
                                      >
                                        View details
                                      </DropdownMenuItem>
                                      {canDeleteExtensions && !item.is_active ? (
                                        <DropdownMenuItem
                                          className="text-red-600"
                                          onSelect={($event: any) => {
                                            remove(item);
                                          }}
                                        >
                                          Delete plugin
                                        </DropdownMenuItem>
                                      ) : null}
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              </article>
                            ))}
                          </div>
                        ) : (
                          <div className="overflow-x-auto rounded-[13px] border border-[#e2dfeb]/90 bg-white">
                            <table className="w-full min-w-[700px] text-left text-[12px]">
                              <thead className="bg-[#f7f6fb] font-bold">
                                <tr>
                                  <th className="px-3 py-3">Plugin</th>
                                  <th className="px-3 py-3">Version</th>
                                  <th className="px-3 py-3">Type</th>
                                  <th className="px-3 py-3">Status</th>
                                  <th className="px-3 py-3">Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {each(visiblePlugins, (item, __index) => (
                                  <tr
                                    key={item.id}
                                    className="border-t border-[#efedf3] hover:bg-[#fcfbfe]"
                                    onClick={($event: any) => {
                                      selectPlugin(item);
                                    }}
                                  >
                                    <td className="px-3 py-3">
                                      <div className="flex items-center gap-3">
                                        <span className="flex size-9 items-center justify-center rounded-lg bg-[#f0e7ff] text-violet-700">
                                          <Dynamic as={iconFor(item)} className="size-5" />
                                        </span>
                                        <span>
                                          <b className="block">{item.name}</b>
                                          <small>{item.description}</small>
                                        </span>
                                      </div>
                                    </td>
                                    <td className="px-3">v{item.version}</td>
                                    <td className="px-3">{runtimeLabel(item)}</td>
                                    <td className="px-3">{item.is_active ? "Active" : "Inactive"}</td>
                                    <td className="px-3">
                                      {item.is_active && canDeactivateExtensions ? (
                                        <Button
                                          disabled={!!actingId}
                                          variant="outline"
                                          size="sm"
                                          onClick={($event: any) => {
                                            $event.stopPropagation();
                                            deactivate(item.id);
                                          }}
                                        >
                                          Deactivate
                                        </Button>
                                      ) : !item.is_active && canActivateExtensions ? (
                                        <Button
                                          disabled={!!actingId}
                                          size="sm"
                                          onClick={($event: any) => {
                                            $event.stopPropagation();
                                            activate(item.id);
                                          }}
                                        >
                                          Activate
                                        </Button>
                                      ) : null}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                        {visiblePlugins.length === 0 ? (
                          <div className="rounded-[13px] border border-dashed border-[#ddd8e8] bg-white p-10 text-center text-sm text-[#67647a]">
                            {items.length ? "No plugins match these filters." : "No plugins installed."}
                          </div>
                        ) : null}
                        {canViewMarketplace ? (
                          <section className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-[13px] border border-[#e2dfeb]/90 bg-white p-3">
                            <div className="flex items-center gap-4">
                              <span className="flex size-[90px] items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700">
                                <ShoppingCart className="size-12" />
                              </span>
                              <div>
                                <h2 className="text-[20px] font-extrabold">Extend Your Website</h2>
                                <p className="max-w-[530px] text-[12px] leading-5">
                                  {
                                    " Discover more plugins in the Branble Marketplace. Add new features, integrations and powerful tools to your website. "
                                  }
                                </p>
                              </div>
                            </div>
                            <Button
                              asChild
                              className="h-[42px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[12px] font-semibold text-white shadow-none hover:from-[#9748f5] hover:to-[#7125e4]"
                            >
                              <Link href={adminUrl("/marketplace?type=extension")}>
                                <ShoppingCart className="size-4" />
                                Browse Plugin Marketplace
                                <ChevronRight className="size-4" />
                              </Link>
                            </Button>
                          </section>
                        ) : null}
                      </div>
                      {selectedPlugin ? (
                        <aside className="space-y-3 xl:sticky xl:top-[74px]">
                          <section className="rounded-[13px] border border-[#e2dfeb]/90 bg-white p-4">
                            <div className="flex items-center gap-3">
                              <span className="flex size-[70px] items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700">
                                <Dynamic as={iconFor(selectedPlugin)} className="size-10" />
                              </span>
                              <div className="min-w-0">
                                <h2 className="text-[21px] font-extrabold leading-tight">{selectedPlugin.name}</h2>
                                <span
                                  className={cx(
                                    "mt-1 inline-flex rounded-full px-3 py-1 text-[11px] font-bold",
                                    cx(
                                      selectedPlugin.is_active
                                        ? "bg-[#dcf7e4] text-[#18823e]"
                                        : "bg-[#efedf5] text-[#5d5a70]",
                                    ),
                                  )}
                                >
                                  {selectedPlugin.is_active ? "Active" : "Inactive"}
                                </span>
                              </div>
                            </div>
                            <dl className="mt-3 space-y-1.5 text-[12px]">
                              <div className="grid grid-cols-[82px_1fr]">
                                <dt>Version:</dt>
                                <dd className="font-semibold">v{selectedPlugin.version}</dd>
                              </div>
                              <div className="grid grid-cols-[82px_1fr]">
                                <dt>Type:</dt>
                                <dd className="font-semibold">
                                  {selectedPlugin.package_type === "universal" ? "Universal" : "Native"}
                                </dd>
                              </div>
                              <div className="grid grid-cols-[82px_1fr]">
                                <dt>Author:</dt>
                                <dd className="font-semibold text-violet-800">
                                  {selectedPlugin.author?.name || "Unknown"}
                                </dd>
                              </div>
                              <div className="grid grid-cols-[82px_1fr]">
                                <dt>Compatibility:</dt>
                                <dd className="font-semibold">
                                  {selectedPlugin.required_bhekor_version
                                    ? "Branble CMS ≥ " + selectedPlugin.required_bhekor_version
                                    : "Unspecified"}
                                </dd>
                              </div>
                            </dl>
                            <p className="mt-3 text-[12px] leading-[19px]">{selectedPlugin.description}</p>
                            <div className="mt-3 space-y-2">
                              <Button
                                asChild
                                variant="outline"
                                className="h-10 w-full rounded-[9px] border-[#cbb0ef] text-[12px] font-semibold"
                              >
                                <Link href={adminUrl(`/extensions/${selectedPlugin.id}`)}>
                                  <Settings className="size-4" />
                                  Settings
                                </Link>
                              </Button>
                              <Button
                                asChild
                                variant="outline"
                                className="h-10 w-full rounded-[9px] border-[#dad6e7] text-[12px] font-semibold"
                              >
                                <Link href={adminUrl(`/extensions/${selectedPlugin.id}`)}>
                                  <ExternalLink className="size-4" />
                                  Visit Plugin Page
                                </Link>
                              </Button>
                            </div>
                          </section>
                          <section className="rounded-[13px] border border-[#e2dfeb]/90 bg-white p-4">
                            <h2 className="mb-3 flex items-center gap-2 border-b border-[#eeebf3] pb-2 text-[15px] font-extrabold">
                              <span className="flex size-8 items-center justify-center rounded-[8px] bg-[#f0e7ff] text-violet-700">
                                <CircleHelp className="size-5" />
                              </span>
                              {"Plugin Information "}
                            </h2>
                            <dl className="space-y-2.5 text-[12px]">
                              <div className="flex justify-between gap-3">
                                <dt>Install Date:</dt>
                                <dd>
                                  {selectedPlugin.installed_at
                                    ? new Date(selectedPlugin.installed_at).toLocaleDateString("en-US", {
                                        month: "short",
                                        day: "numeric",
                                        year: "numeric",
                                      })
                                    : "—"}
                                </dd>
                              </div>
                              <div className="flex justify-between gap-3">
                                <dt>Last Updated:</dt>
                                <dd>
                                  {selectedPlugin.updated_at
                                    ? new Date(selectedPlugin.updated_at).toLocaleDateString("en-US", {
                                        month: "short",
                                        day: "numeric",
                                        year: "numeric",
                                      })
                                    : "—"}
                                </dd>
                              </div>
                              <div className="flex justify-between gap-3">
                                <dt>Permissions:</dt>
                                <dd className="max-w-[190px] text-right">
                                  {selectedPlugin.approved_permissions?.join(", ") || "Pending approval"}
                                </dd>
                              </div>
                            </dl>
                          </section>
                        </aside>
                      ) : null}
                    </div>
                  )}
                </>
              ) : null}
            </main>
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Index;
