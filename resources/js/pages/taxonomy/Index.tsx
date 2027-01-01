import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import InputError from "@/components/InputError";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { Textarea } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import { listContentTypes } from "@/lib/content-api";
import { slugify } from "@/lib/slug";
import { createTaxonomy, listTaxonomies, updateTaxonomy } from "@/lib/taxonomy-api";
import type { ContentType } from "@/types/content";
import type { TaxonomyItem } from "@/types/taxonomy";
import { Head, Link } from "@inertiajs/react";

import {
  Check,
  CheckCircle2,
  ChevronRight,
  FolderTree,
  Lightbulb,
  Plus,
  Power,
  Search,
  Tags,
  X,
  XCircle,
} from "lucide-react";
import { derived, mount, field } from "@/model";

const Index = screen(function IndexController(ctx) {
  const { canViewTaxonomy, canCreateTaxonomy, canUpdateTaxonomy } = useCmsPermissions();
  const items = field<TaxonomyItem[]>([]);
  const contentTypes = field<ContentType[]>([]);
  const loading = field(true);
  const saving = field(false);
  const error = field<string | null>(null);
  const flash = field<string | null>(null);
  const forbidden = field(false);
  const fieldErrors = field<Record<string, string>>({});
  const showCreate = field(false);
  const editingKey = field<string | null>(null);
  const search = field("");
  const form = field({
    key: "",
    name: "",
    singular_label: "",
    plural_label: "",
    description: "",
    is_hierarchical: false,
    is_enabled: true,
    content_types: [] as string[],
  });
  const keyManual = field(false);
  const editingItem = derived(() => items.value.find((item) => item.key === editingKey.value) ?? null);
  const filteredItems = derived(() => {
    const query = search.value.trim().toLowerCase();
    if (!query) {
      return items.value;
    }
    return items.value.filter(
      (item) =>
        item.name.toLowerCase().includes(query) ||
        item.key.toLowerCase().includes(query) ||
        (item.description ?? "").toLowerCase().includes(query),
    );
  });
  const enabledCount = derived(() => items.value.filter((item) => item.is_enabled).length);
  const hierarchicalCount = derived(() => items.value.filter((item) => item.is_hierarchical).length);
  async function load() {
    if (!canViewTaxonomy.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }

    loading.value = true;
    error.value = null;
    forbidden.value = false;

    try {
      const [taxonomyResult, types] = await Promise.all([
        listTaxonomies({ sort: "name", per_page: 100 }),
        listContentTypes(),
      ]);
      items.value = taxonomyResult.items;
      contentTypes.value = types;
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load taxonomies.";
      }
    } finally {
      loading.value = false;
    }
  }
  function resetForm() {
    form.value = {
      key: "",
      name: "",
      singular_label: "",
      plural_label: "",
      description: "",
      is_hierarchical: false,
      is_enabled: true,
      content_types: contentTypes.value.filter((type) => type.key === "post").map((type) => type.key),
    };
    keyManual.value = false;
    fieldErrors.value = {};
    editingKey.value = null;
  }
  function openCreate() {
    resetForm();
    showCreate.value = true;
    flash.value = null;
  }
  function openEdit(item: TaxonomyItem) {
    editingKey.value = item.key;
    showCreate.value = true;
    form.value = {
      key: item.key,
      name: item.name,
      singular_label: item.singular_label ?? item.name,
      plural_label: item.plural_label ?? item.name,
      description: item.description ?? "",
      is_hierarchical: item.is_hierarchical,
      is_enabled: item.is_enabled,
      content_types: [...item.content_types],
    };
    keyManual.value = true;
    fieldErrors.value = {};
    flash.value = null;
  }
  function closeForm() {
    showCreate.value = false;
    resetForm();
  }
  function onNameInput(value: string | number) {
    form.value.name = String(value);
    if (!keyManual.value && !editingKey.value) {
      form.value.key = slugify(form.value.name).replace(/-/g, "_").slice(0, 64);
      form.value.singular_label = form.value.name;
      form.value.plural_label = form.value.name ? `${form.value.name}` : "";
    }
  }
  function toggleContentType(key: string, checked: boolean | "indeterminate") {
    const on = checked === true;
    if (on && !form.value.content_types.includes(key)) {
      form.value.content_types = [...form.value.content_types, key];
    } else if (!on) {
      form.value.content_types = form.value.content_types.filter((item) => item !== key);
    }
  }
  async function save() {
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    flash.value = null;

    try {
      if (editingKey.value) {
        if (!canUpdateTaxonomy.value) {
          return;
        }
        const updated = await updateTaxonomy(editingKey.value, {
          name: form.value.name,
          singular_label: form.value.singular_label || form.value.name,
          plural_label: form.value.plural_label || form.value.name,
          description: form.value.description || null,
          is_hierarchical: form.value.is_hierarchical,
          is_enabled: form.value.is_enabled,
          content_types: form.value.content_types,
        });
        items.value = items.value.map((item) => (item.key === updated.key ? updated : item));
        flash.value = "Taxonomy updated.";
      } else {
        if (!canCreateTaxonomy.value) {
          return;
        }
        const created = await createTaxonomy({
          key: form.value.key,
          name: form.value.name,
          singular_label: form.value.singular_label || form.value.name,
          plural_label: form.value.plural_label || form.value.name,
          description: form.value.description || null,
          is_hierarchical: form.value.is_hierarchical,
          is_enabled: form.value.is_enabled,
          content_types: form.value.content_types,
        });
        items.value = [...items.value, created].sort((a, b) => a.name.localeCompare(b.name));
        flash.value = "Taxonomy created.";
      }
      closeForm();
    } catch (err) {
      if (err instanceof ApiClientError) {
        fieldErrors.value = apiFieldErrorsToMap(err);
        error.value = err.message;
      } else {
        error.value = "Unable to save taxonomy.";
      }
    } finally {
      saving.value = false;
    }
  }
  async function toggleEnabled(item: TaxonomyItem) {
    if (!canUpdateTaxonomy.value) {
      return;
    }
    try {
      const updated = await updateTaxonomy(item.key, { is_enabled: !item.is_enabled });
      items.value = items.value.map((row) => (row.key === updated.key ? updated : row));
      flash.value = updated.is_enabled ? `“${updated.name}” enabled.` : `“${updated.name}” disabled.`;
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to update taxonomy.";
    }
  }
  mount(load);
  const bindings = {
    canViewTaxonomy,
    canCreateTaxonomy,
    canUpdateTaxonomy,
    items,
    contentTypes,
    loading,
    saving,
    error,
    flash,
    forbidden,
    fieldErrors,
    showCreate,
    editingKey,
    search,
    form,
    keyManual,
    editingItem,
    filteredItems,
    enabledCount,
    hierarchicalCount,
  };
  return ($slots) => {
    const {
      canViewTaxonomy,
      canCreateTaxonomy,
      canUpdateTaxonomy,
      items,
      contentTypes,
      loading,
      saving,
      error,
      flash,
      forbidden,
      fieldErrors,
      showCreate,
      editingKey,
      search,
      form,
      keyManual,
      editingItem,
      filteredItems,
      enabledCount,
      hierarchicalCount,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Taxonomies" />
        <AppLayout>
          <div className="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main className="mx-auto min-h-[calc(100vh-62px)] max-w-[1700px] bg-[#f8f7fb] p-4 text-[#17152b] md:p-6 xl:p-7">
              <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-4">
                  <div className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#efe6ff] text-violet-700">
                    <Tags className="size-[22px]" />
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-[22px] font-extrabold leading-tight tracking-[-.03em]">Taxonomies</h1>
                    <p className="mt-1 text-[14px] font-medium text-[#4b4663]">
                      {" Manage categories, tags, and custom taxonomies for your content. "}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {canCreateTaxonomy ? (
                    <Button
                      type="button"
                      className="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                      onClick={openCreate}
                    >
                      <Plus className="mr-2 size-[17px]" />
                      {" Create taxonomy "}
                    </Button>
                  ) : null}
                </div>
              </header>
              {forbidden ? (
                <div className="mb-4 flex items-start gap-3 rounded-[14px] border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-950">
                  <XCircle className="mt-0.5 size-4 shrink-0" />
                  {" You do not have permission to view taxonomies. "}
                </div>
              ) : loading ? (
                <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
                  <div className="space-y-3">
                    <Skeleton className="h-24 w-full rounded-[15px]" />
                    <Skeleton className="h-24 w-full rounded-[15px]" />
                    <Skeleton className="h-24 w-full rounded-[15px]" />
                  </div>
                  <Skeleton className="h-56 w-full rounded-[15px]" />
                </div>
              ) : (
                <>
                  {error || flash ? (
                    <div className="mb-4 space-y-2">
                      {error ? (
                        <div className="flex items-start justify-between gap-3 rounded-[14px] border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800">
                          <span className="flex items-start gap-2">
                            <XCircle className="mt-0.5 size-4 shrink-0" /> {error}
                          </span>
                          <button
                            type="button"
                            className="rounded p-1 hover:bg-red-100"
                            aria-label="Dismiss"
                            onClick={($event: any) => {
                              bindings.error.value = null;
                            }}
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                      ) : null}
                      {flash ? (
                        <div className="flex items-start justify-between gap-3 rounded-[14px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-900">
                          <span className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> {flash}
                          </span>
                          <button
                            type="button"
                            className="rounded p-1 hover:bg-emerald-100"
                            aria-label="Dismiss"
                            onClick={($event: any) => {
                              bindings.flash.value = null;
                            }}
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                  <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
                    <div className="min-w-0 space-y-4">
                      {showCreate ? (
                        <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h2 className="text-[16px] font-extrabold">
                                {editingItem ? `Edit ${editingItem.name}` : "Create custom taxonomy"}
                              </h2>
                              <p className="mt-1 text-[13px] text-[#5b5674]">
                                {editingItem
                                  ? "Update labels, structure, and content type assignments."
                                  : "Define a new taxonomy and choose where it applies."}
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              className="h-9 rounded-[8px] border-[#ded9eb] bg-white px-3 text-[12px]"
                              disabled={saving}
                              onClick={closeForm}
                            >
                              {" Cancel "}
                            </Button>
                          </div>
                          <div className="grid gap-4 md:grid-cols-2">
                            <div className="grid gap-2">
                              <Label htmlFor="tax-name" className="text-[12px] font-semibold text-[#4b4663]">
                                Name
                              </Label>
                              <Input
                                id="tax-name"
                                className="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                modelValue={form.name}
                                onUpdateModelValue={onNameInput}
                              />
                              <InputError message={fieldErrors.name} />
                            </div>
                            <div className="grid gap-2">
                              <Label htmlFor="tax-key" className="text-[12px] font-semibold text-[#4b4663]">
                                Key
                              </Label>
                              <Input
                                id="tax-key"
                                modelValue={form.key}
                                onUpdateModelValue={(arg: any) => {
                                  (($value: any) => {
                                    form.key = $value;
                                  })(arg);
                                  (
                                    (($event: any) => {
                                      bindings.keyManual.value = true;
                                    }) as Function
                                  )(arg);
                                }}
                                className="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                disabled={!!editingKey}
                              />
                              <InputError message={fieldErrors.key} />
                            </div>
                            <div className="grid gap-2">
                              <Label htmlFor="tax-singular" className="text-[12px] font-semibold text-[#4b4663]">
                                {" Singular label "}
                              </Label>
                              <Input
                                id="tax-singular"
                                modelValue={form.singular_label}
                                onUpdateModelValue={($value: any) => {
                                  form.singular_label = $value;
                                }}
                                className="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label htmlFor="tax-plural" className="text-[12px] font-semibold text-[#4b4663]">
                                {" Plural label "}
                              </Label>
                              <Input
                                id="tax-plural"
                                modelValue={form.plural_label}
                                onUpdateModelValue={($value: any) => {
                                  form.plural_label = $value;
                                }}
                                className="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                              />
                            </div>
                          </div>
                          <div className="mt-4 grid gap-2">
                            <Label htmlFor="tax-description" className="text-[12px] font-semibold text-[#4b4663]">
                              {" Description "}
                            </Label>
                            <Textarea
                              id="tax-description"
                              modelValue={form.description}
                              onUpdateModelValue={($value: any) => {
                                form.description = $value;
                              }}
                              rows={2}
                              className="rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                            />
                          </div>
                          <div className="mt-4 flex flex-wrap gap-5">
                            <label className="flex items-center gap-2 text-[13px] font-medium text-[#302d45]">
                              <Checkbox
                                checked={form.is_hierarchical}
                                onUpdateChecked={($value: any) => {
                                  form.is_hierarchical = $value;
                                }}
                                disabled={!!editingKey && ["category", "tag"].includes(editingKey)}
                              />
                              {" Hierarchical "}
                            </label>
                            <label className="flex items-center gap-2 text-[13px] font-medium text-[#302d45]">
                              <Checkbox
                                checked={form.is_enabled}
                                onUpdateChecked={($value: any) => {
                                  form.is_enabled = $value;
                                }}
                              />
                              {" Enabled "}
                            </label>
                          </div>
                          <div className="mt-5 space-y-2">
                            <Label className="text-[12px] font-semibold text-[#4b4663]">
                              {" Applicable content types "}
                            </Label>
                            <div className="flex flex-wrap gap-2">
                              {each(contentTypes, (type, __index) => (
                                <label
                                  key={type.key}
                                  className={cx(
                                    "inline-flex cursor-pointer items-center gap-2 rounded-[10px] border border-[#efedf3] bg-[#faf9fd] px-3 py-2 text-[12px] font-semibold text-[#302d45] transition hover:border-violet-200",
                                    cx(
                                      form.content_types.includes(type.key)
                                        ? "border-violet-300 bg-[#fbf8ff] text-violet-800"
                                        : "",
                                    ),
                                  )}
                                >
                                  <Checkbox
                                    checked={form.content_types.includes(type.key)}
                                    onUpdateChecked={(value: boolean) => toggleContentType(type.key, value)}
                                  />{" "}
                                  {type.name}
                                </label>
                              ))}
                            </div>
                            <InputError message={fieldErrors.content_types} />
                          </div>
                          <div className="mt-5 flex flex-wrap gap-2">
                            <Button
                              type="button"
                              className="h-10 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                              disabled={saving}
                              onClick={save}
                            >
                              {saving ? "Saving…" : "Save taxonomy"}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              className="h-10 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                              disabled={saving}
                              onClick={closeForm}
                            >
                              {" Cancel "}
                            </Button>
                          </div>
                        </section>
                      ) : null}
                      <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                          <div>
                            <h2 className="text-[16px] font-extrabold">Registered taxonomies</h2>
                            <p className="mt-1 text-[13px] text-[#5b5674]">
                              {" Open a taxonomy to manage its terms. "}
                            </p>
                          </div>
                          <label className="relative w-full max-w-[280px]">
                            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8a859f]" />
                            <Input
                              modelValue={search}
                              onUpdateModelValue={($value: any) => {
                                bindings.search.value = $value;
                              }}
                              className="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] pl-9 focus-visible:ring-violet-400"
                              placeholder="Search taxonomies…"
                            />
                          </label>
                        </div>
                        {filteredItems.length ? (
                          <div className="space-y-2.5">
                            {each(filteredItems, (item, __index) => (
                              <article
                                key={item.key}
                                className="rounded-[14px] border border-[#efedf3] bg-[#faf9fd] p-4 transition hover:border-violet-200 hover:bg-[#fbf8ff]"
                              >
                                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                                  <div className="flex min-w-0 gap-3">
                                    <div className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#efe6ff] text-violet-700">
                                      <Dynamic as={item.is_hierarchical ? FolderTree : Tags} className="size-5" />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <Link
                                          href={adminUrl(`/taxonomies/${item.key}`)}
                                          className="truncate text-[15px] font-extrabold text-[#171626] hover:text-violet-700"
                                        >
                                          {item.name}
                                        </Link>
                                        <span
                                          className={cx(
                                            "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                                            cx(
                                              item.is_enabled
                                                ? "bg-[#d8fbe3] text-[#087536]"
                                                : "bg-[#f1eff7] text-[#66637a]",
                                            ),
                                          )}
                                        >
                                          {item.is_enabled ? "Enabled" : "Disabled"}
                                        </span>
                                        {item.is_builtin ? (
                                          <span className="rounded-full bg-[#e8f1ff] px-2.5 py-0.5 text-[10px] font-bold text-[#1d4ed8]">
                                            {" Built-in "}
                                          </span>
                                        ) : null}
                                        <span className="rounded-full bg-[#efe6ff] px-2.5 py-0.5 text-[10px] font-bold text-violet-800">
                                          {item.is_hierarchical ? "Hierarchical" : "Flat"}
                                        </span>
                                      </div>
                                      <p className="mt-1.5 text-[12px] text-[#5b5674]">
                                        <code className="rounded bg-white px-1.5 py-0.5 text-[11px]">
                                          {item.key}
                                        </code>
                                        {item.description ? (
                                          <span>
                                            {" · "}
                                            {item.description}
                                          </span>
                                        ) : null}
                                      </p>
                                      {item.content_types?.length ? (
                                        <div className="mt-2 flex flex-wrap gap-1.5">
                                          {each(item.content_types, (typeKey, __index) => (
                                            <span
                                              key={typeKey}
                                              className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#4b4663]"
                                            >
                                              {typeKey}
                                            </span>
                                          ))}
                                        </div>
                                      ) : (
                                        <p className="mt-2 text-[11px] font-medium text-[#8a859f]">
                                          {" No content types assigned "}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap gap-2 sm:justify-end">
                                    <Button
                                      asChild
                                      className="h-9 rounded-[8px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-3 text-[12px]"
                                    >
                                      <Link href={adminUrl(`/taxonomies/${item.key}`)}>
                                        {" Manage terms "}
                                        <ChevronRight className="ml-1 size-3.5" />
                                      </Link>
                                    </Button>
                                    {canUpdateTaxonomy ? (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        className="h-9 rounded-[8px] border-[#ded9eb] bg-white px-3 text-[12px]"
                                        onClick={($event: any) => {
                                          openEdit(item);
                                        }}
                                      >
                                        {" Edit "}
                                      </Button>
                                    ) : null}
                                    {canUpdateTaxonomy ? (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        className="h-9 rounded-[8px] border-[#ded9eb] bg-white px-3 text-[12px]"
                                        onClick={($event: any) => {
                                          toggleEnabled(item);
                                        }}
                                      >
                                        <Power className="mr-1.5 size-3.5" />{" "}
                                        {item.is_enabled ? "Disable" : "Enable"}
                                      </Button>
                                    ) : null}
                                  </div>
                                </div>
                              </article>
                            ))}
                          </div>
                        ) : (
                          <div className="rounded-[12px] border border-dashed border-[#dfdbea] bg-[#faf9fd] px-4 py-10 text-center">
                            <span className="mx-auto grid size-12 place-items-center rounded-[14px] bg-[#efe6ff] text-violet-700">
                              <Tags className="size-6" />
                            </span>
                            <p className="mt-3 text-[14px] font-extrabold text-[#171626]">
                              {search ? "No taxonomies match your search" : "No taxonomies registered yet"}
                            </p>
                            <p className="mx-auto mt-1 max-w-sm text-[13px] text-[#5b5674]">
                              {search
                                ? "Try a different name or key."
                                : "Create a custom taxonomy or manage built-in categories and tags."}
                            </p>
                            {canCreateTaxonomy && !search ? (
                              <Button
                                type="button"
                                className="mt-4 h-10 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px]"
                                onClick={openCreate}
                              >
                                <Plus className="mr-2 size-4" />
                                {" Create taxonomy "}
                              </Button>
                            ) : null}
                          </div>
                        )}
                      </section>
                    </div>
                    <aside className="space-y-4 xl:sticky xl:top-[78px]">
                      <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <h2 className="mb-3 text-[16px] font-extrabold">Overview</h2>
                        <div className="grid grid-cols-3 gap-2">
                          <div className="rounded-[12px] border border-[#efedf3] bg-[#faf9fd] px-3 py-3 text-center">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">Total</p>
                            <p className="mt-1 text-[22px] font-extrabold">{items.length}</p>
                          </div>
                          <div className="rounded-[12px] border border-[#efedf3] bg-[#faf9fd] px-3 py-3 text-center">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">Enabled</p>
                            <p className="mt-1 text-[22px] font-extrabold">{enabledCount}</p>
                          </div>
                          <div className="rounded-[12px] border border-[#efedf3] bg-[#faf9fd] px-3 py-3 text-center">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">Nested</p>
                            <p className="mt-1 text-[22px] font-extrabold">{hierarchicalCount}</p>
                          </div>
                        </div>
                      </section>
                      <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <h2 className="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                          <Lightbulb className="size-5 text-violet-700" />
                          {" Tips "}
                        </h2>
                        <ul className="space-y-2.5 text-[12px] leading-[18px]">
                          <li className="flex gap-2.5">
                            <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                            {" Built-in category and tag keys stay fixed after creation. "}
                          </li>
                          <li className="flex gap-2.5">
                            <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                            {" Hierarchical taxonomies support parent/child terms. "}
                          </li>
                          <li className="flex gap-2.5">
                            <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                            {" Assign content types so editors see the taxonomy where needed. "}
                          </li>
                        </ul>
                      </section>
                    </aside>
                  </div>
                </>
              )}
            </main>
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Index;
