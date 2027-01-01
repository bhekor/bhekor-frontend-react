import { Checkbox } from "@/components/ui/checkbox/Checkbox";
import { screen, viewValues, scopeRef, each, toggleValue, checkedValue } from "@/model";
import { Button } from "@/components/controls";
import { Input } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import {
  getMarketplacePackage,
  listMarketplaceCategories,
  publishMarketplacePackage,
  registerMarketplaceVersion,
  unpublishMarketplacePackage,
  updateMarketplacePackage,
  validateMarketplacePackage,
} from "@/lib/marketplace-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BreadcrumbItem } from "@/types";
import type { MarketplaceCategory, MarketplacePackage } from "@/types/marketplace";
import { Head, Link } from "@inertiajs/react";

import { derived, mount, store, field } from "@/model";

const Edit = screen(function EditController(ctx) {
  const props = ctx.inputs<{ packageId: string }>();
  const { canManageMarketplace, canPublishMarketplace, canManageMarketplaceVersions, canUploadMarketplace } =
    useCmsPermissions();
  const item = field<MarketplacePackage | null>(null);
  const categories = field<MarketplaceCategory[]>([]);
  const loading = field(true);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const message = field<string | null>(null);
  const saving = field(false);
  const uploading = field(false);
  const version = field("1.0.0");
  const publishVersion = field(true);
  const fileInput = field<HTMLInputElement | null>(null);
  const form = store({
    name: "",
    description: "",
    vendor: "",
    tags: "",
    category_keys: [] as string[],
    is_featured: false,
    changelog: "",
  });
  const breadcrumbs = derived<BreadcrumbItem[]>(() => [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Marketplace", href: adminUrl("/marketplace") },
    { title: "Manage", href: adminUrl("/marketplace/manage") },
    { title: item.value?.name || "Edit", href: adminUrl(`/marketplace/manage/${props.packageId}`) },
  ]);
  function applyItem(packageItem: MarketplacePackage) {
    item.value = packageItem;
    form.name = packageItem.name;
    form.description = packageItem.description || "";
    form.vendor = packageItem.vendor || "";
    form.tags = (packageItem.tags || []).join(", ");
    form.category_keys = (packageItem.categories || []).map((category) => category.key);
    form.is_featured = packageItem.is_featured;
    form.changelog = packageItem.changelog || "";
  }
  async function load() {
    if (!canManageMarketplace.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      const [packageItem, cats] = await Promise.all([
        getMarketplacePackage(props.packageId),
        listMarketplaceCategories(),
      ]);
      categories.value = cats;
      applyItem(packageItem);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load listing.";
      }
    } finally {
      loading.value = false;
    }
  }
  function toggleCategory(key: string) {
    if (form.category_keys.includes(key)) {
      form.category_keys = form.category_keys.filter((itemKey) => itemKey !== key);
    } else {
      form.category_keys = [...form.category_keys, key];
    }
  }
  async function save() {
    if (!item.value) return;
    saving.value = true;
    error.value = null;
    message.value = null;
    try {
      const updated = await updateMarketplacePackage(item.value.id, {
        name: form.name,
        description: form.description || null,
        vendor: form.vendor || null,
        tags: form.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
        category_keys: form.category_keys,
        is_featured: form.is_featured,
        changelog: form.changelog || null,
      });
      applyItem(updated);
      message.value = "Listing updated.";
      toast.success(message.value);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Update failed.";
      notifyApiError(err, { fallback: "Update failed.", dedupeKey: "marketplace-listing-update" });
    } finally {
      saving.value = false;
    }
  }
  async function uploadVersion(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !item.value || !(canManageMarketplaceVersions.value || canUploadMarketplace.value)) {
      return;
    }
    uploading.value = true;
    error.value = null;
    message.value = null;
    try {
      await registerMarketplaceVersion(item.value.id, file, {
        version: version.value,
        publish: publishVersion.value ? "1" : "0",
      });
      message.value = "Version registered and validated.";
      toast.success(message.value);
      await load();
    } catch (err) {
      const body = err as { error?: { message?: string } };
      error.value =
        body?.error?.message || (err instanceof ApiClientError ? err.message : "Version upload failed.");
      notifyApiError(err, { fallback: "Version upload failed.", dedupeKey: "marketplace-version-upload" });
    } finally {
      uploading.value = false;
      input.value = "";
    }
  }
  async function validateLatest() {
    if (!item.value) return;
    try {
      const report = await validateMarketplacePackage(item.value.id);
      message.value = `Validation ${(report.validation as { passed?: boolean })?.passed ? "passed" : "failed"}.`;
      if ((report.validation as { passed?: boolean })?.passed) toast.success(message.value);
      else toast.warning(message.value);
      await load();
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Validation failed.";
      notifyApiError(err, { fallback: "Validation failed.", dedupeKey: "marketplace-validate" });
    }
  }
  async function publish() {
    if (!item.value || !canPublishMarketplace.value) return;
    try {
      applyItem(await publishMarketplacePackage(item.value.id));
      message.value = "Listing published.";
      toast.success(message.value);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Publish failed.";
      notifyApiError(err, { fallback: "Publish failed.", dedupeKey: "marketplace-edit-publish" });
    }
  }
  async function unpublish() {
    if (!item.value || !canPublishMarketplace.value) return;
    try {
      applyItem(await unpublishMarketplacePackage(item.value.id));
      message.value = "Listing unpublished.";
      toast.success(message.value);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unpublish failed.";
      notifyApiError(err, { fallback: "Unpublish failed.", dedupeKey: "marketplace-edit-unpublish" });
    }
  }
  mount(() => {
    void load();
  });
  const bindings = {
    props,
    canManageMarketplace,
    canPublishMarketplace,
    canManageMarketplaceVersions,
    canUploadMarketplace,
    item,
    categories,
    loading,
    forbidden,
    error,
    message,
    saving,
    uploading,
    version,
    publishVersion,
    fileInput,
    form,
    breadcrumbs,
  };
  return ($slots) => {
    const {
      props,
      canManageMarketplace,
      canPublishMarketplace,
      canManageMarketplaceVersions,
      canUploadMarketplace,
      item,
      categories,
      loading,
      forbidden,
      error,
      message,
      saving,
      uploading,
      version,
      publishVersion,
      fileInput,
      form,
      breadcrumbs,
    } = viewValues(bindings);
    const { packageId } = props;
    return (
      <>
        <Head title={item?.name ? `Manage ${item.name}` : "Manage listing"} />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 md:p-6">
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-1/2" />
                <Skeleton className="h-40 w-full" />
              </div>
            ) : forbidden ? (
              <p className="text-sm text-destructive">You do not have permission to manage this listing.</p>
            ) : item ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h1 className="text-[22px] font-semibold tracking-tight">{item.name}</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {item.package_type}
                      {" · "}
                      {item.listing_status}
                      {" · "}
                      {item.package_key}
                    </p>
                  </div>
                  <Button asChild variant="outline">
                    <Link href={adminUrl(`/marketplace/packages/${item.id}`)}>Catalogue view</Link>
                  </Button>
                </div>
                {error ? <p className="text-sm text-destructive">{error}</p> : null}
                {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
                <form
                  className="space-y-4 rounded-lg border p-4"
                  onSubmit={($event: any) => {
                    $event.preventDefault();
                    (save as Function)($event);
                  }}
                >
                  <h2 className="font-medium">Listing metadata</h2>
                  <label className="block space-y-1 text-sm">
                    <span>Name</span>
                    <Input
                      modelValue={form.name}
                      onUpdateModelValue={($value: any) => {
                        form.name = $value;
                      }}
                      required
                    />
                  </label>
                  <label className="block space-y-1 text-sm">
                    <span>Vendor</span>
                    <Input
                      modelValue={form.vendor}
                      onUpdateModelValue={($value: any) => {
                        form.vendor = $value;
                      }}
                    />
                  </label>
                  <label className="block space-y-1 text-sm">
                    <span>Description</span>
                    <textarea
                      value={form.description ?? ""}
                      onChange={($event: any) => {
                        form.description = $event.target.value;
                      }}
                      className="min-h-24 w-full rounded-md border bg-background p-3 text-sm"
                    />
                  </label>
                  <label className="block space-y-1 text-sm">
                    <span>Tags</span>
                    <Input
                      modelValue={form.tags}
                      onUpdateModelValue={($value: any) => {
                        form.tags = $value;
                      }}
                    />
                  </label>
                  <label className="block space-y-1 text-sm">
                    <span>Changelog</span>
                    <textarea
                      value={form.changelog ?? ""}
                      onChange={($event: any) => {
                        form.changelog = $event.target.value;
                      }}
                      className="min-h-24 w-full rounded-md border bg-background p-3 text-sm"
                    />
                  </label>
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-medium">Categories</legend>
                    {each(categories, (category, __index) => (
                      <label key={category.key} className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={form.category_keys.includes(category.key)}
                          onChange={($event: any) => {
                            toggleCategory(category.key);
                          }}
                        />{" "}
                        {category.name}
                      </label>
                    ))}
                  </fieldset>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={checkedValue(form.is_featured, "on")}
                      onChange={($event: any) => {
                        form.is_featured = toggleValue(form.is_featured, "on", $event.target.checked);
                      }}
                    />
                    {" Featured "}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" disabled={saving}>
                      {saving ? "Saving…" : "Save changes"}
                    </Button>
                    {canPublishMarketplace && item.listing_status !== "published" ? (
                      <Button type="button" onClick={publish}>
                        {" Publish "}
                      </Button>
                    ) : null}
                    {canPublishMarketplace && item.listing_status === "published" ? (
                      <Button type="button" variant="secondary" onClick={unpublish}>
                        {" Unpublish "}
                      </Button>
                    ) : null}
                    <Button type="button" variant="outline" onClick={validateLatest}>
                      Validate latest version
                    </Button>
                  </div>
                </form>
                <section className="space-y-4 rounded-lg border p-4">
                  <h2 className="font-medium">Register version</h2>
                  <p className="text-sm text-muted-foreground">
                    {
                      " Upload a ZIP archive. Existing theme/extension validators run before the version is stored. Publication does not install or activate the package. "
                    }
                  </p>
                  <label className="block space-y-1 text-sm">
                    <span>Semantic version</span>
                    <Input
                      modelValue={version}
                      onUpdateModelValue={($value: any) => {
                        bindings.version.value = $value;
                      }}
                    />
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={checkedValue(publishVersion, "on")}
                      onChange={($event: any) => {
                        bindings.publishVersion.value = toggleValue(publishVersion, "on", $event.target.checked);
                      }}
                    />
                    {" Mark version published after validation "}
                  </label>
                  <input
                    ref={scopeRef(bindings.fileInput)}
                    type="file"
                    accept=".zip,application/zip"
                    className="hidden"
                    onChange={(event: any) => uploadVersion(event.nativeEvent)}
                  />
                  <Button
                    type="button"
                    disabled={uploading || !(canManageMarketplaceVersions || canUploadMarketplace)}
                    onClick={($event: any) => {
                      fileInput?.click();
                    }}
                  >
                    {uploading ? "Uploading…" : "Upload package ZIP"}
                  </Button>
                  {item.versions?.length ? (
                    <ul className="divide-y text-sm">
                      {each(item.versions, (entry, __index) => (
                        <li key={entry.id} className="flex flex-wrap justify-between gap-2 py-2">
                          <span>{entry.version}</span>
                          <span className="text-muted-foreground">
                            {entry.publication_status}
                            {" · "}
                            {entry.validation_passed ? "validated" : "failed"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              </>
            ) : null}
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Edit;
