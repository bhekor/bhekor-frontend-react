import { Checkbox } from "@/components/ui/checkbox/Checkbox";
import { screen, viewValues, each, toggleValue, checkedValue } from "@/model";
import { Button } from "@/components/controls";
import { Input } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import { createMarketplacePackage, listMarketplaceCategories } from "@/lib/marketplace-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BreadcrumbItem } from "@/types";
import type { MarketplaceCategory } from "@/types/marketplace";
import { Head, router } from "@inertiajs/react";

import { mount, store, field } from "@/model";

const Create = screen(function CreateController(ctx) {
  const { canManageMarketplace } = useCmsPermissions();
  const breadcrumbs: BreadcrumbItem[] = [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Marketplace", href: adminUrl("/marketplace") },
    { title: "Manage", href: adminUrl("/marketplace/manage") },
    { title: "Create", href: adminUrl("/marketplace/manage/create") },
  ];
  const categories = field<MarketplaceCategory[]>([]);
  const error = field<string | null>(null);
  const saving = field(false);
  const form = store({
    package_key: "",
    package_type: "theme",
    name: "",
    slug: "",
    description: "",
    vendor: "",
    tags: "",
    category_keys: [] as string[],
    is_featured: false,
  });
  async function loadCategories() {
    try {
      categories.value = await listMarketplaceCategories();
    } catch {
      categories.value = [];
    }
  }
  function toggleCategory(key: string) {
    if (form.category_keys.includes(key)) {
      form.category_keys = form.category_keys.filter((item) => item !== key);
    } else {
      form.category_keys = [...form.category_keys, key];
    }
  }
  async function submit() {
    if (!canManageMarketplace.value) {
      return;
    }
    saving.value = true;
    error.value = null;
    try {
      const created = await createMarketplacePackage({
        package_key: form.package_key,
        package_type: form.package_type,
        name: form.name,
        slug: form.slug || undefined,
        description: form.description || null,
        vendor: form.vendor || null,
        tags: form.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
        category_keys: form.category_keys,
        is_featured: form.is_featured,
      });
      toast.success("Listing created.");
      router.visit(adminUrl(`/marketplace/manage/${created.id}`));
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to create listing.";
      notifyApiError(err, { fallback: "Unable to create listing.", dedupeKey: "marketplace-listing-create" });
    } finally {
      saving.value = false;
    }
  }
  mount(() => {
    void loadCategories();
  });
  const bindings = { canManageMarketplace, breadcrumbs, categories, error, saving, form };
  return ($slots) => {
    const { canManageMarketplace, breadcrumbs, categories, error, saving, form } = viewValues(bindings);
    return (
      <>
        <Head title="Create marketplace listing" />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 md:p-6">
            <div>
              <h1 className="text-[22px] font-semibold tracking-tight">Create listing</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Register a curated catalogue entry. Upload a version next.
              </p>
            </div>
            {!canManageMarketplace ? (
              <p className="text-sm text-destructive">You do not have permission to manage listings.</p>
            ) : error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : null}
            {canManageMarketplace ? (
              <form
                className="space-y-4"
                onSubmit={($event: any) => {
                  $event.preventDefault();
                  (submit as Function)($event);
                }}
              >
                <label className="block space-y-1 text-sm">
                  <span>Package key</span>
                  <Input
                    modelValue={form.package_key}
                    onUpdateModelValue={($value: any) => {
                      form.package_key = $value;
                    }}
                    required
                    placeholder="demo-theme or vendor.extension"
                  />
                </label>
                <label className="block space-y-1 text-sm">
                  <span>Package type</span>
                  <select
                    value={form.package_type ?? ""}
                    onChange={($event: any) => {
                      form.package_type = $event.target.value;
                    }}
                    className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    <option value="theme">theme</option>
                    <option value="starter_site">starter_site</option>
                    <option value="extension">extension</option>
                    <option value="template">template</option>
                    <option value="widget">widget</option>
                    <option value="component">component</option>
                  </select>
                </label>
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
                  <span>Slug (optional)</span>
                  <Input
                    modelValue={form.slug}
                    onUpdateModelValue={($value: any) => {
                      form.slug = $value;
                    }}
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
                  <span>Tags (comma-separated)</span>
                  <Input
                    modelValue={form.tags}
                    onUpdateModelValue={($value: any) => {
                      form.tags = $value;
                    }}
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
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving…" : "Create listing"}
                </Button>
              </form>
            ) : null}
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Create;
