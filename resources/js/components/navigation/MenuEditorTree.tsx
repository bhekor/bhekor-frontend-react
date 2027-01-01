import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import ContentPicker from "@/components/navigation/ContentPicker";
import { Checkbox } from "@/components/controls";
import type { ContentItem } from "@/types/content";
import type { MenuItemNode, MenuItemType } from "@/types/navigation";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  FileText,
  Folder,
  GripVertical,
  Home,
  IndentDecrease,
  IndentIncrease,
  Link2,
  Mail,
  Tag,
  Trash2,
} from "lucide-react";
import { field, type Component } from "@/model";

const MenuEditorTree = screen(function MenuEditorTreeController(ctx) {
  const props = ctx.defaults<{
    items: MenuItemNode[];
    depth?: number;
    canManage?: boolean;
    bulkMode?: boolean;
    selectedIds?: string[];
    expandedIds?: string[];
    draggedId?: string | null;
    dropHint?: { targetId: string; position: "before" | "after" | "child" } | null;
  }>()({
    depth: 0,
    canManage: false,
    bulkMode: false,
    selectedIds: () => [],
    expandedIds: () => [],
    draggedId: null,
    dropHint: null,
  });
  const emit = ctx.emit;
  const dragStartX = field(0);
  function itemIcon(item: MenuItemNode): Component {
    if (item.children && item.children.length > 0) return Folder;
    const normalized = item.label.trim().toLowerCase();
    const slug = (item.content?.slug ?? item.url ?? "").trim().toLowerCase();
    if (normalized === "home" || slug === "/" || slug === "home") return Home;
    if (normalized === "contact" || normalized === "contact us" || slug.includes("contact")) return Mail;
    if (item.type === "external" || item.type === "custom") return Link2;
    if (item.type === "taxonomy") return Tag;
    return FileText;
  }
  function itemTypeBadge(item: MenuItemNode): string {
    if (item.type === "content") {
      const type = item.content?.content_type;
      if (type === "post") return "Post";
      if (type === "page" || !type) return "Page";
      return type.charAt(0).toUpperCase() + type.slice(1).replace(/_/g, " ");
    }
    if (item.type === "taxonomy") {
      const tax = item.term?.taxonomy;
      if (tax === "tag") return "Tag";
      return "Category";
    }
    if (item.type === "external") return "External";
    return "Custom Link";
  }
  function isExpanded(id: string): boolean {
    return props.expandedIds.includes(id);
  }
  function isSelected(id: string): boolean {
    return props.selectedIds.includes(id);
  }
  function canMoveUp(index: number): boolean {
    return index > 0;
  }
  function canMoveDown(index: number): boolean {
    return index >= 0 && index < props.items.length - 1;
  }
  function onDragStart(event: DragEvent, item: MenuItemNode) {
    if (!props.canManage) {
      event.preventDefault();
      return;
    }
    dragStartX.value = event.clientX;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", item.id);
    }
    emit("drag-start", item.id, event.clientX);
  }
  function computeDropPosition(event: DragEvent): "before" | "after" | "child" {
    const el = event.currentTarget as HTMLElement | null;
    if (!el) return "after";
    const rect = el.getBoundingClientRect();
    const offsetY = event.clientY - rect.top;
    const offsetX = event.clientX - rect.left;

    // Dragging into the right ~30% of the lower/middle area nests as a child
    if (offsetX > 72 && offsetY > rect.height * 0.35) {
      return "child";
    }
    return offsetY < rect.height * 0.45 ? "before" : "after";
  }
  function onDragOver(event: DragEvent, item: MenuItemNode) {
    if (!props.canManage || !props.draggedId || props.draggedId === item.id) return;
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "move";
    }
    emit("drag-over", item.id, computeDropPosition(event));
  }
  function onDrop(event: DragEvent, item: MenuItemNode) {
    if (!props.canManage || !props.draggedId || props.draggedId === item.id) return;
    event.preventDefault();
    emit("drop", item.id, computeDropPosition(event));
  }
  function onContentSelect(item: MenuItemNode, content: ContentItem) {
    emit("update-item", item.id, {
      content_id: content.id,
      content: {
        id: content.id,
        title: content.title,
        slug: content.slug,
        status: content.status,
        content_type: content.content_type,
        available: true,
      },
    });
  }
  const bindings = { props, emit, dragStartX };
  return ($slots) => {
    const { props, emit, dragStartX } = viewValues(bindings);
    const { items, depth, canManage, bulkMode, selectedIds, expandedIds, draggedId, dropHint } = props;
    return (
      <>
        <ul className={cx(depth > 0 ? "relative mt-2 space-y-2 pl-9" : "space-y-2")}>
          {each(items, (item, index) => (
            <li key={item.id} className="relative">
              {depth > 0 ? (
                <>
                  <span
                    aria-hidden="true"
                    className={cx(
                      "pointer-events-none absolute -left-5 -top-2 w-px bg-[#d6d1e6]",
                      cx(index === items.length - 1 ? "h-[30px]" : "bottom-0"),
                    )}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -left-5 top-[21px] h-px w-5 bg-[#d6d1e6]"
                  />
                </>
              ) : null}
              {dropHint?.targetId === item.id && dropHint.position === "before" ? (
                <div className="mb-1.5 h-0.5 rounded-full bg-[#7c2ae8]" />
              ) : null}
              <div
                className={cx(
                  "overflow-hidden rounded-[9px] border bg-white transition-all",
                  cx([
                    draggedId === item.id
                      ? "opacity-45 border-[#8b5cf6]"
                      : "border-[#e2dfed] hover:border-[#cfc8e8]",
                    dropHint?.targetId === item.id && dropHint.position === "child"
                      ? "ring-2 ring-[#8b5cf6]/60 border-[#7c2ae8]"
                      : "",
                  ]),
                )}
              >
                <div
                  draggable={canManage}
                  className="flex min-h-[44px] items-center gap-2.5 px-3 py-2 select-none"
                  onDragStart={($event: any) => {
                    onDragStart($event, item);
                  }}
                  onDragOver={($event: any) => {
                    onDragOver($event, item);
                  }}
                  onDrop={($event: any) => {
                    onDrop($event, item);
                  }}
                  onDragEnd={($event: any) => {
                    emit("drag-end");
                  }}
                >
                  <span
                    className={cx(
                      "flex shrink-0 items-center text-[#524e68]",
                      cx(canManage ? "cursor-grab active:cursor-grabbing" : "opacity-40"),
                    )}
                    title="Drag to reorder"
                  >
                    <GripVertical className="size-4" />
                  </span>
                  {bulkMode ? (
                    <Checkbox
                      size="sm"
                      checked={isSelected(item.id)}
                      onUpdateChecked={($event: any) => {
                        emit("toggle-select", item.id, $event === true);
                      }}
                    />
                  ) : null}
                  <Dynamic as={itemIcon(item)} className="size-[17px] shrink-0 text-[#28253c] stroke-[1.8]" />
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold text-[#171628]">
                      {item.label}{" "}
                      {!item.is_enabled ? (
                        <span className="ml-1.5 text-[11px] font-medium text-[#7b7790]">(Disabled)</span>
                      ) : null}
                    </span>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#efe7ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#6d28d9]">
                    {itemTypeBadge(item)}
                  </span>
                  <button
                    type="button"
                    className="rounded-md p-1 text-[#4a4761] transition-colors hover:bg-[#f4effd] hover:text-[#6d28d9]"
                    aria-expanded={isExpanded(item.id)}
                    aria-label={`Configure ${item.label}`}
                    onClick={($event: any) => {
                      emit("toggle-expand", item.id);
                    }}
                  >
                    <ChevronDown
                      className={cx(
                        "size-4 transition-transform duration-150",
                        cx(isExpanded(item.id) ? "rotate-180" : ""),
                      )}
                    />
                  </button>
                </div>
                {isExpanded(item.id) ? (
                  <div className="space-y-3 border-t border-[#efedf6] bg-[#fcfbfe] px-3.5 py-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label className="block text-[11.5px] font-semibold text-[#2d2b42]">
                          Navigation Label
                        </label>
                        <input
                          value={item.label}
                          type="text"
                          disabled={!canManage}
                          className="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-2.5 text-[12.5px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                          onInput={($event: any) => {
                            emit("update-item", item.id, { label: ($event.target as HTMLInputElement).value });
                          }}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11.5px] font-semibold text-[#2d2b42]">Item Type</label>
                        <select
                          value={item.type}
                          disabled={!canManage}
                          className="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-2.5 text-[12.5px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                          onChange={($event: any) => {
                            emit("update-item", item.id, {
                              type: ($event.target as HTMLSelectElement).value as MenuItemType,
                            });
                          }}
                        >
                          <option value="content">Page / Post Content</option>
                          <option value="taxonomy">Category / Tag Term</option>
                          <option value="custom">Custom Link / Path</option>
                          <option value="external">External URL</option>
                        </select>
                      </div>
                    </div>
                    {item.type === "content" ? (
                      <div className="space-y-1.5">
                        <label className="block text-[11.5px] font-semibold text-[#2d2b42]">
                          {" Linked Content "}
                          {item.content?.available ? (
                            <span className="ml-1 font-normal text-[#6d28d9]">
                              {" ("}
                              {item.content.title}
                              {" · "}
                              {item.content.slug}
                              {") "}
                            </span>
                          ) : null}
                        </label>
                        <ContentPicker
                          modelValue={item.content_id}
                          disabled={!canManage}
                          onSelect={($event: any) => {
                            onContentSelect(item, $event);
                          }}
                        />
                      </div>
                    ) : item.type === "taxonomy" ? (
                      <div className="space-y-1">
                        <label className="block text-[11.5px] font-semibold text-[#2d2b42]">
                          {" Term UUID "}
                          {item.term?.available ? (
                            <span className="ml-1 font-normal text-[#6d28d9]">
                              {" ("}
                              {item.term.name}
                              {") "}
                            </span>
                          ) : null}
                        </label>
                        <input
                          value={item.term_id ?? ""}
                          type="text"
                          disabled={!canManage}
                          placeholder="Term public UUID"
                          className="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-2.5 text-[12.5px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                          onInput={($event: any) => {
                            emit("update-item", item.id, {
                              term_id: ($event.target as HTMLInputElement).value || null,
                            });
                          }}
                        />
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <label className="block text-[11.5px] font-semibold text-[#2d2b42]">
                          {item.type === "external" ? "External URL" : "URL / Path"}
                        </label>
                        <input
                          value={item.url ?? ""}
                          type="text"
                          disabled={!canManage}
                          placeholder={item.type === "external" ? "https://example.com" : "/about"}
                          className="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-2.5 text-[12.5px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                          onInput={($event: any) => {
                            emit("update-item", item.id, { url: ($event.target as HTMLInputElement).value });
                          }}
                        />
                      </div>
                    )}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label className="block text-[11.5px] font-semibold text-[#2d2b42]">
                          CSS Classes (optional)
                        </label>
                        <input
                          value={item.css_class ?? ""}
                          type="text"
                          disabled={!canManage}
                          placeholder="e.g. nav-cta highlight"
                          className="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-2.5 text-[12.5px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                          onInput={($event: any) => {
                            emit("update-item", item.id, {
                              css_class: ($event.target as HTMLInputElement).value || null,
                            });
                          }}
                        />
                      </div>
                      <div className="flex flex-col justify-end gap-2 pb-1">
                        <label className="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-[#2c2a40]">
                          <Checkbox
                            size="sm"
                            checked={item.target === "_blank"}
                            disabled={!canManage}
                            onUpdateChecked={($event: any) => {
                              emit("update-item", item.id, { target: $event === true ? "_blank" : "_self" });
                            }}
                          />
                          {" Open link in a new tab "}
                        </label>
                        <label className="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-[#2c2a40]">
                          <Checkbox
                            size="sm"
                            checked={item.is_enabled}
                            disabled={!canManage}
                            onUpdateChecked={($event: any) => {
                              emit("update-item", item.id, { is_enabled: $event === true });
                            }}
                          />
                          {" Visible on site "}
                        </label>
                      </div>
                    </div>
                    {canManage ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eeecf5] pt-2.5">
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            className="inline-flex h-7 items-center gap-1 rounded-[7px] border border-[#e0dce9] bg-white px-2 text-[11.5px] font-medium text-[#2c2a40] hover:bg-[#f6f2ff] disabled:opacity-40"
                            disabled={!canMoveUp(index)}
                            onClick={($event: any) => {
                              emit("move", item.id, "up");
                            }}
                          >
                            <ArrowUp className="size-3" />
                            {" Up "}
                          </button>
                          <button
                            type="button"
                            className="inline-flex h-7 items-center gap-1 rounded-[7px] border border-[#e0dce9] bg-white px-2 text-[11.5px] font-medium text-[#2c2a40] hover:bg-[#f6f2ff] disabled:opacity-40"
                            disabled={!canMoveDown(index)}
                            onClick={($event: any) => {
                              emit("move", item.id, "down");
                            }}
                          >
                            <ArrowDown className="size-3" />
                            {" Down "}
                          </button>
                          <button
                            type="button"
                            className="inline-flex h-7 items-center gap-1 rounded-[7px] border border-[#e0dce9] bg-white px-2 text-[11.5px] font-medium text-[#2c2a40] hover:bg-[#f6f2ff] disabled:opacity-40"
                            disabled={depth === 0}
                            onClick={($event: any) => {
                              emit("outdent", item.id);
                            }}
                          >
                            <IndentDecrease className="size-3" />
                            {" Outdent "}
                          </button>
                          <button
                            type="button"
                            className="inline-flex h-7 items-center gap-1 rounded-[7px] border border-[#e0dce9] bg-white px-2 text-[11.5px] font-medium text-[#2c2a40] hover:bg-[#f6f2ff] disabled:opacity-40"
                            disabled={!canMoveUp(index)}
                            onClick={($event: any) => {
                              emit("indent", item.id);
                            }}
                          >
                            <IndentIncrease className="size-3" />
                            {" Nest "}
                          </button>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#dc2626] hover:underline"
                            onClick={($event: any) => {
                              emit("remove-item", item);
                            }}
                          >
                            <Trash2 className="size-3.5" />
                            {" Remove "}
                          </button>
                          <button
                            type="button"
                            className="text-[12px] font-semibold text-[#6d28d9] hover:underline"
                            onClick={($event: any) => {
                              emit("toggle-expand", item.id);
                            }}
                          >
                            {" Done "}
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
              {dropHint?.targetId === item.id && dropHint.position === "after" ? (
                <div className="mt-1.5 h-0.5 rounded-full bg-[#7c2ae8]" />
              ) : null}
              {dropHint?.targetId === item.id && dropHint.position === "child" ? (
                <div className="ml-9 mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#7c2ae8]">
                  <span className="h-0.5 flex-1 rounded-full bg-[#7c2ae8]" />
                  <span>Nest as sub-item</span>
                </div>
              ) : null}
              {item.children && item.children.length > 0 ? (
                <MenuEditorTree
                  items={item.children}
                  depth={depth + 1}
                  canManage={canManage}
                  bulkMode={bulkMode}
                  selectedIds={selectedIds}
                  expandedIds={expandedIds}
                  draggedId={draggedId}
                  dropHint={dropHint}
                  onToggleExpand={($event: any) => {
                    emit("toggle-expand", $event);
                  }}
                  onToggleSelect={(id: string, checked: boolean) => emit("toggle-select", id, checked)}
                  onUpdateItem={(id: string, patch: any) => emit("update-item", id, patch)}
                  onRemoveItem={($event: any) => {
                    emit("remove-item", $event);
                  }}
                  onMove={(id: string, dir: any) => emit("move", id, dir)}
                  onIndent={($event: any) => {
                    emit("indent", $event);
                  }}
                  onOutdent={($event: any) => {
                    emit("outdent", $event);
                  }}
                  onDragStart={(id: string, x: any) => emit("drag-start", id, x)}
                  onDragOver={(id: string, pos: any) => emit("drag-over", id, pos)}
                  onDragEnd={($event: any) => {
                    emit("drag-end");
                  }}
                  onDrop={(id: string, pos: any) => emit("drop", id, pos)}
                />
              ) : null}
            </li>
          ))}
        </ul>
      </>
    );
  };
});
export default MenuEditorTree;
