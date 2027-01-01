import { screen, viewValues, scopeRef, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import InputError from "@/components/InputError";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import { ConfirmDialog } from "@/components/controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/controls";
import { EmptyState } from "@/components/controls";
import { SearchField } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Select, type SelectOption } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { Textarea } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import { createContentType, deleteContentType, listContentTypes, updateContentType } from "@/lib/content-api";
import { slugify } from "@/lib/slug";
import { listTaxonomies } from "@/lib/taxonomy-api";
import type { ContentType, ContentTypeFeatures, FieldDefinition } from "@/types/content";
import { Head, Link } from "@inertiajs/react";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  ChevronRight,
  FileText,
  Grid2X2,
  History,
  Image as ImageIcon,
  Layers3,
  LayoutGrid,
  Lightbulb,
  List,
  MessageSquare,
  MoreVertical,
  Pencil,
  Plus,
  Quote,
  Settings2,
  Shapes,
  ShoppingBag,
  SquarePen,
  SquarePlus,
  Star,
  Tag,
  UserRound,
  UsersRound,
  Zap,
} from "lucide-react";
import { derived, mount, field, type Component } from "@/model";

const Index = screen(function IndexController(ctx) {
  type HubTab = "post-types" | "taxonomies" | "custom-fields" | "field-groups";
  type SortField = "name" | "slug" | "entries" | "status";
  type TypeIconKey = "post" | "page" | "portfolio" | "team" | "testimonial" | "product";
  type TypeRow = {
    key: string;
    name: string;
    description: string;
    slug: string;
    entries: number;
    support: string[];
    icon: TypeIconKey;
    item: ContentType;
    enabled: boolean;
    builtin: boolean;
  };
  type FieldRow = FieldDefinition & { typeName: string; typeKey: string };
  type GroupRow = { name: string; slug: string; fields: number; assigned: string };
  type ConfirmKind = "bulk-enable" | "bulk-disable" | "delete";
  const { canViewContent, canManageContentTypes } = useCmsPermissions();
  const items = field<ContentType[]>([]);
  const taxonomies = field<
    { key: string; name: string; description: string | null; is_enabled: boolean; is_builtin?: boolean }[]
  >([]);
  const loading = field(true);
  const saving = field(false);
  const acting = field(false);
  const error = field<string | null>(null);
  const flash = field<string | null>(null);
  const forbidden = field(false);
  const fieldErrors = field<Record<string, string>>({});
  const showCreate = field(false);
  const activeTab = field<HubTab>("post-types");
  const search = field("");
  const statusFilter = field("all");
  const viewMode = field<"grid" | "list">("list");
  const selectedKeys = field<string[]>([]);
  const bulkAction = field("");
  const importInput = field<HTMLInputElement | null>(null);
  const sortField = field<SortField>("name");
  const sortDir = field<"asc" | "desc">("asc");
  const confirmOpen = field(false);
  const confirmKind = field<ConfirmKind>("delete");
  const confirmTargetKey = field<string | null>(null);
  const statusSelectOptions: SelectOption[] = [
    { value: "all", label: "All Statuses" },
    { value: "active", label: "Active" },
    { value: "disabled", label: "Disabled" },
  ];
  const bulkSelectOptions: SelectOption[] = [
    { value: "", label: "Bulk Actions" },
    { value: "enable", label: "Enable selected" },
    { value: "disable", label: "Disable selected" },
    { value: "export", label: "Export selected" },
  ];
  function iconKeyFor(key: string): TypeIconKey {
    if (key === "portfolio") return "portfolio";
    if (key === "team") return "team";
    if (key === "testimonial") return "testimonial";
    if (key === "product") return "product";
    if (key === "page") return "page";
    return "post";
  }
  function supportFromFeatures(features?: ContentTypeFeatures | null): string[] {
    const icons: string[] = ["pencil"];
    if (features?.featured_image) icons.push("image");
    if (features?.excerpt) icons.push("quote");
    if (features?.author) icons.push("user");
    if (features?.taxonomies) icons.push("tag");
    if (features?.custom_fields) icons.push("layout");
    if (features?.revisions) icons.push("history");
    if (features?.body) icons.push("comments");
    return icons;
  }
  const typeRows = derived<TypeRow[]>(() =>
    items.value.map((item) => ({
      key: item.key,
      name: item.name,
      description: item.description ?? "Custom content type.",
      slug: item.key,
      entries: item.entries_count ?? 0,
      support: supportFromFeatures(item.features ?? item.settings?.features),
      icon: iconKeyFor(item.key),
      item,
      enabled: item.is_enabled,
      builtin: !!item.is_builtin,
    })),
  );
  const fieldRows = derived<FieldRow[]>(() =>
    typeRows.value.flatMap((type) =>
      (type.item.fields ?? []).map((field) => ({
        ...field,
        typeName: type.name,
        typeKey: type.key,
      })),
    ),
  );
  const groupRows = derived<GroupRow[]>(() => {
    const groups = new Map<string, { name: string; slug: string; fields: number; assigned: Set<string> }>();
    typeRows.value.forEach((type) => {
      (type.item.fields ?? []).forEach((field) => {
        const name = field.group?.trim() || "General";
        const slug = slugify(name) || "general";
        const existing = groups.get(slug) ?? { name, slug, fields: 0, assigned: new Set<string>() };
        existing.fields += 1;
        existing.assigned.add(type.name);
        groups.set(slug, existing);
      });
    });
    return Array.from(groups.values())
      .map((group) => ({
        name: group.name,
        slug: group.slug,
        fields: group.fields,
        assigned:
          Array.from(group.assigned)
            .sort((a, b) => a.localeCompare(b))
            .join(", ") || "—",
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });
  const shownTypes = derived(() => {
    let rows = typeRows.value.filter((row) => {
      const matchesSearch = `${row.name} ${row.slug} ${row.description}`
        .toLowerCase()
        .includes(search.value.toLowerCase());
      const matchesStatus =
        statusFilter.value === "all" || (statusFilter.value === "active" ? row.enabled : !row.enabled);
      return matchesSearch && matchesStatus;
    });

    const direction = sortDir.value === "asc" ? 1 : -1;
    rows = [...rows].sort((a, b) => {
      if (sortField.value === "entries") return (a.entries - b.entries) * direction;
      if (sortField.value === "status") return (Number(a.enabled) - Number(b.enabled)) * direction;
      if (sortField.value === "slug") return a.slug.localeCompare(b.slug) * direction;
      return a.name.localeCompare(b.name) * direction;
    });
    return rows;
  });
  const shownTaxonomies = derived(() =>
    taxonomies.value.filter((row) =>
      `${row.name} ${row.key} ${row.description ?? ""}`.toLowerCase().includes(search.value.toLowerCase()),
    ),
  );
  const shownFields = derived(() =>
    fieldRows.value.filter((field) =>
      `${field.label} ${field.key} ${field.typeName} ${field.data_type}`
        .toLowerCase()
        .includes(search.value.toLowerCase()),
    ),
  );
  const shownGroups = derived(() =>
    groupRows.value.filter((group) =>
      `${group.name} ${group.slug} ${group.assigned}`.toLowerCase().includes(search.value.toLowerCase()),
    ),
  );
  const currentCount = derived(() => {
    if (activeTab.value === "post-types") return typeRows.value.length;
    if (activeTab.value === "taxonomies") return taxonomies.value.length;
    if (activeTab.value === "custom-fields") return fieldRows.value.length;
    return groupRows.value.length;
  });
  const shownCount = derived(() => {
    if (activeTab.value === "post-types") return shownTypes.value.length;
    if (activeTab.value === "taxonomies") return shownTaxonomies.value.length;
    if (activeTab.value === "custom-fields") return shownFields.value.length;
    return shownGroups.value.length;
  });
  const headerChecked = derived(() => {
    if (shownTypes.value.length === 0 || selectedKeys.value.length === 0) return false;
    if (shownTypes.value.every((row) => selectedKeys.value.includes(row.key))) return true;
    return "indeterminate" as const;
  });
  const firstFieldsTypeKey = derived(
    () => items.value.find((item) => item.key === "post")?.key ?? items.value[0]?.key ?? "post",
  );
  const confirmTitle = derived(() => {
    if (confirmKind.value === "bulk-enable") return "Enable content types?";
    if (confirmKind.value === "bulk-disable") return "Disable content types?";
    return "Delete content type?";
  });
  const confirmDescription = derived(() => {
    if (confirmKind.value === "bulk-enable") {
      return `Enable ${selectedKeys.value.length} selected content type${selectedKeys.value.length === 1 ? "" : "s"}?`;
    }
    if (confirmKind.value === "bulk-disable") {
      return `Disable ${selectedKeys.value.length} selected content type${selectedKeys.value.length === 1 ? "" : "s"}? Disabled types stay in the library but are hidden from creation flows.`;
    }
    const row = typeRows.value.find((item) => item.key === confirmTargetKey.value);
    return `Delete “${row?.name ?? confirmTargetKey.value}”? This cannot be undone.`;
  });
  const confirmLabel = derived(() => {
    if (confirmKind.value === "bulk-enable") return "Enable";
    if (confirmKind.value === "bulk-disable") return "Disable";
    return "Delete";
  });
  function supportIcon(name: string): Component {
    return (
      (
        {
          pencil: Pencil,
          image: ImageIcon,
          comments: MessageSquare,
          history: History,
          layout: LayoutGrid,
          user: UserRound,
          quote: Quote,
          tag: Tag,
          cart: ShoppingBag,
        } as Record<string, Component>
      )[name] ?? Check
    );
  }
  function selectAll(checked: boolean | "indeterminate") {
    selectedKeys.value = checked === true ? shownTypes.value.map((row) => row.key) : [];
  }
  function setSelected(key: string, checked: boolean | "indeterminate") {
    selectedKeys.value =
      checked === true
        ? selectedKeys.value.includes(key)
          ? selectedKeys.value
          : [...selectedKeys.value, key]
        : selectedKeys.value.filter((value) => value !== key);
  }
  function toggleSort(field: SortField) {
    if (sortField.value === field) {
      sortDir.value = sortDir.value === "asc" ? "desc" : "asc";
      return;
    }
    sortField.value = field;
    sortDir.value = "asc";
  }
  function requestBulk() {
    if (!bulkAction.value) return;
    if (bulkAction.value === "export") {
      exportData(selectedKeys.value.length ? selectedKeys.value : undefined);
      bulkAction.value = "";
      return;
    }
    if (!canManageContentTypes.value || !selectedKeys.value.length) return;
    confirmKind.value = bulkAction.value === "enable" ? "bulk-enable" : "bulk-disable";
    confirmTargetKey.value = null;
    confirmOpen.value = true;
  }
  function requestDelete(key: string) {
    if (!canManageContentTypes.value) return;
    confirmKind.value = "delete";
    confirmTargetKey.value = key;
    confirmOpen.value = true;
  }
  async function runConfirmedAction() {
    acting.value = true;
    error.value = null;
    try {
      if (confirmKind.value === "delete" && confirmTargetKey.value) {
        await deleteContentType(confirmTargetKey.value);
        items.value = items.value.filter((item) => item.key !== confirmTargetKey.value);
        selectedKeys.value = selectedKeys.value.filter((key) => key !== confirmTargetKey.value);
        flash.value = "Content type deleted.";
      } else {
        const enabled = confirmKind.value === "bulk-enable";
        for (const key of selectedKeys.value) {
          const row = items.value.find((item) => item.key === key);
          if (row && row.is_enabled !== enabled) {
            const updated = await updateContentType(key, { is_enabled: enabled });
            items.value = items.value.map((item) => (item.key === updated.key ? updated : item));
          }
        }
        selectedKeys.value = [];
        flash.value = enabled ? "Selected content types enabled." : "Selected content types disabled.";
      }
      bulkAction.value = "";
      confirmOpen.value = false;
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to complete that action.";
      confirmOpen.value = false;
    } finally {
      acting.value = false;
    }
  }
  function exportData(keys?: string[]) {
    const payload = keys?.length ? items.value.filter((item) => keys.includes(item.key)) : items.value;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "branble-content-types.json";
    anchor.click();
    URL.revokeObjectURL(url);
    flash.value = `Exported ${payload.length} content type${payload.length === 1 ? "" : "s"}.`;
  }
  async function importData(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !canManageContentTypes.value) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<ContentType>[];
      if (!Array.isArray(parsed)) throw new Error("The import file must contain a JSON array.");
      let createdCount = 0;
      for (const row of parsed) {
        if (!row.key || !row.name || items.value.some((item) => item.key === row.key)) continue;
        const created = await createContentType({
          key: row.key,
          name: row.name,
          singular_label: row.singular_label ?? row.name,
          plural_label: row.plural_label ?? `${row.name}s`,
          description: row.description ?? null,
          is_enabled: row.is_enabled ?? true,
        });
        items.value = [...items.value, created];
        createdCount += 1;
      }
      flash.value = createdCount
        ? `Imported ${createdCount} content type${createdCount === 1 ? "" : "s"}.`
        : "No new content types to import.";
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Unable to import content types.";
    } finally {
      input.value = "";
    }
  }
  const form = field({
    key: "",
    name: "",
    singular_label: "",
    plural_label: "",
    description: "",
    is_enabled: true,
  });
  const keyManual = field(false);
  async function load() {
    if (!canViewContent.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    forbidden.value = false;
    try {
      items.value = await listContentTypes();
      try {
        const taxonomyResult = await listTaxonomies({ sort: "name", per_page: 100 });
        taxonomies.value = taxonomyResult.items;
      } catch {
        taxonomies.value = [];
      }
      selectedKeys.value = selectedKeys.value.filter((key) => items.value.some((item) => item.key === key));
    } catch (err) {
      items.value = [];
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load content types.";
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
      is_enabled: true,
    };
    keyManual.value = false;
    fieldErrors.value = {};
  }
  function openCreate() {
    resetForm();
    showCreate.value = true;
    flash.value = null;
  }
  function onNameInput(value: string | number) {
    form.value.name = String(value);
    if (!keyManual.value) {
      const base = slugify(form.value.name).replace(/-/g, "_").slice(0, 64);
      form.value.key = base;
      form.value.singular_label = form.value.name;
      form.value.plural_label = form.value.name ? `${form.value.name}s` : "";
    }
  }
  async function save() {
    if (!canManageContentTypes.value) return;
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    flash.value = null;
    try {
      const created = await createContentType({
        key: form.value.key,
        name: form.value.name,
        singular_label: form.value.singular_label || form.value.name,
        plural_label: form.value.plural_label || `${form.value.name}s`,
        description: form.value.description || null,
        is_enabled: form.value.is_enabled,
      });
      items.value = [...items.value, created];
      showCreate.value = false;
      resetForm();
      flash.value = "Content type created.";
      activeTab.value = "post-types";
    } catch (err) {
      if (err instanceof ApiClientError) {
        fieldErrors.value = apiFieldErrorsToMap(err);
        error.value = err.message;
      } else {
        error.value = "Unable to create content type.";
      }
    } finally {
      saving.value = false;
    }
  }
  async function toggleEnabled(item: ContentType) {
    if (!canManageContentTypes.value) return;
    try {
      const updated = await updateContentType(item.key, { is_enabled: !item.is_enabled });
      items.value = items.value.map((row) => (row.key === updated.key ? updated : row));
      flash.value = updated.is_enabled ? "Content type enabled." : "Content type disabled.";
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to update content type.";
    }
  }
  mount(load);
  const bindings = {
    canViewContent,
    canManageContentTypes,
    items,
    taxonomies,
    loading,
    saving,
    acting,
    error,
    flash,
    forbidden,
    fieldErrors,
    showCreate,
    activeTab,
    search,
    statusFilter,
    viewMode,
    selectedKeys,
    bulkAction,
    importInput,
    sortField,
    sortDir,
    confirmOpen,
    confirmKind,
    confirmTargetKey,
    statusSelectOptions,
    bulkSelectOptions,
    typeRows,
    fieldRows,
    groupRows,
    shownTypes,
    shownTaxonomies,
    shownFields,
    shownGroups,
    currentCount,
    shownCount,
    headerChecked,
    firstFieldsTypeKey,
    confirmTitle,
    confirmDescription,
    confirmLabel,
    form,
    keyManual,
  };
  return ($slots) => {
    const {
      canViewContent,
      canManageContentTypes,
      items,
      taxonomies,
      loading,
      saving,
      acting,
      error,
      flash,
      forbidden,
      fieldErrors,
      showCreate,
      activeTab,
      search,
      statusFilter,
      viewMode,
      selectedKeys,
      bulkAction,
      importInput,
      sortField,
      sortDir,
      confirmOpen,
      confirmKind,
      confirmTargetKey,
      statusSelectOptions,
      bulkSelectOptions,
      typeRows,
      fieldRows,
      groupRows,
      shownTypes,
      shownTaxonomies,
      shownFields,
      shownGroups,
      currentCount,
      shownCount,
      headerChecked,
      firstFieldsTypeKey,
      confirmTitle,
      confirmDescription,
      confirmLabel,
      form,
      keyManual,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Content types" />
        <AppLayout>
          <div className="content-types-page min-h-full text-[#171626]">
            <main className="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-7 md:px-7">
              <div className="flex min-h-0 flex-col gap-12">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-4">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#eee2ff] text-[#7417df]">
                      <Layers3 className="size-[22px]" />
                    </span>
                    <div>
                      <h1 className="text-[22px] font-bold leading-tight tracking-[-0.03em] text-[#171626]">
                        Content Types
                      </h1>
                      <p className="mt-1 text-[15px] text-[#55536a]">
                        Create and manage custom content types, taxonomies, and custom fields for structured
                        content.
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <input
                      ref={scopeRef(bindings.importInput)}
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={(event: any) => importData(event.nativeEvent)}
                    />
                    {canManageContentTypes ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="outline"
                            className="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white px-5"
                          >
                            <ArrowUpFromLine className="size-4" />
                            Import / Export
                            <ChevronDown className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="min-w-[180px] rounded-[12px] border border-[#e5e1ed] bg-white p-1.5"
                        >
                          <DropdownMenuItem
                            className="cursor-pointer gap-2 rounded-[8px] px-3 py-2 text-sm"
                            onSelect={($event: any) => {
                              importInput?.click();
                            }}
                          >
                            <ArrowUpFromLine className="size-4" />
                            Import
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="cursor-pointer gap-2 rounded-[8px] px-3 py-2 text-sm"
                            onSelect={($event: any) => {
                              exportData();
                            }}
                          >
                            <ArrowDownToLine className="size-4" />
                            Export
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : null}
                    {canManageContentTypes ? (
                      <Button
                        type="button"
                        className="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                        onClick={openCreate}
                      >
                        <Plus className="size-5" />
                        Add Content Type
                      </Button>
                    ) : null}
                  </div>
                </div>
                {forbidden ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
                    You do not have permission to view content types.
                  </div>
                ) : loading ? (
                  <div className="space-y-3">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-80 w-full" />
                  </div>
                ) : (
                  <>
                    {error ? (
                      <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
                        {error}{" "}
                        <button
                          className="ml-2 underline"
                          onClick={($event: any) => {
                            bindings.error.value = null;
                          }}
                        >
                          Dismiss
                        </button>
                      </p>
                    ) : null}
                    {flash ? <p className="text-sm text-emerald-700">{flash}</p> : null}
                    <div className="content-types-layout grid min-h-0 flex-1 grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
                      <section className="min-w-0">
                        <div className="mb-6 flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-[14px] border border-[#e0deeb]/80 bg-white/65 p-1">
                          {each(
                            [
                              { id: "post-types", label: "Post Types", count: typeRows.length },
                              { id: "taxonomies", label: "Taxonomies", count: taxonomies.length },
                              { id: "custom-fields", label: "Custom Fields", count: fieldRows.length },
                              { id: "field-groups", label: "Field Groups", count: groupRows.length },
                            ],
                            (tab, __index) => (
                              <button
                                key={tab.id}
                                className={cx(
                                  "flex h-[36px] shrink-0 items-center gap-3 rounded-[11px] px-5 text-[13px] font-semibold transition-colors",
                                  cx(
                                    activeTab === tab.id
                                      ? "bg-gradient-to-b from-[#8b29f4] to-[#6410d0] text-white shadow-[0_1px_3px_rgba(92,20,182,.22)]"
                                      : "text-[#19182e] hover:bg-violet-50",
                                  ),
                                )}
                                onClick={($event: any) => {
                                  bindings.activeTab.value = tab.id as HubTab;
                                }}
                              >
                                <span>{tab.label}</span>
                                <span
                                  className={cx(
                                    "rounded-full px-2 py-0.5 text-[11px]",
                                    cx(
                                      activeTab === tab.id
                                        ? "bg-white/20 text-white"
                                        : "bg-[#efedf6] text-[#29273c]",
                                    ),
                                  )}
                                >
                                  {tab.count}
                                </span>
                              </button>
                            ),
                          )}
                        </div>
                        <div className="mb-6 flex flex-wrap items-center gap-3">
                          <SearchField
                            modelValue={search}
                            onUpdateModelValue={($value: any) => {
                              bindings.search.value = $value;
                            }}
                            placeholder={
                              activeTab === "post-types"
                                ? "Search post types..."
                                : `Search ${activeTab.replace("-", " ")}...`
                            }
                            aria-label={activeTab === "post-types" ? "Search post types" : `Search ${activeTab}`}
                            className="min-w-[220px] max-w-[368px] border-[#dedce9]"
                          />
                          {activeTab === "post-types" ? (
                            <Select
                              modelValue={statusFilter}
                              onUpdateModelValue={($value: any) => {
                                bindings.statusFilter.value = $value;
                              }}
                              options={statusSelectOptions}
                              placeholder="All Statuses"
                              aria-label="Filter by status"
                              className="min-w-[185px]"
                            />
                          ) : null}
                          <div className="ml-auto flex h-[42px] overflow-hidden rounded-[10px] border border-[#dedce9] bg-white p-[2px]">
                            <button
                              type="button"
                              aria-label="Grid view"
                              className={cx(
                                "flex w-[54px] items-center justify-center rounded-[8px]",
                                cx(
                                  viewMode === "grid"
                                    ? "bg-gradient-to-b from-[#8b29f4] to-[#6410d0] text-white"
                                    : "text-[#28273c]",
                                ),
                              )}
                              onClick={($event: any) => {
                                bindings.viewMode.value = "grid";
                              }}
                            >
                              <Grid2X2 className="size-[18px]" />
                            </button>
                            <button
                              type="button"
                              aria-label="List view"
                              className={cx(
                                "flex w-[54px] items-center justify-center rounded-[8px]",
                                cx(
                                  viewMode === "list"
                                    ? "bg-gradient-to-b from-[#8b29f4] to-[#6410d0] text-white"
                                    : "text-[#28273c]",
                                ),
                              )}
                              onClick={($event: any) => {
                                bindings.viewMode.value = "list";
                              }}
                            >
                              <List className="size-[20px]" />
                            </button>
                          </div>
                        </div>
                        {activeTab === "post-types" ? (
                          <>
                            {shownTypes.length === 0 ? (
                              <EmptyState
                                title="No content types found"
                                description="Try adjusting your search or create a new content type."
                                className="border border-[#dfddeb]/80 bg-white/80"
                                icon={
                                  <>
                                    <span className="flex size-14 items-center justify-center rounded-[15px] bg-[#f0e7ff] text-violet-700">
                                      <Layers3 className="size-7" />
                                    </span>
                                  </>
                                }
                                action={
                                  canManageContentTypes ? (
                                    <>
                                      <Button
                                        className="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none"
                                        onClick={openCreate}
                                      >
                                        <Plus className="size-5" />
                                        Add Content Type
                                      </Button>
                                    </>
                                  ) : null
                                }
                              />
                            ) : viewMode === "grid" ? (
                              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                                {each(shownTypes, (row, __index) => (
                                  <article
                                    key={row.key}
                                    className="overflow-hidden rounded-[13px] border border-[#dfddeb]/80 bg-white/80 shadow-[0_2px_8px_rgba(32,24,64,.025)]"
                                  >
                                    <div className="flex items-start justify-between gap-3 p-4">
                                      <div className="flex min-w-0 items-start gap-3">
                                        <span className="flex size-[44px] shrink-0 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-[#7017df]">
                                          {row.icon === "portfolio" ? (
                                            <BriefcaseBusiness className="size-[22px]" />
                                          ) : row.icon === "team" ? (
                                            <UsersRound className="size-[22px]" />
                                          ) : row.icon === "testimonial" ? (
                                            <Star className="size-[22px]" />
                                          ) : row.icon === "product" ? (
                                            <ShoppingBag className="size-[22px]" />
                                          ) : (
                                            <FileText className="size-[22px]" />
                                          )}
                                        </span>
                                        <div className="min-w-0">
                                          <div className="flex flex-wrap items-center gap-2">
                                            <Link
                                              href={adminUrl(`/content-types/${row.key}`)}
                                              className="text-[14px] font-extrabold text-[#151527] hover:underline"
                                            >
                                              {row.name}
                                            </Link>
                                            {row.builtin ? (
                                              <span className="rounded-full bg-[#efe3ff] px-2 py-0.5 text-[10px] font-bold text-[#6720c4]">
                                                Core
                                              </span>
                                            ) : null}
                                          </div>
                                          <p className="mt-0.5 line-clamp-2 text-[11px] leading-4 text-[#25243b]">
                                            {row.description}
                                          </p>
                                        </div>
                                      </div>
                                      <Checkbox
                                        checked={selectedKeys.includes(row.key)}
                                        aria-label={`Select ${row.name}`}
                                        onUpdateChecked={(value: boolean) => setSelected(row.key, value)}
                                      />
                                    </div>
                                    <div className="space-y-3 border-t border-[#e9e7ef] px-4 py-3">
                                      <div className="flex items-center justify-between gap-2 text-[12px]">
                                        <span className="rounded-[9px] bg-[#f0eef8] px-3 py-1.5 font-semibold text-[#17172c]">
                                          {row.slug}
                                        </span>
                                        <span className="font-semibold text-[#17172c]">
                                          {row.entries}
                                          {" entries"}
                                        </span>
                                      </div>
                                      <div className="flex w-fit items-center gap-2 rounded-full bg-[#f4f2fa] px-2.5 py-1.5 text-[#131326]">
                                        {each(row.support, (icon, index) => (
                                          <Dynamic
                                            as={supportIcon(icon)}
                                            key={`${row.key}-grid-${index}`}
                                            className="size-[16px]"
                                          />
                                        ))}
                                      </div>
                                      <div className="flex items-center justify-between gap-2">
                                        <button
                                          type="button"
                                          className={cx(
                                            "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold",
                                            cx(
                                              row.enabled
                                                ? "bg-[#dcf7e5] text-[#135b2d]"
                                                : "bg-[#f3e9e9] text-[#8f2929]",
                                            ),
                                          )}
                                          disabled={!canManageContentTypes}
                                          onClick={($event: any) => {
                                            toggleEnabled(row.item);
                                          }}
                                        >
                                          <Check className="size-3.5 rounded-full bg-[#19ad4b] p-0.5 text-white" />
                                          {row.enabled ? "Active" : "Disabled"}
                                        </button>
                                        <div className="flex items-center gap-2">
                                          <Link
                                            href={adminUrl(`/content-types/${row.key}`)}
                                            className="rounded p-1 text-[#17172c] hover:bg-violet-50"
                                            aria-label={`Configure ${row.name}`}
                                          >
                                            <Pencil className="size-[17px]" />
                                          </Link>
                                          <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                              <button
                                                type="button"
                                                className="rounded p-1 text-[#17172c] hover:bg-violet-50"
                                                aria-label={`More actions for ${row.name}`}
                                              >
                                                <MoreVertical className="size-[18px]" />
                                              </button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent
                                              align="end"
                                              className="min-w-[180px] rounded-[12px] border border-[#e5e1ed] bg-white p-1.5"
                                            >
                                              <DropdownMenuItem
                                                asChild
                                                className="cursor-pointer rounded-[8px] px-3 py-2 text-sm"
                                              >
                                                <Link href={adminUrl(`/content-types/${row.key}`)}>Configure</Link>
                                              </DropdownMenuItem>
                                              <DropdownMenuItem
                                                asChild
                                                className="cursor-pointer rounded-[8px] px-3 py-2 text-sm"
                                              >
                                                <Link href={adminUrl(`/content-types/${row.key}/fields`)}>
                                                  Manage fields
                                                </Link>
                                              </DropdownMenuItem>
                                              {canManageContentTypes ? (
                                                <DropdownMenuItem
                                                  className="cursor-pointer rounded-[8px] px-3 py-2 text-sm"
                                                  onSelect={($event: any) => {
                                                    toggleEnabled(row.item);
                                                  }}
                                                >
                                                  {row.enabled ? "Disable" : "Enable"}
                                                </DropdownMenuItem>
                                              ) : null}
                                              {canManageContentTypes && !row.builtin ? (
                                                <DropdownMenuItem
                                                  className="cursor-pointer rounded-[8px] px-3 py-2 text-sm text-red-600"
                                                  onSelect={($event: any) => {
                                                    requestDelete(row.key);
                                                  }}
                                                >
                                                  Delete
                                                </DropdownMenuItem>
                                              ) : null}
                                            </DropdownMenuContent>
                                          </DropdownMenu>
                                        </div>
                                      </div>
                                    </div>
                                  </article>
                                ))}
                              </div>
                            ) : (
                              <div className="overflow-x-auto rounded-[13px] border border-[#dfddeb]/80 bg-white/80 shadow-[0_2px_8px_rgba(32,24,64,.025)]">
                                <table className="w-full min-w-[890px] border-collapse text-left">
                                  <thead className="h-[48px] border-b border-[#e6e4ee] text-[12px] font-bold text-[#17172b]">
                                    <tr>
                                      <th className="w-14 px-4">
                                        <Checkbox
                                          checked={headerChecked}
                                          aria-label="Select all content types"
                                          onUpdateChecked={selectAll}
                                        />
                                      </th>
                                      <th className="px-2">
                                        <button
                                          type="button"
                                          className="inline-flex items-center"
                                          onClick={($event: any) => {
                                            toggleSort("name");
                                          }}
                                        >
                                          {"Name "}
                                          <span className="ml-1 text-[10px]">↕</span>
                                        </button>
                                      </th>
                                      <th className="px-3">
                                        <button
                                          type="button"
                                          className="inline-flex items-center"
                                          onClick={($event: any) => {
                                            toggleSort("slug");
                                          }}
                                        >
                                          {"Slug "}
                                          <span className="ml-1 text-[10px]">↕</span>
                                        </button>
                                      </th>
                                      <th className="px-3 text-center">
                                        <button
                                          type="button"
                                          className="inline-flex items-center"
                                          onClick={($event: any) => {
                                            toggleSort("entries");
                                          }}
                                        >
                                          {"Entries "}
                                          <span className="ml-1 text-[10px]">↕</span>
                                        </button>
                                      </th>
                                      <th className="px-3">Support</th>
                                      <th className="px-3">
                                        <button
                                          type="button"
                                          className="inline-flex items-center"
                                          onClick={($event: any) => {
                                            toggleSort("status");
                                          }}
                                        >
                                          {"Status "}
                                          <span className="ml-1 text-[10px]">↕</span>
                                        </button>
                                      </th>
                                      <th className="px-4 text-center">Actions</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {each(shownTypes, (row, __index) => (
                                      <tr
                                        key={row.key}
                                        className="h-[72px] border-b border-[#e9e7ef] last:border-0 hover:bg-[#fcfbff]"
                                      >
                                        <td className="px-4">
                                          <Checkbox
                                            checked={selectedKeys.includes(row.key)}
                                            aria-label={`Select ${row.name}`}
                                            onUpdateChecked={(value: boolean) => setSelected(row.key, value)}
                                          />
                                        </td>
                                        <td className="px-2">
                                          <div className="flex min-w-0 items-center gap-3">
                                            <span className="flex size-[44px] shrink-0 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-[#7017df]">
                                              {row.icon === "portfolio" ? (
                                                <BriefcaseBusiness className="size-[22px]" />
                                              ) : row.icon === "team" ? (
                                                <UsersRound className="size-[22px]" />
                                              ) : row.icon === "testimonial" ? (
                                                <Star className="size-[22px]" />
                                              ) : row.icon === "product" ? (
                                                <ShoppingBag className="size-[22px]" />
                                              ) : (
                                                <FileText className="size-[22px]" />
                                              )}
                                            </span>
                                            <div className="min-w-0">
                                              <div className="flex items-center gap-2">
                                                <Link
                                                  href={adminUrl(`/content-types/${row.key}`)}
                                                  className="text-[14px] font-extrabold text-[#151527] hover:underline"
                                                >
                                                  {row.name}
                                                </Link>
                                                {row.builtin ? (
                                                  <span className="rounded-full bg-[#efe3ff] px-2 py-0.5 text-[10px] font-bold text-[#6720c4]">
                                                    Core
                                                  </span>
                                                ) : null}
                                              </div>
                                              <p className="mt-0.5 max-w-[260px] truncate text-[11px] leading-4 text-[#25243b]">
                                                {row.description}
                                              </p>
                                            </div>
                                          </div>
                                        </td>
                                        <td className="px-3">
                                          <span className="rounded-[9px] bg-[#f0eef8] px-3 py-1.5 text-[12px] font-semibold text-[#17172c]">
                                            {row.slug}
                                          </span>
                                        </td>
                                        <td className="px-3 text-center text-[13px] font-semibold text-[#17172c]">
                                          {row.entries}
                                        </td>
                                        <td className="px-3">
                                          <div className="flex w-fit items-center gap-2 rounded-full bg-[#f4f2fa] px-2.5 py-1.5 text-[#131326]">
                                            {each(row.support, (icon, index) => (
                                              <Dynamic
                                                as={supportIcon(icon)}
                                                key={`${row.key}-${index}`}
                                                className="size-[16px]"
                                              />
                                            ))}
                                          </div>
                                        </td>
                                        <td className="px-3">
                                          <button
                                            type="button"
                                            className={cx(
                                              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold",
                                              cx(
                                                row.enabled
                                                  ? "bg-[#dcf7e5] text-[#135b2d]"
                                                  : "bg-[#f3e9e9] text-[#8f2929]",
                                              ),
                                            )}
                                            disabled={!canManageContentTypes}
                                            onClick={($event: any) => {
                                              toggleEnabled(row.item);
                                            }}
                                          >
                                            <Check className="size-3.5 rounded-full bg-[#19ad4b] p-0.5 text-white" />
                                            {row.enabled ? "Active" : "Disabled"}
                                          </button>
                                        </td>
                                        <td className="px-4">
                                          <div className="flex items-center justify-center gap-3">
                                            <Link
                                              href={adminUrl(`/content-types/${row.key}`)}
                                              className="rounded p-1 text-[#17172c] hover:bg-violet-50"
                                              aria-label={`Configure ${row.name}`}
                                            >
                                              <Pencil className="size-[17px]" />
                                            </Link>
                                            <DropdownMenu>
                                              <DropdownMenuTrigger asChild>
                                                <button
                                                  type="button"
                                                  className="rounded p-1 text-[#17172c] hover:bg-violet-50"
                                                  aria-label={`More actions for ${row.name}`}
                                                >
                                                  <MoreVertical className="size-[18px]" />
                                                </button>
                                              </DropdownMenuTrigger>
                                              <DropdownMenuContent
                                                align="end"
                                                className="min-w-[180px] rounded-[12px] border border-[#e5e1ed] bg-white p-1.5"
                                              >
                                                <DropdownMenuItem
                                                  asChild
                                                  className="cursor-pointer rounded-[8px] px-3 py-2 text-sm"
                                                >
                                                  <Link href={adminUrl(`/content-types/${row.key}`)}>
                                                    Configure
                                                  </Link>
                                                </DropdownMenuItem>
                                                <DropdownMenuItem
                                                  asChild
                                                  className="cursor-pointer rounded-[8px] px-3 py-2 text-sm"
                                                >
                                                  <Link href={adminUrl(`/content-types/${row.key}/fields`)}>
                                                    Manage fields
                                                  </Link>
                                                </DropdownMenuItem>
                                                {canManageContentTypes ? (
                                                  <DropdownMenuItem
                                                    className="cursor-pointer rounded-[8px] px-3 py-2 text-sm"
                                                    onSelect={($event: any) => {
                                                      toggleEnabled(row.item);
                                                    }}
                                                  >
                                                    {row.enabled ? "Disable" : "Enable"}
                                                  </DropdownMenuItem>
                                                ) : null}
                                                {canManageContentTypes && !row.builtin ? (
                                                  <DropdownMenuItem
                                                    className="cursor-pointer rounded-[8px] px-3 py-2 text-sm text-red-600"
                                                    onSelect={($event: any) => {
                                                      requestDelete(row.key);
                                                    }}
                                                  >
                                                    Delete
                                                  </DropdownMenuItem>
                                                ) : null}
                                              </DropdownMenuContent>
                                            </DropdownMenu>
                                          </div>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </>
                        ) : activeTab === "taxonomies" ? (
                          <div className="overflow-x-auto rounded-[13px] border border-[#dfddeb]/80 bg-white/80">
                            {shownTaxonomies.length === 0 ? (
                              <EmptyState
                                title="No taxonomies found"
                                description="Create taxonomies to organize content across your content types."
                                className="border-0 bg-transparent"
                                icon={
                                  <>
                                    <span className="flex size-14 items-center justify-center rounded-[15px] bg-[#f0e7ff] text-violet-700">
                                      <Layers3 className="size-7" />
                                    </span>
                                  </>
                                }
                                action={
                                  <>
                                    <Button
                                      asChild
                                      variant="outline"
                                      className="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white px-5"
                                    >
                                      <Link href={adminUrl("/taxonomies")}>Manage Taxonomies</Link>
                                    </Button>
                                  </>
                                }
                              />
                            ) : (
                              <table className="w-full min-w-[650px] text-left">
                                <thead className="h-[48px] border-b border-[#e6e4ee] text-[12px] font-bold">
                                  <tr>
                                    <th className="w-14 px-4" />
                                    <th className="px-3">Name</th>
                                    <th className="px-3">Slug</th>
                                    <th className="px-3">Type</th>
                                    <th className="px-3">Status</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {each(shownTaxonomies, (row, __index) => (
                                    <tr key={row.key} className="h-[64px] border-b border-[#e9e7ef] last:border-0">
                                      <td className="px-4">
                                        <span className="flex size-9 items-center justify-center rounded-lg bg-[#f0e5ff] text-violet-700">
                                          <Layers3 className="size-5" />
                                        </span>
                                      </td>
                                      <td className="px-3">
                                        <Link
                                          href={adminUrl(`/taxonomies/${row.key}`)}
                                          className="text-sm font-bold hover:text-violet-700"
                                        >
                                          {row.name}
                                        </Link>
                                        <div className="text-[11px] text-slate-600">{row.description}</div>
                                      </td>
                                      <td className="px-3">
                                        <span className="rounded-lg bg-[#f0eef8] px-3 py-1.5 text-xs">
                                          {row.key}
                                        </span>
                                      </td>
                                      <td className="px-3 text-xs">{row.is_builtin ? "Core" : "Custom"}</td>
                                      <td className="px-3">
                                        <span
                                          className={cx(
                                            "rounded-full px-3 py-1.5 text-[11px] font-bold",
                                            cx(
                                              row.is_enabled
                                                ? "bg-[#dcf7e5] text-[#135b2d]"
                                                : "bg-[#f3e9e9] text-[#8f2929]",
                                            ),
                                          )}
                                        >
                                          {row.is_enabled ? "Active" : "Disabled"}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          </div>
                        ) : activeTab === "custom-fields" ? (
                          <div className="overflow-x-auto rounded-[13px] border border-[#dfddeb]/80 bg-white/80">
                            {shownFields.length === 0 ? (
                              <EmptyState
                                title="No custom fields yet"
                                description="Add field definitions on a content type to extend its structured data."
                                className="border-0 bg-transparent"
                                icon={
                                  <>
                                    <span className="flex size-14 items-center justify-center rounded-[15px] bg-[#f0e7ff] text-violet-700">
                                      <FileText className="size-7" />
                                    </span>
                                  </>
                                }
                                action={
                                  <>
                                    <Button
                                      asChild
                                      className="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none"
                                    >
                                      <Link href={adminUrl(`/content-types/${firstFieldsTypeKey}/fields`)}>
                                        Create Custom Field
                                      </Link>
                                    </Button>
                                  </>
                                }
                              />
                            ) : (
                              <table className="w-full min-w-[650px] text-left">
                                <thead className="h-[48px] border-b border-[#e6e4ee] text-[12px] font-bold">
                                  <tr>
                                    <th className="w-14 px-4" />
                                    <th className="px-3">Field</th>
                                    <th className="px-3">Key</th>
                                    <th className="px-3">Type</th>
                                    <th className="px-3">Content Type</th>
                                    <th className="px-3">Required</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {each(shownFields, (field, __index) => (
                                    <tr
                                      key={`${field.typeKey}-${field.id}`}
                                      className="h-[58px] border-b border-[#e9e7ef] last:border-0"
                                    >
                                      <td className="px-4">
                                        <span className="flex size-9 items-center justify-center rounded-lg bg-[#f0e5ff] text-violet-700">
                                          <FileText className="size-5" />
                                        </span>
                                      </td>
                                      <td className="px-3">
                                        <Link
                                          href={adminUrl(`/content-types/${field.typeKey}/fields`)}
                                          className="text-sm font-bold hover:text-violet-700"
                                        >
                                          {field.label}
                                        </Link>
                                      </td>
                                      <td className="px-3">
                                        <span className="rounded-lg bg-[#f0eef8] px-3 py-1.5 text-xs">
                                          {field.key}
                                        </span>
                                      </td>
                                      <td className="px-3 text-xs capitalize">
                                        {field.data_type.replace("_", " ")}
                                      </td>
                                      <td className="px-3 text-xs">{field.typeName}</td>
                                      <td className="px-3 text-xs">{field.required ? "Yes" : "No"}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          </div>
                        ) : (
                          <div className="overflow-x-auto rounded-[13px] border border-[#dfddeb]/80 bg-white/80">
                            {shownGroups.length === 0 ? (
                              <EmptyState
                                title="No field groups yet"
                                description="Field groups are derived from the group labels on your custom fields."
                                className="border-0 bg-transparent"
                                icon={
                                  <>
                                    <span className="flex size-14 items-center justify-center rounded-[15px] bg-[#f0e7ff] text-violet-700">
                                      <Settings2 className="size-7" />
                                    </span>
                                  </>
                                }
                              />
                            ) : (
                              <table className="w-full min-w-[650px] text-left">
                                <thead className="h-[48px] border-b border-[#e6e4ee] text-[12px] font-bold">
                                  <tr>
                                    <th className="px-5">Name</th>
                                    <th className="px-3">Slug</th>
                                    <th className="px-3">Fields</th>
                                    <th className="px-3">Assigned to</th>
                                    <th className="px-4">Actions</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {each(shownGroups, (group, __index) => (
                                    <tr
                                      key={group.slug}
                                      className="h-[62px] border-b border-[#e9e7ef] last:border-0"
                                    >
                                      <td className="px-5 text-sm font-bold">{group.name}</td>
                                      <td className="px-3">
                                        <span className="rounded-lg bg-[#f0eef8] px-3 py-1.5 text-xs">
                                          {group.slug}
                                        </span>
                                      </td>
                                      <td className="px-3 text-sm">{group.fields}</td>
                                      <td className="px-3 text-xs">{group.assigned}</td>
                                      <td className="px-4">
                                        <Link
                                          href={adminUrl(`/content-types/${firstFieldsTypeKey}/fields`)}
                                          className="inline-flex text-violet-700 hover:text-violet-900"
                                          aria-label={`Manage fields for ${group.name}`}
                                        >
                                          <Pencil className="size-4" />
                                        </Link>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          </div>
                        )}
                        <div className="mt-6 flex flex-wrap items-center gap-3">
                          <Select
                            modelValue={bulkAction}
                            onUpdateModelValue={($value: any) => {
                              bindings.bulkAction.value = $value;
                            }}
                            options={bulkSelectOptions}
                            placeholder="Bulk Actions"
                            aria-label="Bulk actions"
                            size="sm"
                            className="min-w-[160px]"
                          />
                          <Button
                            variant="outline"
                            className="h-10 rounded-[9px] border-[#b578f4] px-5 font-semibold text-[#6c16d3] shadow-none hover:bg-violet-50"
                            disabled={!bulkAction || (bulkAction !== "export" && !selectedKeys.length) || acting}
                            onClick={requestBulk}
                          >
                            Apply
                          </Button>
                          <span className="ml-auto text-[12px] text-[#25243b]">
                            {"Showing "}
                            {shownCount ? 1 : 0}–{shownCount}
                            {" of "}
                            {currentCount}{" "}
                            {activeTab === "post-types" ? "content types" : activeTab.replace("-", " ")}
                          </span>
                        </div>
                      </section>
                      <aside className="space-y-3 xl:mt-4">
                        <section className="rounded-[14px] border border-[#e2dfed]/75 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.025)]">
                          <div className="mb-3 flex items-center gap-3">
                            <span className="flex size-11 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-violet-700">
                              <Layers3 className="size-6" />
                            </span>
                            <h2 className="text-[17px] font-extrabold tracking-tight text-[#151527]">
                              About Content Types
                            </h2>
                          </div>
                          <p className="text-[13px] leading-[1.52] text-[#25243b]">
                            Content types let you go beyond the default Posts and Pages. Create custom content
                            structures for your specific website needs, such as portfolios, team members,
                            testimonials, products, and more.
                          </p>
                        </section>
                        <section className="rounded-[14px] border border-[#e2dfed]/75 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.025)]">
                          <div className="mb-2 flex items-center gap-3">
                            <span className="flex size-10 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-violet-700">
                              <Zap className="size-5" />
                            </span>
                            <h2 className="text-[17px] font-extrabold tracking-tight text-[#151527]">
                              Quick Actions
                            </h2>
                          </div>
                          <div className="space-y-1">
                            {canManageContentTypes ? (
                              <button
                                className="flex h-[44px] w-full items-center gap-3 rounded-[10px] border border-[#e6e3ef] bg-white px-3 text-left text-[13px] font-semibold hover:bg-[#fbf8ff]"
                                onClick={openCreate}
                              >
                                <span className="flex size-8 items-center justify-center rounded-lg bg-[#f2eaff] text-violet-700">
                                  <SquarePen className="size-[17px]" />
                                </span>
                                Add Custom Post Type
                                <ChevronRight className="ml-auto size-4" />
                              </button>
                            ) : null}
                            <Link
                              href={adminUrl("/taxonomies")}
                              className="flex h-[44px] items-center gap-3 rounded-[10px] border border-[#e6e3ef] bg-white px-3 text-[13px] font-semibold hover:bg-[#fbf8ff]"
                            >
                              <span className="flex size-8 items-center justify-center rounded-lg bg-[#f2eaff] text-violet-700">
                                <Shapes className="size-[17px]" />
                              </span>
                              Manage Taxonomies
                              <ChevronRight className="ml-auto size-4" />
                            </Link>
                            <Link
                              href={adminUrl(`/content-types/${firstFieldsTypeKey}/fields`)}
                              className="flex h-[44px] items-center gap-3 rounded-[10px] border border-[#e6e3ef] bg-white px-3 text-[13px] font-semibold hover:bg-[#fbf8ff]"
                            >
                              <span className="flex size-8 items-center justify-center rounded-lg bg-[#f2eaff] text-violet-700">
                                <SquarePlus className="size-[17px]" />
                              </span>
                              Create Custom Field
                              <ChevronRight className="ml-auto size-4" />
                            </Link>
                            <button
                              className="flex h-[44px] w-full items-center gap-3 rounded-[10px] border border-[#e6e3ef] bg-white px-3 text-left text-[13px] font-semibold hover:bg-[#fbf8ff]"
                              onClick={($event: any) => {
                                bindings.activeTab.value = "field-groups";
                              }}
                            >
                              <span className="flex size-8 items-center justify-center rounded-lg bg-[#f2eaff] text-violet-700">
                                <Settings2 className="size-[17px]" />
                              </span>
                              Manage Field Groups
                              <ChevronRight className="ml-auto size-4" />
                            </button>
                          </div>
                        </section>
                        <section className="rounded-[14px] border border-[#e2dfed]/75 bg-white/80 p-4 shadow-[0_2px_8px_rgba(32,24,64,.025)]">
                          <div className="rounded-[10px] bg-[#f3eaff] p-3.5">
                            <div className="mb-2 flex items-center gap-3">
                              <Lightbulb className="size-6 text-violet-700" />
                              <h2 className="text-[17px] font-extrabold text-[#151527]">Tip</h2>
                            </div>
                            <p className="text-[13px] leading-[1.5] text-[#25243b]">
                              Use custom fields and taxonomies together with content types to build rich,
                              structured content that works seamlessly with the Page Builder and Theme Builder.
                            </p>
                          </div>
                        </section>
                      </aside>
                    </div>
                  </>
                )}
              </div>
            </main>
          </div>
          {showCreate ? (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#17122a]/35 p-4"
              onClick={($event: any) => {
                if ($event.target !== $event.currentTarget) return;
                bindings.showCreate.value = false;
              }}
            >
              <div className="w-full max-w-[560px] rounded-2xl border border-[#e2dfed] bg-white p-6 shadow-xl">
                <div className="mb-5 flex items-start justify-between">
                  <div>
                    <h2 className="text-xl font-bold">New content type</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Define the structure and labels for this content type.
                    </p>
                  </div>
                  <button
                    className="rounded-md p-1 text-slate-500 hover:bg-violet-50"
                    aria-label="Close"
                    onClick={($event: any) => {
                      bindings.showCreate.value = false;
                    }}
                  >
                    ×
                  </button>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="ct-name">Name</Label>
                    <Input id="ct-name" modelValue={form.name} onUpdateModelValue={onNameInput} />
                    <InputError message={fieldErrors.name} />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="ct-key">Key</Label>
                    <Input
                      id="ct-key"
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
                    />
                    <InputError message={fieldErrors.key} />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="ct-singular">Singular label</Label>
                    <Input
                      id="ct-singular"
                      modelValue={form.singular_label}
                      onUpdateModelValue={($value: any) => {
                        form.singular_label = $value;
                      }}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="ct-plural">Plural label</Label>
                    <Input
                      id="ct-plural"
                      modelValue={form.plural_label}
                      onUpdateModelValue={($value: any) => {
                        form.plural_label = $value;
                      }}
                    />
                  </div>
                </div>
                <div className="mt-4 grid gap-2">
                  <Label htmlFor="ct-desc">Description</Label>
                  <Textarea
                    id="ct-desc"
                    modelValue={form.description}
                    onUpdateModelValue={($value: any) => {
                      form.description = $value;
                    }}
                    rows={2}
                  />
                </div>
                <label className="mt-4 flex items-center gap-2">
                  <Checkbox
                    id="ct-enabled"
                    checked={form.is_enabled}
                    onUpdateChecked={($event: any) => {
                      form.is_enabled = $event === true;
                    }}
                  />
                  <span className="text-sm">Enabled</span>
                </label>
                <div className="mt-6 flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={($event: any) => {
                      bindings.showCreate.value = false;
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="button" disabled={saving} onClick={save}>
                    {saving ? "Creating…" : "Create Content Type"}
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
          <ConfirmDialog
            open={confirmOpen}
            onUpdateOpen={($value: any) => {
              bindings.confirmOpen.value = $value;
            }}
            title={confirmTitle}
            description={confirmDescription}
            confirmLabel={confirmLabel}
            variant={confirmKind === "delete" || confirmKind === "bulk-disable" ? "destructive" : "default"}
            loading={acting}
            onConfirm={runConfirmedAction}
          />
        </AppLayout>
      </>
    );
  };
});
export default Index;
