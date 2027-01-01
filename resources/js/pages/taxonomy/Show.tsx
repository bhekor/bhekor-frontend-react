import { Checkbox } from "@/components/ui/checkbox/Checkbox";
import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import InputError from "@/components/InputError";
import TermTree from "@/components/taxonomy/TermTree";
import { Button } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { Textarea } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import { slugify } from "@/lib/slug";
import { createTerm, deleteTerm, getTaxonomy, listTerms, updateTerm } from "@/lib/taxonomy-api";
import { emptySeoMetadata, normalizeSeoMetadata, type SeoMetadata } from "@/types/seo";
import type { TaxonomyItem, TermItem } from "@/types/taxonomy";
import { Head, Link } from "@inertiajs/react";

import {
  ArrowLeft,
  Check,
  CheckCircle2,
  FolderTree,
  Lightbulb,
  Plus,
  Search,
  Tags,
  X,
  XCircle,
} from "lucide-react";
import { derived, mount, field, observe } from "@/model";

const Show = screen(function ShowController(ctx) {
  const props = ctx.inputs<{
    taxonomyKey: string;
  }>();
  const { canViewTaxonomy, canViewTerm, canCreateTerm, canUpdateTerm, canDeleteTerm } = useCmsPermissions();
  const taxonomy = field<TaxonomyItem | null>(null);
  const terms = field<TermItem[]>([]);
  const flatParents = field<TermItem[]>([]);
  const loading = field(true);
  const saving = field(false);
  const error = field<string | null>(null);
  const flash = field<string | null>(null);
  const forbidden = field(false);
  const notFound = field(false);
  const fieldErrors = field<Record<string, string>>({});
  const q = field("");
  const showForm = field(false);
  const editingId = field<string | null>(null);
  const slugManual = field(false);
  const form = field({
    name: "",
    slug: "",
    description: "",
    parent_id: "" as string,
    sort_order: 0,
    seo: emptySeoMetadata() as SeoMetadata,
  });
  const termCount = derived(() => flattenTerms(terms.value).length);
  const parentOptions = derived(() => flatParents.value.filter((item) => item.id !== editingId.value));
  function flattenTerms(nodes: TermItem[], acc: TermItem[] = []): TermItem[] {
    for (const node of nodes) {
      acc.push(node);
      if (node.children?.length) {
        flattenTerms(node.children, acc);
      }
    }
    return acc;
  }
  function resetForm() {
    form.value = {
      name: "",
      slug: "",
      description: "",
      parent_id: "",
      sort_order: 0,
      seo: emptySeoMetadata(),
    };
    editingId.value = null;
    slugManual.value = false;
    fieldErrors.value = {};
  }
  function openCreate(parentId: string | null = null) {
    resetForm();
    form.value.parent_id = parentId ?? "";
    showForm.value = true;
  }
  function openEdit(term: TermItem) {
    editingId.value = term.id;
    showForm.value = true;
    slugManual.value = true;
    form.value = {
      name: term.name,
      slug: term.slug,
      description: term.description ?? "",
      parent_id: term.parent_id ?? "",
      sort_order: term.sort_order,
      seo: normalizeSeoMetadata(term.seo),
    };
    fieldErrors.value = {};
  }
  function closeForm() {
    showForm.value = false;
    resetForm();
  }
  function onNameInput(value: string | number) {
    form.value.name = String(value);
    if (!slugManual.value) {
      form.value.slug = slugify(form.value.name);
    }
  }
  async function loadTaxonomy() {
    taxonomy.value = await getTaxonomy(props.taxonomyKey);
  }
  async function loadTerms() {
    if (!canViewTerm.value) {
      terms.value = [];
      return;
    }

    const hierarchical = taxonomy.value?.is_hierarchical ? 1 : undefined;
    const result = await listTerms(props.taxonomyKey, {
      q: q.value || undefined,
      hierarchical,
      per_page: 100,
      sort: "sort_order,name",
    });
    terms.value = result.items;
    flatParents.value = taxonomy.value?.is_hierarchical ? flattenTerms(result.items) : result.items;
  }
  async function load() {
    if (!canViewTaxonomy.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }

    loading.value = true;
    error.value = null;
    forbidden.value = false;
    notFound.value = false;

    try {
      await loadTaxonomy();
      await loadTerms();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else if (err instanceof ApiClientError && err.status === 404) {
        notFound.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load taxonomy.";
      }
    } finally {
      loading.value = false;
    }
  }
  async function save() {
    if (!taxonomy.value) {
      return;
    }

    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    flash.value = null;

    const payload = {
      name: form.value.name,
      slug: form.value.slug,
      description: form.value.description || null,
      parent_id: taxonomy.value.is_hierarchical ? form.value.parent_id || null : null,
      sort_order: Number(form.value.sort_order) || 0,
      seo: form.value.seo,
    };

    try {
      if (editingId.value) {
        if (!canUpdateTerm.value) {
          return;
        }
        await updateTerm(editingId.value, payload);
        flash.value = "Term updated.";
      } else {
        if (!canCreateTerm.value) {
          return;
        }
        await createTerm(taxonomy.value.key, payload);
        flash.value = "Term created.";
      }
      closeForm();
      await loadTerms();
    } catch (err) {
      if (err instanceof ApiClientError) {
        fieldErrors.value = apiFieldErrorsToMap(err);
        error.value = err.message;
      } else {
        error.value = "Unable to save term.";
      }
    } finally {
      saving.value = false;
    }
  }
  async function onRemove(term: TermItem) {
    if (!canDeleteTerm.value) {
      return;
    }
    if (!window.confirm(`Delete term “${term.name}”?`)) {
      return;
    }
    try {
      await deleteTerm(term.id);
      flash.value = "Term deleted.";
      await loadTerms();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 422) {
        if (
          window.confirm(
            `Term “${term.name}” is still assigned to content. Detach associations and delete the term? Content items are not deleted.`,
          )
        ) {
          try {
            await deleteTerm(term.id, { force: true });
            flash.value = "Term deleted; content associations detached.";
            await loadTerms();
            return;
          } catch (forceErr) {
            error.value = forceErr instanceof ApiClientError ? forceErr.message : "Unable to delete term.";
            return;
          }
        }
        error.value = err.message;
        return;
      }
      error.value = err instanceof ApiClientError ? err.message : "Unable to delete term.";
    }
  }
  observe(q, () => {
    void loadTerms().catch((err) => {
      error.value = err instanceof ApiClientError ? err.message : "Unable to search terms.";
    });
  });
  mount(load);
  const bindings = {
    props,
    canViewTaxonomy,
    canViewTerm,
    canCreateTerm,
    canUpdateTerm,
    canDeleteTerm,
    taxonomy,
    terms,
    flatParents,
    loading,
    saving,
    error,
    flash,
    forbidden,
    notFound,
    fieldErrors,
    q,
    showForm,
    editingId,
    slugManual,
    form,
    termCount,
    parentOptions,
  };
  return ($slots) => {
    const {
      props,
      canViewTaxonomy,
      canViewTerm,
      canCreateTerm,
      canUpdateTerm,
      canDeleteTerm,
      taxonomy,
      terms,
      flatParents,
      loading,
      saving,
      error,
      flash,
      forbidden,
      notFound,
      fieldErrors,
      q,
      showForm,
      editingId,
      slugManual,
      form,
      termCount,
      parentOptions,
    } = viewValues(bindings);
    const { taxonomyKey } = props;
    return (
      <>
        <Head title={taxonomy?.name ? `${taxonomy.name} terms` : "Taxonomy terms"} />
        <AppLayout>
          <div className="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main className="mx-auto min-h-[calc(100vh-62px)] max-w-[1700px] bg-[#f8f7fb] p-4 text-[#17152b] md:p-6 xl:p-7">
              <div className="mb-5">
                <Link
                  href={adminUrl("/taxonomies")}
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5b5674] hover:text-violet-700"
                >
                  <ArrowLeft className="size-4" />
                  {" Back to Taxonomies "}
                </Link>
              </div>
              <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-4">
                  <div className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#efe6ff] text-violet-700">
                    <Dynamic as={taxonomy?.is_hierarchical ? FolderTree : Tags} className="size-[22px]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-[22px] font-extrabold leading-tight tracking-[-.03em]">
                        {taxonomy?.name || "Taxonomy"}
                      </h1>
                      {taxonomy ? (
                        <span
                          className={cx(
                            "rounded-full px-3 py-1 text-[11px] font-bold",
                            cx(
                              taxonomy.is_enabled ? "bg-[#d8fbe3] text-[#087536]" : "bg-[#f1eff7] text-[#66637a]",
                            ),
                          )}
                        >
                          {taxonomy.is_enabled ? "Enabled" : "Disabled"}
                        </span>
                      ) : null}
                      {taxonomy ? (
                        <span className="rounded-full bg-[#efe6ff] px-3 py-1 text-[11px] font-bold text-violet-800">
                          {taxonomy.is_hierarchical ? "Hierarchical" : "Flat"}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-[14px] font-medium text-[#4b4663]">
                      {taxonomy ? (
                        <>
                          <code className="rounded bg-[#f1eff7] px-1.5 py-0.5 text-[12px]">{taxonomy.key}</code>
                          {taxonomy.description ? (
                            <span>
                              {" · "}
                              {taxonomy.description}
                            </span>
                          ) : (
                            <span>{" · Manage terms for this taxonomy."}</span>
                          )}
                        </>
                      ) : (
                        <>Manage terms for this taxonomy.</>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <Button
                    variant="outline"
                    className="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                    asChild
                  >
                    <Link href={adminUrl("/taxonomies")}>All taxonomies</Link>
                  </Button>
                  {canCreateTerm && taxonomy ? (
                    <Button
                      className="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                      type="button"
                      onClick={($event: any) => {
                        openCreate();
                      }}
                    >
                      <Plus className="mr-2 size-[17px]" />
                      {" Add term "}
                    </Button>
                  ) : null}
                </div>
              </header>
              {forbidden ? (
                <div className="mb-4 flex items-start gap-3 rounded-[14px] border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-950">
                  <XCircle className="mt-0.5 size-4 shrink-0" />
                  {" You do not have permission to view this taxonomy. "}
                </div>
              ) : notFound ? (
                <div className="mb-4 rounded-[14px] border border-dashed border-[#dfdbea] bg-white px-4 py-8 text-center text-[13px] text-[#5b5674]">
                  {" Taxonomy not found. "}
                </div>
              ) : loading ? (
                <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
                  <Skeleton className="h-[420px] w-full rounded-[15px]" />
                  <Skeleton className="h-56 w-full rounded-[15px]" />
                </div>
              ) : taxonomy ? (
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
                      {showForm ? (
                        <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h2 className="text-[16px] font-extrabold">
                                {editingId ? "Edit term" : "Create term"}
                              </h2>
                              <p className="mt-1 text-[13px] text-[#5b5674]">
                                {editingId
                                  ? "Update labels, hierarchy, and SEO for this term."
                                  : "Add a new term to this taxonomy."}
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
                              <Label htmlFor="term-name" className="text-[12px] font-semibold text-[#4b4663]">
                                Name
                              </Label>
                              <Input
                                id="term-name"
                                className="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                modelValue={form.name}
                                onUpdateModelValue={onNameInput}
                              />
                              <InputError message={fieldErrors.name} />
                            </div>
                            <div className="grid gap-2">
                              <Label htmlFor="term-slug" className="text-[12px] font-semibold text-[#4b4663]">
                                Slug
                              </Label>
                              <Input
                                id="term-slug"
                                modelValue={form.slug}
                                onUpdateModelValue={(arg: any) => {
                                  (($value: any) => {
                                    form.slug = $value;
                                  })(arg);
                                  (
                                    (($event: any) => {
                                      bindings.slugManual.value = true;
                                    }) as Function
                                  )(arg);
                                }}
                                className="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                              />
                              <InputError message={fieldErrors.slug} />
                            </div>
                          </div>
                          <div className="mt-4 grid gap-2">
                            <Label htmlFor="term-description" className="text-[12px] font-semibold text-[#4b4663]">
                              {" Description "}
                            </Label>
                            <Textarea
                              id="term-description"
                              modelValue={form.description}
                              onUpdateModelValue={($value: any) => {
                                form.description = $value;
                              }}
                              rows={2}
                              className="rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                            />
                          </div>
                          <div className="mt-4 grid gap-4 md:grid-cols-2">
                            {taxonomy.is_hierarchical ? (
                              <div className="grid gap-2">
                                <Label htmlFor="term-parent" className="text-[12px] font-semibold text-[#4b4663]">
                                  {" Parent "}
                                </Label>
                                <select
                                  id="term-parent"
                                  value={form.parent_id ?? ""}
                                  onChange={($event: any) => {
                                    form.parent_id = $event.target.value;
                                  }}
                                  className="flex h-10 w-full rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] px-3 text-sm outline-none focus:border-violet-400"
                                >
                                  <option value="">No parent (root)</option>
                                  {each(parentOptions, (parent, __index) => (
                                    <option key={parent.id} value={parent.id}>
                                      {parent.name}
                                    </option>
                                  ))}
                                </select>
                                <InputError message={fieldErrors.parent_id} />
                              </div>
                            ) : null}
                            <div className="grid gap-2 md:max-w-xs">
                              <Label htmlFor="term-order" className="text-[12px] font-semibold text-[#4b4663]">
                                {" Sort order "}
                              </Label>
                              <Input
                                id="term-order"
                                modelValue={form.sort_order}
                                onUpdateModelValue={($value: any) => {
                                  form.sort_order = $value;
                                }}
                                type="number"
                                min="0"
                                className="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                              />
                            </div>
                          </div>
                          <div className="mt-5 border-t border-[#efedf3] pt-5">
                            <h3 className="text-[13px] font-extrabold text-[#171626]">SEO</h3>
                            <div className="mt-3 grid gap-4 md:grid-cols-2">
                              <div className="grid gap-2">
                                <Label
                                  htmlFor="term-seo-title"
                                  className="text-[12px] font-semibold text-[#4b4663]"
                                >
                                  {" SEO title "}
                                </Label>
                                <Input
                                  id="term-seo-title"
                                  className="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                  modelValue={form.seo.title ?? ""}
                                  onUpdateModelValue={($event: any) => {
                                    form.seo.title = String($event || "") || null;
                                  }}
                                />
                              </div>
                              <div className="grid gap-2">
                                <Label
                                  htmlFor="term-seo-canonical"
                                  className="text-[12px] font-semibold text-[#4b4663]"
                                >
                                  {" Canonical URL "}
                                </Label>
                                <Input
                                  id="term-seo-canonical"
                                  className="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                  modelValue={form.seo.canonical_url ?? ""}
                                  placeholder="/category/example"
                                  onUpdateModelValue={($event: any) => {
                                    form.seo.canonical_url = String($event || "") || null;
                                  }}
                                />
                              </div>
                              <div className="grid gap-2 md:col-span-2">
                                <Label
                                  htmlFor="term-seo-description"
                                  className="text-[12px] font-semibold text-[#4b4663]"
                                >
                                  {" Meta description "}
                                </Label>
                                <Textarea
                                  id="term-seo-description"
                                  className="rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                  modelValue={form.seo.description ?? ""}
                                  rows={2}
                                  onUpdateModelValue={($event: any) => {
                                    form.seo.description = String($event || "") || null;
                                  }}
                                />
                              </div>
                              <label className="flex items-center gap-2 text-[13px] font-medium text-[#302d45]">
                                <Checkbox
                                  checked={form.seo.robots_index !== false}
                                  onChange={($event: any) => {
                                    form.seo.robots_index = ($event.target as HTMLInputElement).checked
                                      ? null
                                      : false;
                                  }}
                                />
                                {" Allow indexing "}
                              </label>
                            </div>
                          </div>
                          <div className="mt-5 flex flex-wrap gap-2">
                            <Button
                              type="button"
                              className="h-10 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                              disabled={saving}
                              onClick={save}
                            >
                              {saving ? "Saving…" : "Save term"}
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
                            <h2 className="text-[16px] font-extrabold">Terms</h2>
                            <p className="mt-1 text-[13px] text-[#5b5674]">
                              {taxonomy.is_hierarchical
                                ? "Nested terms for this taxonomy."
                                : "Flat list of terms for this taxonomy."}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="relative w-full min-w-[220px] sm:w-auto">
                              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8a859f]" />
                              <Input
                                modelValue={q}
                                onUpdateModelValue={($value: any) => {
                                  bindings.q.value = $value;
                                }}
                                className="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] pl-9 focus-visible:ring-violet-400"
                                placeholder="Search terms…"
                              />
                            </label>
                            {canCreateTerm && !showForm ? (
                              <Button
                                type="button"
                                variant="outline"
                                className="h-10 rounded-[10px] border-[#ded9eb] bg-white px-3 text-[12px]"
                                onClick={($event: any) => {
                                  openCreate();
                                }}
                              >
                                <Plus className="mr-1.5 size-3.5" />
                                {" Add "}
                              </Button>
                            ) : null}
                          </div>
                        </div>
                        {!canViewTerm ? (
                          <p className="rounded-[12px] border border-dashed border-[#dfdbea] bg-[#faf9fd] px-4 py-6 text-center text-[13px] text-[#5b5674]">
                            {" You need "}
                            <code className="rounded bg-[#f1eff7] px-1.5 py-0.5 text-[12px]">term.view</code>
                            {" to list terms. "}
                          </p>
                        ) : terms.length ? (
                          <div className="rounded-[12px] border border-[#efedf3] bg-[#faf9fd] p-2">
                            <TermTree
                              terms={terms}
                              canUpdate={canUpdateTerm}
                              canDelete={canDeleteTerm}
                              onEdit={openEdit}
                              onRemove={onRemove}
                            />
                          </div>
                        ) : (
                          <div className="rounded-[12px] border border-dashed border-[#dfdbea] bg-[#faf9fd] px-4 py-10 text-center">
                            <span className="mx-auto grid size-12 place-items-center rounded-[14px] bg-[#efe6ff] text-violet-700">
                              <Tags className="size-6" />
                            </span>
                            <p className="mt-3 text-[14px] font-extrabold text-[#171626]">No terms yet</p>
                            <p className="mx-auto mt-1 max-w-sm text-[13px] text-[#5b5674]">
                              {q
                                ? "No terms match your search."
                                : "Create the first term to start organizing content."}
                            </p>
                            {canCreateTerm && !q ? (
                              <Button
                                type="button"
                                className="mt-4 h-10 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px]"
                                onClick={($event: any) => {
                                  openCreate();
                                }}
                              >
                                <Plus className="mr-2 size-4" />
                                {" Add term "}
                              </Button>
                            ) : null}
                          </div>
                        )}
                      </section>
                    </div>
                    <aside className="space-y-4 xl:sticky xl:top-[78px]">
                      <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <h2 className="mb-3 text-[16px] font-extrabold">Overview</h2>
                        <dl className="space-y-3 text-[13px]">
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#8a859f]">Key</dt>
                            <dd>
                              <code className="rounded bg-[#f1eff7] px-1.5 py-0.5 text-[11px]">
                                {taxonomy.key}
                              </code>
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#8a859f]">Terms</dt>
                            <dd className="font-extrabold">{termCount}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#8a859f]">Structure</dt>
                            <dd className="font-semibold">{taxonomy.is_hierarchical ? "Hierarchical" : "Flat"}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#8a859f]">Status</dt>
                            <dd className="font-semibold">{taxonomy.is_enabled ? "Enabled" : "Disabled"}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#8a859f]">Singular</dt>
                            <dd className="truncate font-semibold">{taxonomy.singular_label || taxonomy.name}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#8a859f]">Plural</dt>
                            <dd className="truncate font-semibold">{taxonomy.plural_label || taxonomy.name}</dd>
                          </div>
                        </dl>
                      </section>
                      <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <h2 className="mb-3 text-[16px] font-extrabold">Assigned content types</h2>
                        {taxonomy.content_types?.length ? (
                          <div className="flex flex-wrap gap-1.5">
                            {each(taxonomy.content_types, (typeKey, __index) => (
                              <span
                                key={typeKey}
                                className="rounded-full bg-[#efe6ff] px-2.5 py-1 text-[11px] font-bold text-violet-800"
                              >
                                {typeKey}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[13px] text-[#5b5674]">No content types assigned.</p>
                        )}
                      </section>
                      <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <h2 className="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                          <Lightbulb className="size-5 text-violet-700" />
                          {" Tips "}
                        </h2>
                        <ul className="space-y-2.5 text-[12px] leading-[18px]">
                          <li className="flex gap-2.5">
                            <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                            {" Slugs should stay stable once content is using them. "}
                          </li>
                          <li className="flex gap-2.5">
                            <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                            {" Hierarchical taxonomies can nest parents and children. "}
                          </li>
                          <li className="flex gap-2.5">
                            <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                            {" Deleting a term in use asks before detaching associations. "}
                          </li>
                        </ul>
                      </section>
                    </aside>
                  </div>
                </>
              ) : null}
            </main>
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Show;
