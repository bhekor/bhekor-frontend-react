import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Checkbox } from "@/components/controls";
import { listContents, listContentTypes } from "@/lib/content-api";
import { listTerms } from "@/lib/taxonomy-api";
import type { ContentItem, ContentType } from "@/types/content";
import type { CreateMenuItemPayload } from "@/types/navigation";
import type { TermItem } from "@/types/taxonomy";
import { ChevronRight, ChevronUp, FileText, Layers, Link2, Plus, Search, Tag } from "lucide-react";
import { derived, mount, field, observe, type Component } from "@/model";

const AddMenuItemsPanel = screen(function AddMenuItemsPanelController(ctx) {
  type AccordionKey = "pages" | "posts" | "custom" | "categories" | "tags" | "content_types";
  type SubTab = "recent" | "all" | "search";
  interface SelectableEntry {
    id: string;
    label: string;
    subtitle?: string;
  }
  const props = ctx.inputs<{
    disabled?: boolean;
    adding?: boolean;
    defaultNewTab?: boolean;
  }>();
  const emit = ctx.emit;
  const openSection = field<AccordionKey | null>("pages");
  const subTab = field<Record<"pages" | "posts" | "categories" | "tags", SubTab>>({
    pages: "recent",
    posts: "recent",
    categories: "recent",
    tags: "recent",
  });
  const searchQuery = field<Record<"pages" | "posts" | "categories" | "tags" | "content_types", string>>({
    pages: "",
    posts: "",
    categories: "",
    tags: "",
    content_types: "",
  });
  const selectedIds = field<Record<"pages" | "posts" | "categories" | "tags" | "content_types", string[]>>({
    pages: [],
    posts: [],
    categories: [],
    tags: [],
    content_types: [],
  });
  const pages = field<ContentItem[]>([]);
  const posts = field<ContentItem[]>([]);
  const categories = field<TermItem[]>([]);
  const tags = field<TermItem[]>([]);
  const contentTypes = field<ContentType[]>([]);
  const selectedContentType = field("");
  const customTypeItems = field<ContentItem[]>([]);
  const loadingSection = field<Record<string, boolean>>({});
  const loadedSection = field<Record<string, boolean>>({});
  const customLink = field({
    url: "https://",
    label: "",
    newTab: false,
  });
  const sections: Array<{ key: AccordionKey; label: string; icon: Component }> = [
    { key: "pages", label: "Pages", icon: FileText },
    { key: "posts", label: "Posts", icon: FileText },
    { key: "custom", label: "Custom Links", icon: Link2 },
    { key: "categories", label: "Categories", icon: Tag },
    { key: "tags", label: "Tags", icon: Tag },
    { key: "content_types", label: "Content Types", icon: Layers },
  ];
  function toggleSection(key: AccordionKey) {
    openSection.value = openSection.value === key ? null : key;
  }
  async function fetchPages() {
    if (loadedSection.value.pages) return;
    loadingSection.value.pages = true;
    try {
      const res = await listContents({ content_type: "page", per_page: 50, sort: "-updated_at" });
      pages.value = res.items;
      loadedSection.value.pages = true;
    } catch {
      pages.value = [];
    } finally {
      loadingSection.value.pages = false;
    }
  }
  async function fetchPosts() {
    if (loadedSection.value.posts) return;
    loadingSection.value.posts = true;
    try {
      const res = await listContents({ content_type: "post", per_page: 50, sort: "-updated_at" });
      posts.value = res.items;
      loadedSection.value.posts = true;
    } catch {
      posts.value = [];
    } finally {
      loadingSection.value.posts = false;
    }
  }
  async function fetchTermsFor(taxonomyKey: "category" | "tag", sectionKey: "categories" | "tags") {
    if (loadedSection.value[sectionKey]) return;
    loadingSection.value[sectionKey] = true;
    try {
      const res = await listTerms(taxonomyKey, { per_page: 50, sort: "name" });
      if (taxonomyKey === "category") {
        categories.value = res.items;
      } else {
        tags.value = res.items;
      }
      loadedSection.value[sectionKey] = true;
    } catch {
      if (taxonomyKey === "category") categories.value = [];
      else tags.value = [];
    } finally {
      loadingSection.value[sectionKey] = false;
    }
  }
  async function fetchContentTypesAndItems() {
    if (!loadedSection.value.content_types) {
      loadingSection.value.content_types = true;
      try {
        const types = await listContentTypes();
        contentTypes.value = types.filter((item) => item.is_enabled);
        if (!selectedContentType.value) {
          const custom = contentTypes.value.find((item) => item.key !== "page" && item.key !== "post");
          selectedContentType.value = custom?.key ?? contentTypes.value[0]?.key ?? "";
        }
        loadedSection.value.content_types = true;
      } catch {
        contentTypes.value = [];
      } finally {
        loadingSection.value.content_types = false;
      }
    }

    if (selectedContentType.value) {
      await fetchCustomTypeItems(selectedContentType.value);
    }
  }
  async function fetchCustomTypeItems(typeKey: string) {
    if (!typeKey) {
      customTypeItems.value = [];
      return;
    }
    loadingSection.value.content_type_items = true;
    try {
      const res = await listContents({ content_type: typeKey, per_page: 50, sort: "-updated_at" });
      customTypeItems.value = res.items;
    } catch {
      customTypeItems.value = [];
    } finally {
      loadingSection.value.content_type_items = false;
    }
  }
  observe(openSection, (section) => {
    if (section === "pages") void fetchPages();
    else if (section === "posts") void fetchPosts();
    else if (section === "categories") void fetchTermsFor("category", "categories");
    else if (section === "tags") void fetchTermsFor("tag", "tags");
    else if (section === "content_types") void fetchContentTypesAndItems();
  });
  observe(selectedContentType, (typeKey) => {
    selectedIds.value.content_types = [];
    if (openSection.value === "content_types" && typeKey) {
      void fetchCustomTypeItems(typeKey);
    }
  });
  mount(() => {
    void fetchPages();
  });
  function entriesFor(section: "pages" | "posts" | "categories" | "tags"): SelectableEntry[] {
    let raw: SelectableEntry[] = [];
    if (section === "pages") {
      raw = pages.value.map((p) => ({ id: p.id, label: p.title, subtitle: p.slug }));
    } else if (section === "posts") {
      raw = posts.value.map((p) => ({ id: p.id, label: p.title, subtitle: p.slug }));
    } else if (section === "categories") {
      raw = categories.value.map((t) => ({ id: t.id, label: t.name, subtitle: t.slug }));
    } else {
      raw = tags.value.map((t) => ({ id: t.id, label: t.name, subtitle: t.slug }));
    }

    const activeTab = subTab.value[section];
    if (activeTab === "recent") {
      return raw.slice(0, 6);
    }
    if (activeTab === "search") {
      const q = searchQuery.value[section].trim().toLowerCase();
      if (!q) return raw;
      return raw.filter(
        (item) => item.label.toLowerCase().includes(q) || (item.subtitle ?? "").toLowerCase().includes(q),
      );
    }
    return [...raw].sort((a, b) => a.label.localeCompare(b.label));
  }
  const filteredCustomTypeEntries = derived<SelectableEntry[]>(() => {
    const q = searchQuery.value.content_types.trim().toLowerCase();
    const raw = customTypeItems.value.map((item) => ({ id: item.id, label: item.title, subtitle: item.slug }));
    if (!q) return raw;
    return raw.filter(
      (item) => item.label.toLowerCase().includes(q) || (item.subtitle ?? "").toLowerCase().includes(q),
    );
  });
  function isChecked(section: keyof typeof selectedIds.value, id: string): boolean {
    return selectedIds.value[section].includes(id);
  }
  function toggleChecked(section: keyof typeof selectedIds.value, id: string, checked: boolean | "indeterminate") {
    const list = selectedIds.value[section];
    if (checked === true) {
      if (!list.includes(id)) {
        selectedIds.value[section] = [...list, id];
      }
    } else {
      selectedIds.value[section] = list.filter((item) => item !== id);
    }
  }
  function addFromCollection(section: "pages" | "posts" | "categories" | "tags" | "content_types") {
    const ids = selectedIds.value[section];
    if (!ids.length || props.disabled || props.adding) return;

    const target = props.defaultNewTab ? "_blank" : "_self";
    let payloads: CreateMenuItemPayload[] = [];

    if (section === "pages" || section === "posts" || section === "content_types") {
      const source = section === "pages" ? pages.value : section === "posts" ? posts.value : customTypeItems.value;
      const byId = new Map(source.map((item) => [item.id, item]));
      payloads = ids
        .map((id) => byId.get(id))
        .filter((item): item is ContentItem => Boolean(item))
        .map((item) => ({
          label: item.title,
          type: "content" as const,
          content_id: item.id,
          target,
          is_enabled: true,
        }));
    } else {
      const source = section === "categories" ? categories.value : tags.value;
      const byId = new Map(source.map((item) => [item.id, item]));
      payloads = ids
        .map((id) => byId.get(id))
        .filter((item): item is TermItem => Boolean(item))
        .map((item) => ({
          label: item.name,
          type: "taxonomy" as const,
          term_id: item.id,
          target,
          is_enabled: true,
        }));
    }

    if (payloads.length) {
      emit("add", payloads);
      selectedIds.value[section] = [];
    }
  }
  const canAddCustomLink = derived(() => {
    const url = customLink.value.url.trim();
    const label = customLink.value.label.trim();
    return Boolean(label && url && url !== "https://" && url !== "http://");
  });
  function addCustomLink() {
    if (!canAddCustomLink.value || props.disabled || props.adding) return;
    const rawUrl = customLink.value.url.trim();
    const isExternal = /^https?:\/\//i.test(rawUrl);
    emit("add", [
      {
        label: customLink.value.label.trim(),
        type: isExternal ? "external" : "custom",
        url: rawUrl,
        target: customLink.value.newTab || props.defaultNewTab ? "_blank" : "_self",
        is_enabled: true,
      },
    ]);
    customLink.value = { url: "https://", label: "", newTab: false };
  }
  function isTabSection(key: AccordionKey): key is "pages" | "posts" | "categories" | "tags" {
    return key === "pages" || key === "posts" || key === "categories" || key === "tags";
  }
  const bindings = {
    props,
    emit,
    openSection,
    subTab,
    searchQuery,
    selectedIds,
    pages,
    posts,
    categories,
    tags,
    contentTypes,
    selectedContentType,
    customTypeItems,
    loadingSection,
    loadedSection,
    customLink,
    sections,
    filteredCustomTypeEntries,
    canAddCustomLink,
  };
  return ($slots) => {
    const {
      props,
      emit,
      openSection,
      subTab,
      searchQuery,
      selectedIds,
      pages,
      posts,
      categories,
      tags,
      contentTypes,
      selectedContentType,
      customTypeItems,
      loadingSection,
      loadedSection,
      customLink,
      sections,
      filteredCustomTypeEntries,
      canAddCustomLink,
    } = viewValues(bindings);
    const { disabled, adding, defaultNewTab } = props;
    return (
      <>
        <section className="rounded-[14px] border border-[#e4e1ed] bg-white p-4 shadow-[0_1px_3px_rgba(22,18,42,0.03)]">
          <h2 className="mb-3.5 text-[15px] font-bold tracking-[-0.015em] text-[#141326]">Add Menu Items</h2>
          <div className="space-y-2.5">
            {each(sections, ({ key: sectionKey, ...section }, __index) => (
              <div key={sectionKey} className="overflow-hidden rounded-[10px] border border-[#e3e0ee] bg-white">
                <button
                  type="button"
                  className="flex h-[42px] w-full items-center gap-2.5 px-3.5 text-left text-[13.5px] font-bold text-[#171628] transition-colors hover:bg-[#faf8fe]"
                  aria-expanded={openSection === sectionKey}
                  onClick={($event: any) => {
                    toggleSection(sectionKey);
                  }}
                >
                  <Dynamic as={section.icon} className="size-[17px] shrink-0 text-[#322f47] stroke-[1.8]" />
                  <span className="flex-1 truncate">{section.label}</span>
                  {openSection === sectionKey ? (
                    <ChevronUp className="size-4 shrink-0 text-[#4a4761]" />
                  ) : (
                    <ChevronRight className="size-4 shrink-0 text-[#4a4761]" />
                  )}
                </button>
                {openSection === sectionKey ? (
                  <div className="border-t border-[#eeecf5] px-3.5 pb-3.5 pt-3">
                    {isTabSection(sectionKey) ? (
                      <>
                        <div className="mb-3 flex items-center gap-1">
                          {each(
                            [
                              { key: "recent", label: "Most Recent" },
                              { key: "all", label: "View All" },
                              { key: "search", label: "Search" },
                            ] as const,
                            (tab, __index) => (
                              <button
                                key={tab.key}
                                type="button"
                                className={cx(
                                  "rounded-[7px] px-2.5 py-1 text-[12px] transition-colors",
                                  cx(
                                    subTab[sectionKey] === tab.key
                                      ? "bg-[#efe7ff] font-semibold text-[#6d28d9]"
                                      : "font-medium text-[#2c2a40] hover:bg-[#f7f5fc]",
                                  ),
                                )}
                                onClick={($event: any) => {
                                  subTab[sectionKey] = tab.key;
                                }}
                              >
                                {tab.label}
                              </button>
                            ),
                          )}
                        </div>
                        {subTab[sectionKey] === "search" ? (
                          <div className="relative mb-2.5">
                            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#6e6a85]" />
                            <input
                              value={searchQuery[sectionKey] ?? ""}
                              onChange={($event: any) => {
                                searchQuery[sectionKey] = $event.target.value;
                              }}
                              type="search"
                              placeholder={`Search ${section.label.toLowerCase()}...`}
                              className="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white pl-8 pr-3 text-[12.5px] text-[#171628] outline-none placeholder:text-[#7c7892] focus:border-[#8b5cf6] focus:ring-2 focus:ring-violet-100"
                            />
                          </div>
                        ) : null}
                        {loadingSection[sectionKey] ? (
                          <div className="py-4 text-center text-xs text-[#6e6a85]">
                            {" Loading "}
                            {section.label.toLowerCase()}
                            {"… "}
                          </div>
                        ) : entriesFor(sectionKey).length === 0 ? (
                          <div className="py-4 text-center text-xs text-[#6e6a85]">
                            {" No "}
                            {section.label.toLowerCase()}
                            {" found. "}
                          </div>
                        ) : (
                          <ul className="max-h-[210px] space-y-2 overflow-y-auto pr-1">
                            {each(entriesFor(sectionKey), (entry, __index) => (
                              <li key={entry.id}>
                                <label className="flex cursor-pointer items-center gap-2.5 rounded-md py-0.5 text-[13px] font-medium text-[#1e1c30] hover:text-[#6d28d9]">
                                  <Checkbox
                                    size="sm"
                                    checked={isChecked(sectionKey, entry.id)}
                                    disabled={disabled || adding}
                                    onUpdateChecked={($event: any) => {
                                      toggleChecked(sectionKey, entry.id, $event);
                                    }}
                                  />
                                  <span className="truncate">{entry.label}</span>
                                </label>
                              </li>
                            ))}
                          </ul>
                        )}
                        <div className="mt-3.5 flex justify-end">
                          <button
                            type="button"
                            className="inline-flex h-[32px] items-center gap-1.5 rounded-[8px] border border-[#c7b4f3] bg-white px-3 text-[12px] font-semibold text-[#3f1c82] transition-colors hover:border-[#8b5cf6] hover:bg-[#f7f3ff] disabled:cursor-not-allowed disabled:opacity-45"
                            disabled={disabled || adding || selectedIds[sectionKey].length === 0}
                            onClick={($event: any) => {
                              addFromCollection(sectionKey);
                            }}
                          >
                            <Plus className="size-3.5" />
                            {" Add to Menu "}
                          </button>
                        </div>
                      </>
                    ) : sectionKey === "custom" ? (
                      <>
                        <form
                          className="space-y-2.5"
                          onSubmit={($event: any) => {
                            $event.preventDefault();
                            (addCustomLink as Function)($event);
                          }}
                        >
                          <div className="space-y-1">
                            <label className="block text-[12px] font-semibold text-[#2a2740]">URL</label>
                            <input
                              value={customLink.url ?? ""}
                              onChange={($event: any) => {
                                customLink.url = $event.target.value;
                              }}
                              type="text"
                              placeholder="https://example.com or /about"
                              disabled={disabled || adding}
                              className="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-3 text-[12.5px] text-[#171628] outline-none placeholder:text-[#7c7892] focus:border-[#8b5cf6] focus:ring-2 focus:ring-violet-100"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-[12px] font-semibold text-[#2a2740]">Link Text</label>
                            <input
                              value={customLink.label ?? ""}
                              onChange={($event: any) => {
                                customLink.label = $event.target.value;
                              }}
                              type="text"
                              placeholder="Navigation label"
                              disabled={disabled || adding}
                              className="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-3 text-[12.5px] text-[#171628] outline-none placeholder:text-[#7c7892] focus:border-[#8b5cf6] focus:ring-2 focus:ring-violet-100"
                            />
                          </div>
                          <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-[12px] font-medium text-[#2c2a40]">
                            <Checkbox
                              size="sm"
                              checked={customLink.newTab}
                              disabled={disabled || adding}
                              onUpdateChecked={($event: any) => {
                                customLink.newTab = $event === true;
                              }}
                            />
                            {" Open link in a new tab "}
                          </label>
                          <div className="flex justify-end pt-1">
                            <button
                              type="submit"
                              className="inline-flex h-[32px] items-center gap-1.5 rounded-[8px] border border-[#c7b4f3] bg-white px-3 text-[12px] font-semibold text-[#3f1c82] transition-colors hover:border-[#8b5cf6] hover:bg-[#f7f3ff] disabled:cursor-not-allowed disabled:opacity-45"
                              disabled={disabled || adding || !canAddCustomLink}
                            >
                              <Plus className="size-3.5" />
                              {" Add to Menu "}
                            </button>
                          </div>
                        </form>
                      </>
                    ) : (
                      <>
                        <div className="space-y-2.5">
                          <div className="space-y-1">
                            <label className="block text-[12px] font-semibold text-[#2a2740]">Content Type</label>
                            <select
                              value={selectedContentType ?? ""}
                              onChange={($event: any) => {
                                bindings.selectedContentType.value = $event.target.value;
                              }}
                              disabled={disabled || loadingSection.content_types}
                              className="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-2.5 text-[12.5px] font-medium text-[#171628] outline-none focus:border-[#8b5cf6]"
                            >
                              {each(contentTypes, (type, __index) => (
                                <option key={type.key} value={type.key}>
                                  {type.plural_label || type.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="relative">
                            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#6e6a85]" />
                            <input
                              value={searchQuery.content_types ?? ""}
                              onChange={($event: any) => {
                                searchQuery.content_types = $event.target.value;
                              }}
                              type="search"
                              placeholder="Filter items..."
                              className="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white pl-8 pr-3 text-[12.5px] text-[#171628] outline-none placeholder:text-[#7c7892] focus:border-[#8b5cf6]"
                            />
                          </div>
                          {loadingSection.content_type_items ? (
                            <div className="py-3 text-center text-xs text-[#6e6a85]">{" Loading items… "}</div>
                          ) : filteredCustomTypeEntries.length === 0 ? (
                            <div className="py-3 text-center text-xs text-[#6e6a85]">
                              {" No items available for this type. "}
                            </div>
                          ) : (
                            <ul className="max-h-[180px] space-y-2 overflow-y-auto pr-1">
                              {each(filteredCustomTypeEntries, (entry, __index) => (
                                <li key={entry.id}>
                                  <label className="flex cursor-pointer items-center gap-2.5 rounded-md py-0.5 text-[13px] font-medium text-[#1e1c30] hover:text-[#6d28d9]">
                                    <Checkbox
                                      size="sm"
                                      checked={isChecked("content_types", entry.id)}
                                      disabled={disabled || adding}
                                      onUpdateChecked={($event: any) => {
                                        toggleChecked("content_types", entry.id, $event);
                                      }}
                                    />
                                    <span className="truncate">{entry.label}</span>
                                  </label>
                                </li>
                              ))}
                            </ul>
                          )}
                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              className="inline-flex h-[32px] items-center gap-1.5 rounded-[8px] border border-[#c7b4f3] bg-white px-3 text-[12px] font-semibold text-[#3f1c82] transition-colors hover:border-[#8b5cf6] hover:bg-[#f7f3ff] disabled:cursor-not-allowed disabled:opacity-45"
                              disabled={disabled || adding || selectedIds.content_types.length === 0}
                              onClick={($event: any) => {
                                addFromCollection("content_types");
                              }}
                            >
                              <Plus className="size-3.5" />
                              {" Add to Menu "}
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      </>
    );
  };
});
export default AddMenuItemsPanel;
