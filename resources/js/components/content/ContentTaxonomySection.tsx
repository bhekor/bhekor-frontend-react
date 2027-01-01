import { screen, viewValues, each, cssStyle } from "@/model";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import { ApiClientError } from "@/lib/api";
import { slugify } from "@/lib/slug";
import { createTerm, listTaxonomies, listTerms } from "@/lib/taxonomy-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { ContentTermAssociation, TaxonomyItem, TermItem } from "@/types/taxonomy";
import { Search, X } from "lucide-react";
import { derived, field, observe } from "@/model";

const ContentTaxonomySection = screen(function ContentTaxonomySectionController(ctx) {
  const props = ctx.defaults<{
    modelValue: ContentTermAssociation[];
    contentType: string;
    disabled?: boolean;
    /** Limit which taxonomies appear. */
    scope?: "all" | "hierarchical" | "flat";
    variant?: "default" | "inspector";
  }>()({
    disabled: false,
    scope: "all",
    variant: "default",
  });
  const emit = ctx.emit;
  const { canViewTaxonomy, canViewTerm, canCreateTerm } = useCmsPermissions();
  const taxonomies = field<TaxonomyItem[]>([]);
  const termsByTaxonomy = field<Record<string, TermItem[]>>({});
  const searchByTaxonomy = field<Record<string, string>>({});
  const loading = field(false);
  const error = field<string | null>(null);
  const creatingFor = field<string | null>(null);
  const newTermName = field("");
  const selectedIds = derived(() => new Set(props.modelValue.map((item) => item.id)));
  const scopedTaxonomies = derived(() => {
    if (props.scope === "hierarchical") return taxonomies.value.filter((item) => item.is_hierarchical);
    if (props.scope === "flat") return taxonomies.value.filter((item) => !item.is_hierarchical);
    return taxonomies.value;
  });
  const showAdd = field<Record<string, boolean>>({});
  const addingName = field<Record<string, string>>({});
  function selectedFor(taxonomyKey: string) {
    return props.modelValue.filter((item) => item.taxonomy === taxonomyKey);
  }
  function setSelected(next: ContentTermAssociation[]) {
    emit("update:modelValue", next);
  }
  function isChecked(termId: string): boolean {
    return selectedIds.value.has(termId);
  }
  function toggleTerm(term: TermItem, taxonomyKey: string, checked: boolean | "indeterminate") {
    const on = checked === true;
    if (on) {
      if (selectedIds.value.has(term.id)) {
        return;
      }
      setSelected([
        ...props.modelValue,
        {
          id: term.id,
          taxonomy: taxonomyKey,
          name: term.name,
          slug: term.slug,
          parent_id: term.parent_id,
        },
      ]);
      return;
    }

    setSelected(props.modelValue.filter((item) => item.id !== term.id));
  }
  function flatten(nodes: TermItem[], depth = 0): Array<TermItem & { depth: number }> {
    const rows: Array<TermItem & { depth: number }> = [];
    for (const node of nodes) {
      rows.push({ ...node, depth });
      if (node.children?.length) {
        rows.push(...flatten(node.children, depth + 1));
      }
    }
    return rows;
  }
  function filteredTerms(taxonomyKey: string): Array<TermItem & { depth?: number }> {
    const taxonomy = taxonomies.value.find((item) => item.key === taxonomyKey);
    const terms = termsByTaxonomy.value[taxonomyKey] ?? [];
    const q = (searchByTaxonomy.value[taxonomyKey] ?? "").trim().toLowerCase();
    const rows = taxonomy?.is_hierarchical ? flatten(terms) : terms.map((term) => ({ ...term, depth: 0 }));

    if (!q) {
      return rows;
    }

    return rows.filter((term) => term.name.toLowerCase().includes(q) || term.slug.toLowerCase().includes(q));
  }
  async function load() {
    if (!props.contentType || !canViewTaxonomy.value) {
      taxonomies.value = [];
      return;
    }

    loading.value = true;
    error.value = null;

    try {
      const result = await listTaxonomies({
        content_type: props.contentType,
        enabled: 1,
        per_page: 100,
        sort: "name",
      });
      taxonomies.value = result.items;

      if (canViewTerm.value) {
        const entries = await Promise.all(
          result.items.map(async (taxonomy) => {
            const terms = await listTerms(taxonomy.key, {
              hierarchical: taxonomy.is_hierarchical ? 1 : undefined,
              per_page: 100,
              sort: "sort_order,name",
            });
            return [taxonomy.key, terms.items] as const;
          }),
        );
        termsByTaxonomy.value = Object.fromEntries(entries);
      }
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to load taxonomies.";
      taxonomies.value = [];
    } finally {
      loading.value = false;
    }
  }
  async function quickCreate(taxonomyKey: string) {
    if (!canCreateTerm.value || !newTermName.value.trim()) {
      return;
    }

    creatingFor.value = taxonomyKey;
    error.value = null;

    try {
      const created = await createTerm(taxonomyKey, {
        name: newTermName.value.trim(),
        slug: slugify(newTermName.value.trim()),
      });
      const current = termsByTaxonomy.value[taxonomyKey] ?? [];
      termsByTaxonomy.value = {
        ...termsByTaxonomy.value,
        [taxonomyKey]: [...current, created],
      };
      toggleTerm(created, taxonomyKey, true);
      toast.success(`“${created.name}” added.`);
      newTermName.value = "";
      addingName.value = { ...addingName.value, [taxonomyKey]: "" };
      searchByTaxonomy.value = { ...searchByTaxonomy.value, [taxonomyKey]: "" };
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to create term.";
      notifyApiError(err, { fallback: "Unable to create term.", dedupeKey: "content-taxonomy-term" });
    } finally {
      creatingFor.value = null;
    }
  }
  observe(
    () => props.contentType,
    () => {
      void load();
    },
    { immediate: true },
  );
  const bindings = {
    props,
    emit,
    canViewTaxonomy,
    canViewTerm,
    canCreateTerm,
    taxonomies,
    termsByTaxonomy,
    searchByTaxonomy,
    loading,
    error,
    creatingFor,
    newTermName,
    selectedIds,
    scopedTaxonomies,
    showAdd,
    addingName,
  };
  return ($slots) => {
    const {
      props,
      emit,
      canViewTaxonomy,
      canViewTerm,
      canCreateTerm,
      taxonomies,
      termsByTaxonomy,
      searchByTaxonomy,
      loading,
      error,
      creatingFor,
      newTermName,
      selectedIds,
      scopedTaxonomies,
      showAdd,
      addingName,
    } = viewValues(bindings);
    const { modelValue, contentType, disabled, scope, variant } = props;
    return (
      <>
        {variant === "inspector" ? (
          <section className="space-y-3">
            {!canViewTaxonomy ? (
              <p className="text-[12px] leading-4 text-[#655F76]">
                You do not have permission to browse taxonomies.
              </p>
            ) : loading ? (
              <div className="space-y-2" role="status" aria-label="Loading">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-16 w-full rounded-lg" />
              </div>
            ) : error ? (
              <p className="text-[12px] text-[#B42318]">{error}</p>
            ) : !scopedTaxonomies.length ? (
              <p className="text-[12px] leading-4 text-[#655F76]">
                {scope === "hierarchical"
                  ? "No categories are available for this content type."
                  : scope === "flat"
                    ? "No tags are available for this content type."
                    : "No taxonomies apply to this content type."}
              </p>
            ) : (
              <div className="space-y-4">
                {each(scopedTaxonomies, (taxonomy, __index) => (
                  <div key={taxonomy.key} className="space-y-2">
                    {canViewTerm ? (
                      <label className="relative block">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#655F76]" />
                        <input
                          className="h-8 w-full rounded-md border border-[#E6E1EE] bg-white pl-8 pr-2 text-[12px] text-[#1B1730] outline-none placeholder:text-[#655F76] focus:border-[#C4B5FD] focus:shadow-[0_0_0_3px_rgba(124,58,237,0.12)]"
                          value={searchByTaxonomy[taxonomy.key] ?? ""}
                          placeholder={taxonomy.is_hierarchical ? "Search categories" : "Add or search tags"}
                          disabled={disabled}
                          onInput={($event: any) => {
                            searchByTaxonomy[taxonomy.key] = ($event.target as HTMLInputElement).value;
                          }}
                          onKeyDown={($event: any) => {
                            if ($event.key !== "Enter") return;
                            $event.preventDefault();
                            bindings.newTermName.value = searchByTaxonomy[taxonomy.key] ?? "";
                            quickCreate(taxonomy.key);
                          }}
                        />
                      </label>
                    ) : null}
                    {!taxonomy.is_hierarchical && selectedFor(taxonomy.key).length ? (
                      <div className="flex flex-wrap gap-1.5">
                        {each(selectedFor(taxonomy.key), (term, __index) => (
                          <span
                            key={term.id}
                            className="inline-flex h-7 items-center gap-1 rounded-full bg-[#F3EDFF] px-2.5 text-[11px] font-semibold text-[#6D28D9]"
                          >
                            {term.name}{" "}
                            <button
                              type="button"
                              className="grid size-4 place-items-center rounded-full text-[#6D28D9] hover:bg-white/80"
                              disabled={disabled}
                              aria-label={`Remove ${term.name}`}
                              onClick={($event: any) => {
                                setSelected(modelValue.filter((item) => item.id !== term.id));
                              }}
                            >
                              <X className="size-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {!canViewTerm ? (
                      <p className="text-[12px] text-[#655F76]">You need permission to select terms.</p>
                    ) : filteredTerms(taxonomy.key).length || (searchByTaxonomy[taxonomy.key] || "").trim() ? (
                      <ul className="max-h-44 space-y-0.5 overflow-y-auto pr-0.5">
                        {each(filteredTerms(taxonomy.key), (term, __index) => (
                          <li
                            key={term.id}
                            className="flex items-center gap-2 rounded-md px-1 py-1 hover:bg-[#F7F4FC]"
                            style={cssStyle({ paddingLeft: `${4 + (term.depth ?? 0) * 14}px` })}
                          >
                            <Checkbox
                              size="sm"
                              checked={isChecked(term.id)}
                              disabled={disabled}
                              onUpdateChecked={(value: boolean) => toggleTerm(term, taxonomy.key, value)}
                            />
                            <span className="text-[13px] text-[#3A3550]">{term.name}</span>
                          </li>
                        ))}
                        {!filteredTerms(taxonomy.key).length ? (
                          <li className="px-1 py-2 text-[12px] text-[#655F76]">No matching terms.</li>
                        ) : null}
                      </ul>
                    ) : null}
                    {canCreateTerm ? (
                      <div>
                        {!showAdd[taxonomy.key] ? (
                          <button
                            type="button"
                            className="text-[12px] font-semibold text-[#7C3AED] hover:text-[#6D28D9]"
                            onClick={($event: any) => {
                              showAdd[taxonomy.key] = true;
                            }}
                          >
                            {" + Add new "}
                            {taxonomy.singular_label || taxonomy.name.toLowerCase()}
                          </button>
                        ) : (
                          <div className="flex gap-1.5">
                            <input
                              className="h-8 min-w-0 flex-1 rounded-md border border-[#E6E1EE] bg-white px-2 text-[12px] outline-none focus:border-[#C4B5FD]"
                              value={addingName[taxonomy.key] ?? ""}
                              placeholder={`New ${taxonomy.singular_label || taxonomy.name.toLowerCase()}`}
                              disabled={disabled || creatingFor === taxonomy.key}
                              onInput={($event: any) => {
                                addingName[taxonomy.key] = ($event.target as HTMLInputElement).value;
                                bindings.newTermName.value = ($event.target as HTMLInputElement).value;
                              }}
                              onKeyDown={($event: any) => {
                                if ($event.key !== "Enter") return;
                                $event.preventDefault();
                                quickCreate(taxonomy.key);
                              }}
                            />
                            <button
                              type="button"
                              className="h-8 shrink-0 rounded-md bg-[#7C3AED] px-2.5 text-[12px] font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                              disabled={
                                disabled ||
                                creatingFor === taxonomy.key ||
                                !(addingName[taxonomy.key] ?? "").trim()
                              }
                              onClick={($event: any) => {
                                bindings.newTermName.value = addingName[taxonomy.key] ?? "";
                                quickCreate(taxonomy.key);
                              }}
                            >
                              {creatingFor === taxonomy.key ? "Adding…" : "Add"}
                            </button>
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : (
          <section className="space-y-4">
            <div>
              <h3 className="text-sm font-medium">Taxonomies</h3>
              <p className="text-sm text-muted-foreground">
                Assign categories, tags, and other terms enabled for this content type.
              </p>
            </div>
            {!canViewTaxonomy ? (
              <p className="text-sm text-muted-foreground">
                {" You need "}
                <code className="text-xs">taxonomy.view</code>
                {" to browse taxonomies for this content. "}
              </p>
            ) : loading ? (
              <div className="space-y-3" role="status" aria-label="Loading taxonomies">
                <Skeleton className="h-8 w-40" />
                <Skeleton className="h-24 w-full rounded-lg" />
                <Skeleton className="h-24 w-full rounded-lg" />
              </div>
            ) : error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : !taxonomies.length ? (
              <p className="text-sm text-muted-foreground">No enabled taxonomies apply to this content type.</p>
            ) : (
              <div className="space-y-5">
                {each(taxonomies, (taxonomy, __index) => (
                  <div
                    key={taxonomy.key}
                    className="space-y-3 rounded-xl border border-sidebar-border/70 p-3 dark:border-sidebar-border"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <Label className="text-sm font-medium">{taxonomy.name}</Label>
                        <p className="text-xs text-muted-foreground">
                          {taxonomy.is_hierarchical ? "Hierarchical" : "Flat"}
                        </p>
                      </div>
                      {canViewTerm ? (
                        <Input
                          className="max-w-xs"
                          modelValue={searchByTaxonomy[taxonomy.key] ?? ""}
                          placeholder="Search terms…"
                          disabled={disabled}
                          onUpdateModelValue={(value: any) => (searchByTaxonomy[taxonomy.key] = String(value))}
                        />
                      ) : null}
                    </div>
                    {!canViewTerm ? (
                      <p className="text-sm text-muted-foreground">
                        {"You need "}
                        <code className="text-xs">term.view</code>
                        {" to select terms."}
                      </p>
                    ) : (
                      <ul className="max-h-48 space-y-1 overflow-y-auto">
                        {each(filteredTerms(taxonomy.key), (term, __index) => (
                          <li
                            key={term.id}
                            className="flex items-center gap-2 rounded-md px-1 py-1 hover:bg-muted/40"
                            style={cssStyle({ paddingLeft: `${8 + (term.depth ?? 0) * 16}px` })}
                          >
                            <Checkbox
                              checked={isChecked(term.id)}
                              disabled={disabled}
                              onUpdateChecked={(value: boolean) => toggleTerm(term, taxonomy.key, value)}
                            />
                            <span className="text-sm">{term.name}</span>
                          </li>
                        ))}
                        {!filteredTerms(taxonomy.key).length ? (
                          <li className="px-1 py-1 text-sm text-muted-foreground">No matching terms.</li>
                        ) : null}
                      </ul>
                    )}
                    {canCreateTerm ? (
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Input
                          modelValue={newTermName}
                          onUpdateModelValue={($value: any) => {
                            bindings.newTermName.value = $value;
                          }}
                          className="flex-1"
                          placeholder={`New ${taxonomy.name.toLowerCase()}…`}
                          disabled={disabled || creatingFor === taxonomy.key}
                          onKeyUp={($event: any) => {
                            if ($event.key !== "Enter") return;
                            quickCreate(taxonomy.key);
                          }}
                        />
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={disabled || creatingFor === taxonomy.key || !newTermName.trim()}
                          onClick={($event: any) => {
                            quickCreate(taxonomy.key);
                          }}
                        >
                          {creatingFor === taxonomy.key ? "Creating…" : "Add term"}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ))}
                {modelValue.length ? (
                  <div className="flex flex-wrap gap-2">
                    {each(modelValue, (term, __index) => (
                      <span
                        key={term.id}
                        className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs"
                      >
                        {term.taxonomy ? `${term.taxonomy}: ` : ""}
                        {term.name}{" "}
                        <button
                          type="button"
                          className="text-muted-foreground hover:text-foreground"
                          disabled={disabled}
                          onClick={($event: any) => {
                            setSelected(modelValue.filter((item) => item.id !== term.id));
                          }}
                        >
                          {" × "}
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
          </section>
        )}
      </>
    );
  };
});
export default ContentTaxonomySection;
