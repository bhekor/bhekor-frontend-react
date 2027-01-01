import { screen, viewValues, each } from "@/model";
import { Button } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import {
  listMarketplacePackages,
  publishMarketplacePackage,
  unpublishMarketplacePackage,
} from "@/lib/marketplace-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BreadcrumbItem } from "@/types";
import type { MarketplacePackage } from "@/types/marketplace";
import { Head, Link } from "@inertiajs/react";

import { mount, field } from "@/model";

const Index = screen(function IndexController(ctx) {
  const { canManageMarketplace, canPublishMarketplace } = useCmsPermissions();
  const breadcrumbs: BreadcrumbItem[] = [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Marketplace", href: adminUrl("/marketplace") },
    { title: "Manage", href: adminUrl("/marketplace/manage") },
  ];
  const items = field<MarketplacePackage[]>([]);
  const loading = field(true);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const actingId = field<string | null>(null);
  async function load() {
    if (!canManageMarketplace.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      const result = await listMarketplacePackages({ perPage: 100, sort: "name", all: true });
      items.value = result.items;
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load listings.";
      }
    } finally {
      loading.value = false;
    }
  }
  async function publish(id: string) {
    actingId.value = id;
    try {
      await publishMarketplacePackage(id);
      await load();
      toast.success("Listing published.");
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Publish failed.";
      notifyApiError(err, { fallback: "Publish failed.", dedupeKey: "marketplace-manage-publish" });
    } finally {
      actingId.value = null;
    }
  }
  async function unpublish(id: string) {
    actingId.value = id;
    try {
      await unpublishMarketplacePackage(id);
      await load();
      toast.success("Listing unpublished.");
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unpublish failed.";
      notifyApiError(err, { fallback: "Unpublish failed.", dedupeKey: "marketplace-manage-unpublish" });
    } finally {
      actingId.value = null;
    }
  }
  mount(() => {
    void load();
  });
  const bindings = {
    canManageMarketplace,
    canPublishMarketplace,
    breadcrumbs,
    items,
    loading,
    forbidden,
    error,
    actingId,
  };
  return ($slots) => {
    const {
      canManageMarketplace,
      canPublishMarketplace,
      breadcrumbs,
      items,
      loading,
      forbidden,
      error,
      actingId,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Manage marketplace" />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="flex flex-col gap-6 p-4 md:p-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-[22px] font-semibold tracking-tight">Manage marketplace</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Create, publish, and curate catalogue listings.
                </p>
              </div>
              <Button asChild>
                <Link href={adminUrl("/marketplace/manage/create")}>Create listing</Link>
              </Button>
            </div>
            {forbidden ? (
              <p className="text-sm text-destructive">You do not have permission to manage the marketplace.</p>
            ) : error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : null}
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : !forbidden && items.length === 0 ? (
              <div className="text-sm text-muted-foreground">No catalogue listings yet.</div>
            ) : !forbidden ? (
              <ul className="divide-y rounded-lg border">
                {each(items, (item, __index) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <Link
                        href={adminUrl(`/marketplace/manage/${item.id}`)}
                        className="font-medium hover:underline"
                      >
                        {item.name}
                      </Link>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {item.package_type}
                        {" · "}
                        {item.listing_status}
                        {" · "}
                        {item.latest_version || "no version"}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link href={adminUrl(`/marketplace/packages/${item.id}`)}>View</Link>
                      </Button>
                      {canPublishMarketplace && item.listing_status !== "published" ? (
                        <Button
                          size="sm"
                          disabled={actingId === item.id}
                          onClick={($event: any) => {
                            publish(item.id);
                          }}
                        >
                          {" Publish "}
                        </Button>
                      ) : null}
                      {canPublishMarketplace && item.listing_status === "published" ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={actingId === item.id}
                          onClick={($event: any) => {
                            unpublish(item.id);
                          }}
                        >
                          {" Unpublish "}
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
