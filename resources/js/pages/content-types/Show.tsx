import { screen, viewValues, each } from "@/model";
import InputError from "@/components/InputError";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import { ConfirmDialog } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Select, type SelectOption } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { Textarea } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import { deleteContentType, getContentType, updateContentType } from "@/lib/content-api";
import { listTaxonomies } from "@/lib/taxonomy-api";
import type { BreadcrumbItem } from "@/types";
import type { ContentType, ContentTypeFeatures } from "@/types/content";
import type { TaxonomyItem } from "@/types/taxonomy";
import { Head, Link, router } from "@inertiajs/react";

import { derived, mount, field } from "@/model";

const Show = screen(function ShowController(ctx) {
  const props = ctx.inputs<{ typeKey: string }>();
  const { canViewContent, canManageContentTypes } = useCmsPermissions();
  const type = field<ContentType | null>(null);
  const taxonomies = field<TaxonomyItem[]>([]);
  const loading = field(true);
  const saving = field(false);
  const error = field<string | null>(null);
  const flash = field<string | null>(null);
  const forbidden = field(false);
  const notFound = field(false);
  const fieldErrors = field<Record<string, string>>({});
  const confirmOpen = field(false);
  const orderSelectOptions: SelectOption[] = [
    { value: "-updated_at", label: "Updated (newest)" },
    { value: "updated_at", label: "Updated (oldest)" },
    { value: "-published_at", label: "Published (newest)" },
    { value: "published_at", label: "Published (oldest)" },
    { value: "title", label: "Title A–Z" },
    { value: "-title", label: "Title Z–A" },
    { value: "-created_at", label: "Created (newest)" },
    { value: "created_at", label: "Created (oldest)" },
  ];
  const featureKeys: { key: keyof ContentTypeFeatures; label: string }[] = [
    { key: "title", label: "Title" },
    { key: "body", label: "Rich-text body" },
    { key: "excerpt", label: "Excerpt" },
    { key: "featured_image", label: "Featured image" },
    { key: "author", label: "Author" },
    { key: "revisions", label: "Revisions" },
    { key: "custom_fields", label: "Custom fields" },
    { key: "taxonomies", label: "Taxonomies" },
  ];
  const form = field({
    name: "",
    singular_label: "",
    plural_label: "",
    description: "",
    is_enabled: true,
    publicly_queryable: true,
    has_archive: true,
    show_in_admin: true,
    default_order: "-updated_at",
    features: {
      title: true,
      body: true,
      excerpt: true,
      featured_image: true,
      author: true,
      revisions: true,
      custom_fields: true,
      taxonomies: true,
    } as ContentTypeFeatures,
    seo_title_template: "",
    seo_default_description: "",
    seo_default_robots_index: true as boolean | null,
    seo_default_robots_follow: true as boolean | null,
    taxonomies: [] as string[],
  });
  const breadcrumbs = derived<BreadcrumbItem[]>(() => [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Content types", href: adminUrl("/content-types") },
    { title: type.value?.name || props.typeKey, href: adminUrl(`/content-types/${props.typeKey}`) },
  ]);
  function applyType(item: ContentType) {
    type.value = item;
    const settings = item.settings;
    const features = item.features ?? settings?.features;
    form.value = {
      name: item.name,
      singular_label: item.singular_label || item.name,
      plural_label: item.plural_label || item.name,
      description: item.description ?? "",
      is_enabled: item.is_enabled,
      publicly_queryable: settings?.publicly_queryable ?? true,
      has_archive: settings?.has_archive ?? item.key !== "page",
      show_in_admin: settings?.show_in_admin ?? true,
      default_order: settings?.default_order ?? "-updated_at",
      features: {
        title: features?.title ?? true,
        body: features?.body ?? true,
        excerpt: features?.excerpt ?? true,
        featured_image: features?.featured_image ?? true,
        author: features?.author ?? true,
        revisions: features?.revisions ?? true,
        custom_fields: features?.custom_fields ?? true,
        taxonomies: features?.taxonomies ?? true,
      },
      seo_title_template: settings?.seo?.title_template ?? "",
      seo_default_description: settings?.seo?.default_description ?? "",
      seo_default_robots_index: settings?.seo?.default_robots_index ?? true,
      seo_default_robots_follow: settings?.seo?.default_robots_follow ?? true,
      taxonomies: [...(item.taxonomies ?? [])],
    };
  }
  async function load() {
    if (!canViewContent.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    notFound.value = false;
    try {
      const [item, taxonomyResult] = await Promise.all([
        getContentType(props.typeKey),
        listTaxonomies({ per_page: 100 }),
      ]);
      applyType(item);
      taxonomies.value = taxonomyResult.items;
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else if (err instanceof ApiClientError && err.status === 404) {
        notFound.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load content type.";
      }
    } finally {
      loading.value = false;
    }
  }
  function toggleTaxonomy(key: string, checked: boolean | "indeterminate") {
    const on = checked === true;
    if (on && !form.value.taxonomies.includes(key)) {
      form.value.taxonomies = [...form.value.taxonomies, key];
    } else if (!on) {
      form.value.taxonomies = form.value.taxonomies.filter((item) => item !== key);
    }
  }
  async function save() {
    if (!canManageContentTypes.value || !type.value) {
      return;
    }
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    flash.value = null;
    try {
      const updated = await updateContentType(type.value.key, {
        name: form.value.name,
        singular_label: form.value.singular_label,
        plural_label: form.value.plural_label,
        description: form.value.description || null,
        is_enabled: form.value.is_enabled,
        settings: {
          features: { ...form.value.features },
          publicly_queryable: form.value.publicly_queryable,
          has_archive: form.value.has_archive,
          show_in_admin: form.value.show_in_admin,
          default_order: form.value.default_order,
          seo: {
            title_template: form.value.seo_title_template || null,
            default_description: form.value.seo_default_description || null,
            default_robots_index: form.value.seo_default_robots_index,
            default_robots_follow: form.value.seo_default_robots_follow,
          },
        },
        taxonomies: form.value.taxonomies,
      });
      applyType(updated);
      flash.value = "Content type saved.";
    } catch (err) {
      if (err instanceof ApiClientError) {
        fieldErrors.value = apiFieldErrorsToMap(err);
        error.value = err.message;
      } else {
        error.value = "Unable to save content type.";
      }
    } finally {
      saving.value = false;
    }
  }
  function onDelete() {
    if (!canManageContentTypes.value || !type.value || type.value.is_builtin) {
      return;
    }
    confirmOpen.value = true;
  }
  async function runDelete() {
    if (!type.value) return;
    saving.value = true;
    confirmOpen.value = false;
    try {
      await deleteContentType(type.value.key);
      router.visit(adminUrl("/content-types"));
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to delete content type.";
      saving.value = false;
    }
  }
  mount(load);
  const bindings = {
    props,
    canViewContent,
    canManageContentTypes,
    type,
    taxonomies,
    loading,
    saving,
    error,
    flash,
    forbidden,
    notFound,
    fieldErrors,
    confirmOpen,
    orderSelectOptions,
    featureKeys,
    form,
    breadcrumbs,
  };
  return ($slots) => {
    const {
      props,
      canViewContent,
      canManageContentTypes,
      type,
      taxonomies,
      loading,
      saving,
      error,
      flash,
      forbidden,
      notFound,
      fieldErrors,
      confirmOpen,
      orderSelectOptions,
      featureKeys,
      form,
      breadcrumbs,
    } = viewValues(bindings);
    const { typeKey } = props;
    return (
      <>
        <Head title={type?.name ? `${type.name} content type` : "Content type"} />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-xl font-semibold tracking-tight">{type?.name || props.typeKey}</h1>
                <p className="text-sm text-muted-foreground">
                  {" Key "}
                  <code className="text-xs">{props.typeKey}</code>
                  {type?.is_builtin ? <span>{" · Built-in"}</span> : null}
                </p>
              </div>
              <div className="flex gap-2">
                <Button asChild variant="outline">
                  <Link href={adminUrl(`/content-types/${props.typeKey}/fields`)}>Custom fields</Link>
                </Button>
                <Button asChild variant="ghost">
                  <Link href={adminUrl("/content-types")}>Back</Link>
                </Button>
              </div>
            </div>
            {forbidden ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100">
                {" You do not have permission to view this content type. "}
              </div>
            ) : notFound ? (
              <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
                Content type not found.
              </div>
            ) : loading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-64 w-full" />
              </div>
            ) : type ? (
              <>
                {error ? <p className="text-sm text-destructive">{error}</p> : null}
                {flash ? <p className="text-sm text-emerald-600 dark:text-emerald-400">{flash}</p> : null}
                <fieldset disabled={!canManageContentTypes || saving} className="space-y-6">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="grid gap-2">
                      <Label htmlFor="name">Name</Label>
                      <Input
                        id="name"
                        modelValue={form.name}
                        onUpdateModelValue={($value: any) => {
                          form.name = $value;
                        }}
                      />
                      <InputError message={fieldErrors.name} />
                    </div>
                    <div className="grid gap-2">
                      <Label>Machine key</Label>
                      <Input modelValue={type.key} disabled />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="singular">Singular label</Label>
                      <Input
                        id="singular"
                        modelValue={form.singular_label}
                        onUpdateModelValue={($value: any) => {
                          form.singular_label = $value;
                        }}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="plural">Plural label</Label>
                      <Input
                        id="plural"
                        modelValue={form.plural_label}
                        onUpdateModelValue={($value: any) => {
                          form.plural_label = $value;
                        }}
                      />
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      modelValue={form.description}
                      onUpdateModelValue={($value: any) => {
                        form.description = $value;
                      }}
                      rows={3}
                    />
                  </div>
                  <div className="space-y-3">
                    <h2 className="text-sm font-medium">Features</h2>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {each(featureKeys, (feature, __index) => (
                        <label key={feature.key} className="flex items-center gap-2 text-sm">
                          <Checkbox
                            checked={form.features[feature.key]}
                            onUpdateChecked={($event: any) => {
                              form.features[feature.key] = $event === true;
                            }}
                          />{" "}
                          {feature.label}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-3">
                    <h2 className="text-sm font-medium">{"Visibility & archives"}</h2>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={form.is_enabled}
                        onUpdateChecked={($event: any) => {
                          form.is_enabled = $event === true;
                        }}
                      />
                      {" Enabled "}
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={form.publicly_queryable}
                        onUpdateChecked={($event: any) => {
                          form.publicly_queryable = $event === true;
                        }}
                      />
                      {" Publicly queryable "}
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={form.has_archive}
                        onUpdateChecked={($event: any) => {
                          form.has_archive = $event === true;
                        }}
                      />
                      {" Has public archive "}
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={form.show_in_admin}
                        onUpdateChecked={($event: any) => {
                          form.show_in_admin = $event === true;
                        }}
                      />
                      {" Show in admin navigation "}
                    </label>
                    <div className="grid max-w-xs gap-2">
                      <Label htmlFor="order">Default ordering</Label>
                      <Select
                        id="order"
                        modelValue={form.default_order}
                        onUpdateModelValue={($value: any) => {
                          form.default_order = $value;
                        }}
                        options={orderSelectOptions}
                        aria-label="Default ordering"
                        size="sm"
                        className="w-full"
                      />
                    </div>
                  </div>
                  <div className="space-y-3">
                    <h2 className="text-sm font-medium">SEO defaults</h2>
                    <p className="text-xs text-muted-foreground">
                      {" Applied when individual content items do not set their own SEO overrides. Placeholders: "}
                      <code className="text-xs">{"{title}"}</code>
                      {", "}
                      <code className="text-xs">{"{site_name}"}</code>
                      {", "}
                      <code className="text-xs">{"{separator}"}</code>
                      {", "}
                      <code className="text-xs">{"{type}"}</code>
                      {". "}
                    </p>
                    <div className="grid gap-2">
                      <Label htmlFor="seo-template">Title template</Label>
                      <Input
                        id="seo-template"
                        modelValue={form.seo_title_template}
                        onUpdateModelValue={($value: any) => {
                          form.seo_title_template = $value;
                        }}
                        placeholder="{title} | {site_name}"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="seo-desc">Default meta description</Label>
                      <Textarea
                        id="seo-desc"
                        modelValue={form.seo_default_description}
                        onUpdateModelValue={($value: any) => {
                          form.seo_default_description = $value;
                        }}
                        rows={2}
                      />
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={form.seo_default_robots_index !== false}
                        onUpdateChecked={($event: any) => {
                          form.seo_default_robots_index = $event === true;
                        }}
                      />
                      {" Index by default "}
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={form.seo_default_robots_follow !== false}
                        onUpdateChecked={($event: any) => {
                          form.seo_default_robots_follow = $event === true;
                        }}
                      />
                      {" Follow links by default "}
                    </label>
                  </div>
                  <div className="space-y-3">
                    <h2 className="text-sm font-medium">Supported taxonomies</h2>
                    <p className="text-xs text-muted-foreground">
                      Removing a taxonomy is blocked when content of this type still uses its terms.
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {each(taxonomies, (taxonomy, __index) => (
                        <label key={taxonomy.key} className="flex items-center gap-2 text-sm">
                          <Checkbox
                            checked={form.taxonomies.includes(taxonomy.key)}
                            onUpdateChecked={($event: any) => {
                              toggleTaxonomy(taxonomy.key, $event);
                            }}
                          />{" "}
                          {taxonomy.name} <span className="text-xs text-muted-foreground">({taxonomy.key})</span>
                        </label>
                      ))}
                    </div>
                    <InputError message={fieldErrors.taxonomies} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" disabled={saving} onClick={save}>
                      Save
                    </Button>
                    {canManageContentTypes && !type.is_builtin ? (
                      <Button type="button" variant="destructive" disabled={saving} onClick={onDelete}>
                        {" Delete "}
                      </Button>
                    ) : null}
                  </div>
                </fieldset>
              </>
            ) : null}
          </div>
          <ConfirmDialog
            open={confirmOpen}
            onUpdateOpen={($value: any) => {
              bindings.confirmOpen.value = $value;
            }}
            title="Delete content type?"
            description={`Delete “${type?.name ?? props.typeKey}”? This cannot be undone.`}
            confirmLabel="Delete"
            variant="destructive"
            loading={saving}
            onConfirm={runDelete}
          />
        </AppLayout>
      </>
    );
  };
});
export default Show;
