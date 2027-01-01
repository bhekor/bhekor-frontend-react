import { screen, viewValues, each } from "@/model";
import { Button } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import { getMarketplacePackage, installMarketplacePackage } from "@/lib/marketplace-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BreadcrumbItem } from "@/types";
import type { MarketplacePackage } from "@/types/marketplace";
import { Head, Link } from "@inertiajs/react";

import { derived, mount, field } from "@/model";

const Show = screen(function ShowController(ctx) {
  const props = ctx.inputs<{ packageId: string }>();
  const { canViewMarketplace, canInstallMarketplace, canManageMarketplace } = useCmsPermissions();
  const item = field<MarketplacePackage | null>(null);
  const loading = field(true);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const installing = field(false);
  const installMessage = field<string | null>(null);
  const breadcrumbs = derived<BreadcrumbItem[]>(() => [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Marketplace", href: adminUrl("/marketplace") },
    { title: item.value?.name || "Package", href: adminUrl(`/marketplace/packages/${props.packageId}`) },
  ]);
  async function load() {
    if (!canViewMarketplace.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      item.value = await getMarketplacePackage(props.packageId);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load package.";
      }
    } finally {
      loading.value = false;
    }
  }
  async function install() {
    if (!item.value || !canInstallMarketplace.value || !item.value.installable) {
      return;
    }
    if (!confirm(`Install ${item.value.name}? Existing domain permission and activation rules still apply.`)) {
      return;
    }
    installing.value = true;
    installMessage.value = null;
    error.value = null;
    try {
      const result = await installMarketplacePackage(item.value.id);
      if (!result.installable) {
        installMessage.value = "This package type is discoverable but not installable yet.";
        toast.warning(installMessage.value);
      } else if (result.installation.status === "succeeded") {
        installMessage.value = `Installed successfully (${result.installation.domain_package_identifier || result.installation.domain_public_id}).`;
        toast.success(installMessage.value);
      } else {
        installMessage.value =
          result.installation.error_message || `Installation status: ${result.installation.status}`;
        toast.error(installMessage.value);
      }
      await load();
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Installation failed.";
      notifyApiError(err, { fallback: "Installation failed.", dedupeKey: "marketplace-show-install" });
    } finally {
      installing.value = false;
    }
  }
  mount(() => {
    void load();
  });
  const bindings = {
    props,
    canViewMarketplace,
    canInstallMarketplace,
    canManageMarketplace,
    item,
    loading,
    forbidden,
    error,
    installing,
    installMessage,
    breadcrumbs,
  };
  return ($slots) => {
    const {
      props,
      canViewMarketplace,
      canInstallMarketplace,
      canManageMarketplace,
      item,
      loading,
      forbidden,
      error,
      installing,
      installMessage,
      breadcrumbs,
    } = viewValues(bindings);
    const { packageId } = props;
    return (
      <>
        <Head title={item?.name || "Marketplace package"} />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="flex flex-col gap-6 p-4 md:p-6">
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-1/2" />
                <Skeleton className="h-40 w-full" />
              </div>
            ) : forbidden ? (
              <p className="text-sm text-destructive">You do not have permission to view this package.</p>
            ) : error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : item ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">
                      {item.package_type}
                      {" · "}
                      {item.vendor || "Unknown vendor"}
                    </p>
                    <h1 className="mt-1 text-[22px] font-semibold tracking-tight">{item.name}</h1>
                    <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
                      {item.description || "No description provided."}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canInstallMarketplace && item.installable && item.listing_status === "published" ? (
                      <Button disabled={installing} onClick={install}>
                        {installing ? "Installing…" : "Install"}
                      </Button>
                    ) : null}
                    {canManageMarketplace ? (
                      <Button asChild variant="outline">
                        <Link href={adminUrl(`/marketplace/manage/${item.id}`)}>Manage</Link>
                      </Button>
                    ) : null}
                  </div>
                </div>
                {installMessage ? <p className="text-sm text-muted-foreground">{installMessage}</p> : null}
                {!item.installable ? (
                  <p className="text-sm text-amber-700 dark:text-amber-400">
                    {" This package type is discoverable but not installable in this milestone. "}
                  </p>
                ) : null}
                <div className="grid gap-6 lg:grid-cols-2">
                  <section className="space-y-2 rounded-lg border p-4">
                    <h2 className="font-medium">Details</h2>
                    <dl className="space-y-2 text-sm">
                      <div className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">Version</dt>
                        <dd>{item.latest_version || "—"}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">Status</dt>
                        <dd>{item.listing_status}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">Package key</dt>
                        <dd>{item.package_key}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">Featured</dt>
                        <dd>{item.is_featured ? "Yes" : "No"}</dd>
                      </div>
                    </dl>
                  </section>
                  <section className="space-y-2 rounded-lg border p-4">
                    <h2 className="font-medium">Compatibility</h2>
                    <pre className="overflow-x-auto rounded bg-muted/50 p-3 text-xs">
                      {JSON.stringify(item.compatibility || {}, null, 2)}
                    </pre>
                  </section>
                  <section className="space-y-2 rounded-lg border p-4">
                    <h2 className="font-medium">Dependencies</h2>
                    <pre className="overflow-x-auto rounded bg-muted/50 p-3 text-xs">
                      {JSON.stringify(item.dependencies || [], null, 2)}
                    </pre>
                  </section>
                  <section className="space-y-2 rounded-lg border p-4">
                    <h2 className="font-medium">Requested permissions</h2>
                    <pre className="overflow-x-auto rounded bg-muted/50 p-3 text-xs">
                      {JSON.stringify(item.requested_permissions || [], null, 2)}
                    </pre>
                  </section>
                </div>
                <section className="space-y-2 rounded-lg border p-4">
                  <h2 className="font-medium">Changelog</h2>
                  <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                    {item.changelog || "No changelog."}
                  </p>
                </section>
                <section className="space-y-3 rounded-lg border p-4">
                  <h2 className="font-medium">Versions</h2>
                  {item.versions?.length ? (
                    <ul className="divide-y text-sm">
                      {each(item.versions, (version, __index) => (
                        <li key={version.id} className="flex flex-wrap justify-between gap-2 py-2">
                          <span>{version.version}</span>
                          <span className="text-muted-foreground">
                            {version.publication_status}
                            {" · "}
                            {version.validation_passed ? "validated" : "not validated"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">No versions registered.</p>
                  )}
                </section>
              </>
            ) : null}
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Show;
