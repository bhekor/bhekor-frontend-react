import { screen, viewValues, scopeRef, each } from "@/model";
import { Button } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import {
  activateWidgetPackage,
  deactivateWidgetPackage,
  installWidgetPackage,
  listWidgetPackages,
  uninstallWidgetPackage,
} from "@/lib/widget-packages-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BreadcrumbItem } from "@/types";
import type { WidgetPackage } from "@/types/widget-packages";
import { Head, Link } from "@inertiajs/react";

import { mount, field } from "@/model";

const Index = screen(function IndexController(ctx) {
  const {
    canViewWidgetPackages,
    canInstallWidgetPackages,
    canActivateWidgetPackages,
    canDeactivateWidgetPackages,
    canDeleteWidgetPackages,
  } = useCmsPermissions();
  const breadcrumbs: BreadcrumbItem[] = [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Widget packages", href: adminUrl("/builder/widget-packages") },
  ];
  const items = field<WidgetPackage[]>([]);
  const loading = field(true);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const actingId = field<string | null>(null);
  const fileInput = field<HTMLInputElement | null>(null);
  async function load() {
    if (!canViewWidgetPackages.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      const result = await listWidgetPackages();
      items.value = result.items;
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load widget packages.";
      }
    } finally {
      loading.value = false;
    }
  }
  async function activate(id: string) {
    actingId.value = id;
    try {
      await activateWidgetPackage(id);
      await load();
      toast.success("Widget package activated.");
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Activation failed.";
      notifyApiError(err, { fallback: "Activation failed.", dedupeKey: "widget-package-activate" });
    } finally {
      actingId.value = null;
    }
  }
  async function deactivate(id: string) {
    actingId.value = id;
    try {
      await deactivateWidgetPackage(id, false);
      await load();
      toast.success("Widget package deactivated.");
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "VALIDATION_FAILED") {
        const force = confirm(
          `${err.message}\n\nDocuments that use these widgets will show unavailable-widget fallbacks. Force deactivate?`,
        );
        if (force) {
          try {
            await deactivateWidgetPackage(id, true);
            await load();
            toast.success("Widget package force-deactivated.");
            return;
          } catch (forcedErr) {
            error.value = forcedErr instanceof ApiClientError ? forcedErr.message : "Forced deactivation failed.";
            notifyApiError(forcedErr, {
              fallback: "Forced deactivation failed.",
              dedupeKey: "widget-package-deactivate",
            });
            return;
          }
        }
      }
      error.value = err instanceof ApiClientError ? err.message : "Deactivation failed.";
      notifyApiError(err, { fallback: "Deactivation failed.", dedupeKey: "widget-package-deactivate" });
    } finally {
      actingId.value = null;
    }
  }
  async function remove(id: string) {
    if (!confirm("Uninstall this widget package? Existing Builder documents are preserved.")) {
      return;
    }
    actingId.value = id;
    try {
      await uninstallWidgetPackage(id, false);
      await load();
      toast.success("Widget package uninstalled.");
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "VALIDATION_FAILED") {
        const force = confirm(`${err.message}\n\nForce uninstall anyway?`);
        if (force) {
          try {
            await uninstallWidgetPackage(id, true);
            await load();
            toast.success("Widget package force-uninstalled.");
            return;
          } catch (forcedErr) {
            error.value = forcedErr instanceof ApiClientError ? forcedErr.message : "Forced uninstall failed.";
            notifyApiError(forcedErr, {
              fallback: "Forced uninstall failed.",
              dedupeKey: "widget-package-uninstall",
            });
            return;
          }
        }
      }
      error.value = err instanceof ApiClientError ? err.message : "Uninstall failed.";
      notifyApiError(err, { fallback: "Uninstall failed.", dedupeKey: "widget-package-uninstall" });
    } finally {
      actingId.value = null;
    }
  }
  async function onInstall(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !canInstallWidgetPackages.value) {
      return;
    }
    if (!confirm("Install this declarative widget package? Confirm you trust the package source.")) {
      input.value = "";
      return;
    }
    actingId.value = "install";
    error.value = null;
    try {
      await installWidgetPackage(file, true);
      await load();
      toast.success("Widget package installed.");
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Installation failed.";
      notifyApiError(err, { fallback: "Installation failed.", dedupeKey: "widget-package-install" });
    } finally {
      actingId.value = null;
      input.value = "";
    }
  }
  mount(() => {
    void load();
  });
  const bindings = {
    canViewWidgetPackages,
    canInstallWidgetPackages,
    canActivateWidgetPackages,
    canDeactivateWidgetPackages,
    canDeleteWidgetPackages,
    breadcrumbs,
    items,
    loading,
    forbidden,
    error,
    actingId,
    fileInput,
  };
  return ($slots) => {
    const {
      canViewWidgetPackages,
      canInstallWidgetPackages,
      canActivateWidgetPackages,
      canDeactivateWidgetPackages,
      canDeleteWidgetPackages,
      breadcrumbs,
      items,
      loading,
      forbidden,
      error,
      actingId,
      fileInput,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Widget packages" />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="flex flex-col gap-6 p-4 md:p-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-[22px] font-semibold tracking-tight">Widget packages</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {" Declarative marketplace widgets. Packages cannot execute PHP, Rust, Go, or JavaScript. "}
                </p>
              </div>
              {canInstallWidgetPackages ? (
                <div className="flex gap-2">
                  <input
                    ref={scopeRef(bindings.fileInput)}
                    type="file"
                    accept=".zip,application/zip"
                    className="hidden"
                    onChange={(event: any) => onInstall(event.nativeEvent)}
                  />
                  <Button
                    disabled={actingId === "install"}
                    onClick={($event: any) => {
                      fileInput?.click();
                    }}
                  >
                    Install package
                  </Button>
                </div>
              ) : null}
            </div>
            {forbidden ? (
              <p className="text-sm text-destructive">You do not have permission to view widget packages.</p>
            ) : error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : null}
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : !forbidden && items.length === 0 ? (
              <div className="text-sm text-muted-foreground">No widget packages installed yet.</div>
            ) : !forbidden ? (
              <ul className="divide-y rounded-lg border">
                {each(items, (row, __index) => (
                  <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={adminUrl(`/builder/widget-packages/${row.id}`)}
                          className="font-medium hover:underline"
                        >
                          {row.name}
                        </Link>
                        {row.is_active ? (
                          <span className="rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">
                            Active
                          </span>
                        ) : null}
                        <span className="rounded bg-muted px-1.5 py-0.5 text-xs">{row.status}</span>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {row.package_key}
                        {" · v"}
                        {row.version}
                        {" · "}
                        {row.widgets?.length ?? 0}
                        {" widgets "}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {canActivateWidgetPackages && !row.is_active ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={actingId === row.id}
                          onClick={($event: any) => {
                            activate(row.id);
                          }}
                        >
                          {" Activate "}
                        </Button>
                      ) : null}
                      {canDeactivateWidgetPackages && row.is_active ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={actingId === row.id}
                          onClick={($event: any) => {
                            deactivate(row.id);
                          }}
                        >
                          {" Deactivate "}
                        </Button>
                      ) : null}
                      {canDeleteWidgetPackages && !row.is_active ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={actingId === row.id}
                          onClick={($event: any) => {
                            remove(row.id);
                          }}
                        >
                          {" Uninstall "}
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Index;
