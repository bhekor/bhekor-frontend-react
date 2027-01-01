import { screen, viewValues, scopeRef, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import InputError from "@/components/InputError";
import AddMenuItemsPanel from "@/components/navigation/AddMenuItemsPanel";
import MenuEditorTree from "@/components/navigation/MenuEditorTree";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import { ConfirmDialog } from "@/components/controls";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import {
  assignMenuLocation,
  createMenu,
  createMenuItem,
  deleteMenu,
  deleteMenuItem,
  getMenu,
  listMenuLocations,
  listMenus,
  reorderMenuItems,
  unassignMenuLocation,
  updateMenu,
  updateMenuItem,
} from "@/lib/navigation-api";
import { slugify } from "@/lib/slug";
import type {
  CreateMenuItemPayload,
  MenuItemNode,
  MenuLocationAssignment,
  NavigationMenu,
  ReorderMenuItemRow,
} from "@/types/navigation";
import { Head } from "@inertiajs/react";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Info,
  Plus,
  Save,
  Settings,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { derived, mount, field, observe } from "@/model";

const NavigationWorkspace = screen(function NavigationWorkspaceController(ctx) {
  type WorkspaceTab = "menus" | "locations" | "settings";
  interface MenuOptionsState {
    autoAddPages: boolean;
    openInNewTab: boolean;
    relNofollow: boolean;
  }
  const props = ctx.inputs<{
    initialMenuId?: string;
  }>();
  const {
    canViewNavigation,
    canCreateNavigation,
    canUpdateNavigation,
    canDeleteNavigation,
    canManageNavigationItems,
  } = useCmsPermissions();
  const activeTab = field<WorkspaceTab>("menus");
  const menus = field<NavigationMenu[]>([]);
  const locations = field<MenuLocationAssignment[]>([]);
  const selectedMenuId = field<string>(props.initialMenuId ?? "");
  const currentMenu = field<NavigationMenu | null>(null);
  const loading = field(true);
  const loadingMenu = field(false);
  const saving = field(false);
  const addingItems = field(false);
  const assigningLocation = field(false);
  const deleting = field(false);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const flash = field<string | null>(null);
  const draftName = field("");
  const draftTree = field<MenuItemNode[]>([]);
  const draftLocations = field<string[]>([]);
  const menuOptions = field<MenuOptionsState>({
    autoAddPages: false,
    openInNewTab: false,
    relNofollow: false,
  });
  const savedMenuOptions = field<MenuOptionsState>({
    autoAddPages: false,
    openInNewTab: false,
    relNofollow: false,
  });
  const expandedItemIds = field<string[]>([]);
  const bulkMode = field(false);
  const selectedItemIds = field<string[]>([]);
  const draggedId = field<string | null>(null);
  const dropHint = field<{ targetId: string; position: "before" | "after" | "child" } | null>(null);
  const createDialogOpen = field(false);
  const manageDialogOpen = field(false);
  const creatingMenu = field(false);
  const createFieldErrors = field<Record<string, string>>({});
  const createKeyManual = field(false);
  const createForm = field({
    name: "",
    key: "",
    description: "",
    location: "",
    is_enabled: true,
  });
  const settingsForm = field({
    name: "",
    description: "",
    is_enabled: true,
  });
  const savingSettings = field(false);
  const importInput = field<HTMLInputElement | null>(null);
  const confirmDialog = field<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  }>({
    open: false,
    title: "",
    description: "",
    confirmLabel: "Confirm",
    onConfirm: async () => {},
  });
  const canonicalLocations = [
    { key: "primary", label: "Primary Menu (Header)" },
    { key: "secondary", label: "Secondary Menu" },
    { key: "footer", label: "Footer Menu" },
    { key: "mobile", label: "Mobile Menu" },
  ] as const;
  function cloneTree(nodes: MenuItemNode[]): MenuItemNode[] {
    return nodes.map((node) => ({
      ...node,
      children: node.children ? cloneTree(node.children) : [],
    }));
  }
  function flattenTree(nodes: MenuItemNode[]): MenuItemNode[] {
    const out: MenuItemNode[] = [];
    for (const node of nodes) {
      out.push(node);
      if (node.children?.length) {
        out.push(...flattenTree(node.children));
      }
    }
    return out;
  }
  function toReorderPayload(nodes: MenuItemNode[], parentId: string | null = null): ReorderMenuItemRow[] {
    const rows: ReorderMenuItemRow[] = [];
    nodes.forEach((node, index) => {
      rows.push({ id: node.id, parent_id: parentId, sort_order: index });
      if (node.children?.length) {
        rows.push(...toReorderPayload(node.children, node.id));
      }
    });
    return rows;
  }
  function optionsStorageKey(menuId: string): string {
    return `branble-menu-options:${menuId}`;
  }
  function loadMenuOptions(menuId: string): MenuOptionsState {
    try {
      const raw = localStorage.getItem(optionsStorageKey(menuId));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<MenuOptionsState>;
        return {
          autoAddPages: Boolean(parsed.autoAddPages),
          openInNewTab: Boolean(parsed.openInNewTab),
          relNofollow: Boolean(parsed.relNofollow),
        };
      }
    } catch {
      // Ignore invalid local storage state
    }
    return { autoAddPages: false, openInNewTab: false, relNofollow: false };
  }
  function persistMenuOptions(menuId: string, state: MenuOptionsState) {
    try {
      localStorage.setItem(optionsStorageKey(menuId), JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
  }
  function showFlash(message: string) {
    flash.value = message;
    window.setTimeout(() => {
      if (flash.value === message) {
        flash.value = null;
      }
    }, 4000);
  }
  const savedLocationsForCurrent = derived<string[]>(() => {
    if (!currentMenu.value) return [];
    const assigned = locations.value.filter((loc) => loc.menu?.id === currentMenu.value?.id).map((loc) => loc.key);
    if (assigned.length > 0) return assigned;
    return currentMenu.value.locations ?? [];
  });
  const hasUnsavedChanges = derived(() => {
    if (!currentMenu.value) return false;
    if (draftName.value !== currentMenu.value.name) return true;

    const origLocs = [...savedLocationsForCurrent.value].sort().join(",");
    const nextLocs = [...draftLocations.value].sort().join(",");
    if (origLocs !== nextLocs) return true;

    if (
      menuOptions.value.autoAddPages !== savedMenuOptions.value.autoAddPages ||
      menuOptions.value.openInNewTab !== savedMenuOptions.value.openInNewTab ||
      menuOptions.value.relNofollow !== savedMenuOptions.value.relNofollow
    ) {
      return true;
    }

    const origOrder = JSON.stringify(toReorderPayload(currentMenu.value.items ?? []));
    const nextOrder = JSON.stringify(toReorderPayload(draftTree.value));
    if (origOrder !== nextOrder) return true;

    const origItems = new Map(flattenTree(currentMenu.value.items ?? []).map((item) => [item.id, item]));
    for (const item of flattenTree(draftTree.value)) {
      const orig = origItems.get(item.id);
      if (!orig) return true;
      if (
        item.label !== orig.label ||
        item.type !== orig.type ||
        (item.content_id ?? null) !== (orig.content_id ?? null) ||
        (item.term_id ?? null) !== (orig.term_id ?? null) ||
        (item.url ?? null) !== (orig.url ?? null) ||
        (item.target ?? "_self") !== (orig.target ?? "_self") ||
        (item.css_class ?? null) !== (orig.css_class ?? null) ||
        item.is_enabled !== orig.is_enabled
      ) {
        return true;
      }
    }

    return false;
  });
  function syncDraftFromMenu(menu: NavigationMenu | null) {
    if (!menu) {
      draftName.value = "";
      draftTree.value = [];
      draftLocations.value = [];
      menuOptions.value = { autoAddPages: false, openInNewTab: false, relNofollow: false };
      savedMenuOptions.value = { ...menuOptions.value };
      settingsForm.value = { name: "", description: "", is_enabled: true };
      return;
    }

    draftName.value = menu.name;
    draftTree.value = cloneTree(menu.items ?? []);
    draftLocations.value = [...savedLocationsForCurrent.value];
    const loadedOptions = loadMenuOptions(menu.id);
    menuOptions.value = { ...loadedOptions };
    savedMenuOptions.value = { ...loadedOptions };
    settingsForm.value = {
      name: menu.name,
      description: menu.description ?? "",
      is_enabled: menu.is_enabled,
    };
    expandedItemIds.value = [];
    selectedItemIds.value = [];
  }
  async function loadInitial() {
    if (!canViewNavigation.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }

    loading.value = true;
    error.value = null;
    forbidden.value = false;

    try {
      const [menusResult, locationRows] = await Promise.all([
        listMenus({ sort: "name", per_page: 100 }),
        listMenuLocations(),
      ]);
      menus.value = menusResult.items;
      locations.value = locationRows;

      const targetId =
        (props.initialMenuId && menus.value.some((m) => m.id === props.initialMenuId)
          ? props.initialMenuId
          : "") ||
        (selectedMenuId.value && menus.value.some((m) => m.id === selectedMenuId.value)
          ? selectedMenuId.value
          : "") ||
        menus.value[0]?.id ||
        "";

      selectedMenuId.value = targetId;
      if (targetId) {
        await loadActiveMenu(targetId);
      } else {
        currentMenu.value = null;
        syncDraftFromMenu(null);
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load navigation menus.";
      }
    } finally {
      loading.value = false;
    }
  }
  async function loadActiveMenu(menuId: string) {
    if (!menuId) {
      currentMenu.value = null;
      syncDraftFromMenu(null);
      return;
    }

    loadingMenu.value = true;
    error.value = null;
    try {
      currentMenu.value = await getMenu(menuId);
      syncDraftFromMenu(currentMenu.value);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to load selected menu.";
    } finally {
      loadingMenu.value = false;
    }
  }
  async function refreshMetadataAndActiveMenu(preferredMenuId?: string) {
    const [menusResult, locationRows] = await Promise.all([
      listMenus({ sort: "name", per_page: 100 }),
      listMenuLocations(),
    ]);
    menus.value = menusResult.items;
    locations.value = locationRows;

    const targetId = preferredMenuId ?? selectedMenuId.value ?? menus.value[0]?.id ?? "";
    selectedMenuId.value = menus.value.some((m) => m.id === targetId) ? targetId : (menus.value[0]?.id ?? "");
    if (selectedMenuId.value) {
      await loadActiveMenu(selectedMenuId.value);
    } else {
      currentMenu.value = null;
      syncDraftFromMenu(null);
    }
  }
  function onSelectMenuChange(menuId: string) {
    selectedMenuId.value = menuId;
    void loadActiveMenu(menuId);
  }
  function toggleLocationCheckbox(locationKey: string, checked: boolean | "indeterminate") {
    if (checked === true) {
      if (!draftLocations.value.includes(locationKey)) {
        draftLocations.value = [...draftLocations.value, locationKey];
      }
    } else {
      draftLocations.value = draftLocations.value.filter((loc) => loc !== locationKey);
    }
  }
  function isLocationChecked(locationKey: string): boolean {
    return draftLocations.value.includes(locationKey);
  }
  function locationMenuHint(locationKey: string): string | null {
    const row = locations.value.find((loc) => loc.key === locationKey);
    if (!row?.menu || row.menu.id === currentMenu.value?.id) return null;
    return `Currently: ${row.menu.name}`;
  }
  function toggleExpandItem(itemId: string) {
    expandedItemIds.value = expandedItemIds.value.includes(itemId)
      ? expandedItemIds.value.filter((id) => id !== itemId)
      : [...expandedItemIds.value, itemId];
  }
  function toggleSelectItem(itemId: string, checked: boolean) {
    selectedItemIds.value = checked
      ? selectedItemIds.value.includes(itemId)
        ? selectedItemIds.value
        : [...selectedItemIds.value, itemId]
      : selectedItemIds.value.filter((id) => id !== itemId);
  }
  observe(bulkMode, (enabled) => {
    if (!enabled) {
      selectedItemIds.value = [];
    }
  });
  function updateDraftItem(itemId: string, patch: Partial<MenuItemNode>) {
    function patchList(nodes: MenuItemNode[]): MenuItemNode[] {
      return nodes.map((node) => {
        if (node.id === itemId) {
          return { ...node, ...patch };
        }
        if (node.children?.length) {
          return { ...node, children: patchList(node.children) };
        }
        return node;
      });
    }
    draftTree.value = patchList(draftTree.value);
  }
  function findParentList(nodes: MenuItemNode[], childId: string): MenuItemNode[] | null {
    if (nodes.some((node) => node.id === childId)) {
      return nodes;
    }
    for (const node of nodes) {
      if (node.children?.length) {
        const found = findParentList(node.children, childId);
        if (found) return found;
      }
    }
    return null;
  }
  function moveItem(itemId: string, direction: "up" | "down") {
    const next = cloneTree(draftTree.value);
    const siblings = findParentList(next, itemId);
    if (!siblings) return;
    const index = siblings.findIndex((node) => node.id === itemId);
    const target = direction === "up" ? index - 1 : index + 1;
    if (index < 0 || target < 0 || target >= siblings.length) return;
    const [row] = siblings.splice(index, 1);
    siblings.splice(target, 0, row);
    draftTree.value = next;
  }
  function indentItem(itemId: string) {
    const next = cloneTree(draftTree.value);
    const siblings = findParentList(next, itemId);
    if (!siblings) return;
    const index = siblings.findIndex((node) => node.id === itemId);
    if (index <= 0) return;
    const previous = siblings[index - 1];
    const [row] = siblings.splice(index, 1);
    previous.children = previous.children ?? [];
    previous.children.push(row);
    draftTree.value = next;
  }
  function outdentItem(itemId: string) {
    const next = cloneTree(draftTree.value);

    function outdentIn(
      nodes: MenuItemNode[],
      parentList: MenuItemNode[] | null = null,
      parentIndex = -1,
    ): boolean {
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (node.id === itemId) {
          if (!parentList || parentIndex < 0) return false;
          const [row] = nodes.splice(i, 1);
          parentList.splice(parentIndex + 1, 0, row);
          return true;
        }
        if (node.children?.length && outdentIn(node.children, nodes, i)) {
          return true;
        }
      }
      return false;
    }

    if (outdentIn(next)) {
      draftTree.value = next;
    }
  }
  function containsNode(node: MenuItemNode, targetId: string): boolean {
    if (node.id === targetId) return true;
    return (node.children ?? []).some((child) => containsNode(child, targetId));
  }
  function removeNode(
    nodes: MenuItemNode[],
    targetId: string,
  ): { removed: MenuItemNode | null; tree: MenuItemNode[] } {
    let removed: MenuItemNode | null = null;
    const tree: MenuItemNode[] = [];
    for (const node of nodes) {
      if (node.id === targetId) {
        removed = node;
        continue;
      }
      if (node.children?.length) {
        const sub = removeNode(node.children, targetId);
        if (sub.removed) removed = sub.removed;
        tree.push({ ...node, children: sub.tree });
      } else {
        tree.push(node);
      }
    }
    return { removed, tree };
  }
  function insertNode(
    nodes: MenuItemNode[],
    targetId: string,
    position: "before" | "after" | "child",
    nodeToInsert: MenuItemNode,
  ): MenuItemNode[] {
    const out: MenuItemNode[] = [];
    for (const node of nodes) {
      if (node.id === targetId) {
        if (position === "before") {
          out.push(nodeToInsert, node);
        } else if (position === "after") {
          out.push(node, nodeToInsert);
        } else {
          out.push({
            ...node,
            children: [...(node.children ?? []), nodeToInsert],
          });
        }
        continue;
      }
      if (node.children?.length) {
        out.push({
          ...node,
          children: insertNode(node.children, targetId, position, nodeToInsert),
        });
      } else {
        out.push(node);
      }
    }
    return out;
  }
  function findNode(nodes: MenuItemNode[], id: string): MenuItemNode | null {
    for (const node of nodes) {
      if (node.id === id) return node;
      if (node.children?.length) {
        const found = findNode(node.children, id);
        if (found) return found;
      }
    }
    return null;
  }
  function onDragStart(itemId: string) {
    draggedId.value = itemId;
  }
  function onDragOver(targetId: string, position: "before" | "after" | "child") {
    if (!draggedId.value || draggedId.value === targetId) return;
    const sourceNode = findNode(draftTree.value, draggedId.value);
    if (sourceNode && containsNode(sourceNode, targetId)) {
      dropHint.value = null;
      return;
    }
    dropHint.value = { targetId, position };
  }
  function onDragEnd() {
    draggedId.value = null;
    dropHint.value = null;
  }
  function onDrop(targetId: string, position: "before" | "after" | "child") {
    if (!draggedId.value || draggedId.value === targetId) {
      onDragEnd();
      return;
    }
    const sourceNode = findNode(draftTree.value, draggedId.value);
    if (!sourceNode || containsNode(sourceNode, targetId)) {
      onDragEnd();
      return;
    }

    const extracted = removeNode(cloneTree(draftTree.value), draggedId.value);
    if (extracted.removed) {
      draftTree.value = insertNode(extracted.tree, targetId, position, extracted.removed);
    }
    onDragEnd();
  }
  async function onAddItems(payloads: CreateMenuItemPayload[]) {
    if (!currentMenu.value || !canManageNavigationItems.value || payloads.length === 0) return;

    addingItems.value = true;
    error.value = null;

    try {
      // Persist existing reorder changes first if any, so appending stays consistent
      if (hasUnsavedChanges.value && currentMenu.value.items?.length) {
        const origOrder = JSON.stringify(toReorderPayload(currentMenu.value.items));
        const nextOrder = JSON.stringify(toReorderPayload(draftTree.value));
        if (origOrder !== nextOrder) {
          await reorderMenuItems(currentMenu.value.id, toReorderPayload(draftTree.value));
        }
      }

      const created: MenuItemNode[] = [];
      for (const payload of payloads) {
        const node = await createMenuItem(currentMenu.value.id, payload);
        created.push({ ...node, children: node.children ?? [] });
      }

      currentMenu.value = await getMenu(currentMenu.value.id);
      draftTree.value = cloneTree(currentMenu.value.items ?? []);
      showFlash(
        created.length === 1 ? `Added “${created[0].label}” to menu.` : `Added ${created.length} items to menu.`,
      );
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to add menu items.";
    } finally {
      addingItems.value = false;
    }
  }
  function requestRemoveItem(item: MenuItemNode) {
    if (!currentMenu.value || !canManageNavigationItems.value) return;
    confirmDialog.value = {
      open: true,
      title: "Remove menu item?",
      description: `Remove “${item.label}” from this menu? Any nested sub-items will be moved up one level.`,
      confirmLabel: "Remove item",
      onConfirm: async () => {
        if (!currentMenu.value) return;
        await deleteMenuItem(currentMenu.value.id, item.id);
        await refreshMetadataAndActiveMenu(currentMenu.value.id);
        showFlash(`Removed “${item.label}”.`);
      },
    };
  }
  function requestBulkDelete() {
    if (!currentMenu.value || !canManageNavigationItems.value || selectedItemIds.value.length === 0) return;
    const count = selectedItemIds.value.length;
    confirmDialog.value = {
      open: true,
      title: `Delete ${count} selected ${count === 1 ? "item" : "items"}?`,
      description: `Remove ${count} selected menu ${count === 1 ? "item" : "items"} from “${currentMenu.value.name}”?`,
      confirmLabel: "Delete Selected",
      onConfirm: async () => {
        if (!currentMenu.value) return;
        // Delete deepest items first so child re-parenting never collides
        const flat = flattenTree(draftTree.value).reverse();
        const toDelete = flat.filter((item) => selectedItemIds.value.includes(item.id));
        for (const item of toDelete) {
          await deleteMenuItem(currentMenu.value.id, item.id);
        }
        selectedItemIds.value = [];
        bulkMode.value = false;
        await refreshMetadataAndActiveMenu(currentMenu.value.id);
        showFlash(`Removed ${count} menu ${count === 1 ? "item" : "items"}.`);
      },
    };
  }
  async function runConfirmAction() {
    deleting.value = true;
    error.value = null;
    try {
      await confirmDialog.value.onConfirm();
      confirmDialog.value.open = false;
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Action failed.";
    } finally {
      deleting.value = false;
    }
  }
  function onDiscardChanges() {
    if (!currentMenu.value) return;
    syncDraftFromMenu(currentMenu.value);
    error.value = null;
    showFlash("Unsaved changes discarded.");
  }
  async function onSaveMenu() {
    if (!currentMenu.value) return;
    const trimmedName = draftName.value.trim();
    if (!trimmedName) {
      error.value = "Menu Name is required.";
      return;
    }

    saving.value = true;
    error.value = null;

    try {
      // 1. Update menu name if changed
      if (canUpdateNavigation.value && trimmedName !== currentMenu.value.name) {
        await updateMenu(currentMenu.value.id, { name: trimmedName });
      }

      // 2. Update any edited menu items
      if (canManageNavigationItems.value) {
        const origById = new Map(flattenTree(currentMenu.value.items ?? []).map((item) => [item.id, item]));
        const draftItemsFlat = flattenTree(draftTree.value);

        for (const item of draftItemsFlat) {
          const orig = origById.get(item.id);
          if (!orig) continue;
          const changed =
            item.label !== orig.label ||
            item.type !== orig.type ||
            (item.content_id ?? null) !== (orig.content_id ?? null) ||
            (item.term_id ?? null) !== (orig.term_id ?? null) ||
            (item.url ?? null) !== (orig.url ?? null) ||
            (item.target ?? "_self") !== (orig.target ?? "_self") ||
            (item.css_class ?? null) !== (orig.css_class ?? null) ||
            item.is_enabled !== orig.is_enabled;

          if (changed) {
            const payload: Record<string, unknown> = {
              label: item.label.trim() || orig.label,
              type: item.type,
              target: item.target ?? "_self",
              css_class: item.css_class || null,
              is_enabled: item.is_enabled,
            };
            if (item.type === "content") {
              payload.content_id = item.content_id;
            } else if (item.type === "taxonomy") {
              payload.term_id = item.term_id;
            } else {
              payload.url = item.url ?? "/";
            }
            await updateMenuItem(currentMenu.value.id, item.id, payload);
          }
        }

        // 3. Persist tree order & hierarchy if changed
        const origOrder = JSON.stringify(toReorderPayload(currentMenu.value.items ?? []));
        const nextOrder = JSON.stringify(toReorderPayload(draftTree.value));
        if (origOrder !== nextOrder && draftItemsFlat.length > 0) {
          await reorderMenuItems(currentMenu.value.id, toReorderPayload(draftTree.value));
        }
      }

      // 4. Persist location assignments if changed
      if (canUpdateNavigation.value) {
        const previouslyAssigned = savedLocationsForCurrent.value;
        for (const loc of canonicalLocations) {
          const isNowChecked = draftLocations.value.includes(loc.key);
          const wasChecked = previouslyAssigned.includes(loc.key);
          if (isNowChecked && !wasChecked) {
            await assignMenuLocation(loc.key, currentMenu.value.id);
          } else if (!isNowChecked && wasChecked) {
            await unassignMenuLocation(loc.key);
          }
        }
      }

      // 5. Persist UI menu options
      persistMenuOptions(currentMenu.value.id, menuOptions.value);
      savedMenuOptions.value = { ...menuOptions.value };

      await refreshMetadataAndActiveMenu(currentMenu.value.id);
      showFlash("Menu saved successfully.");
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to save menu changes.";
    } finally {
      saving.value = false;
    }
  }
  function openCreateMenuDialog() {
    createForm.value = { name: "", key: "", description: "", location: "", is_enabled: true };
    createKeyManual.value = false;
    createFieldErrors.value = {};
    createDialogOpen.value = true;
  }
  function onCreateNameInput(value: string) {
    createForm.value.name = value;
    if (!createKeyManual.value) {
      createForm.value.key = slugify(value).replace(/-/g, "_").slice(0, 64);
    }
  }
  async function onCreateMenuSubmit() {
    if (!canCreateNavigation.value) return;
    creatingMenu.value = true;
    createFieldErrors.value = {};
    error.value = null;

    try {
      const created = await createMenu({
        name: createForm.value.name.trim(),
        key: createForm.value.key.trim(),
        description: createForm.value.description.trim() || null,
        location: createForm.value.location || null,
        is_enabled: createForm.value.is_enabled,
      });
      if (createForm.value.location) {
        await assignMenuLocation(createForm.value.location, created.id);
      }
      createDialogOpen.value = false;
      activeTab.value = "menus";
      await refreshMetadataAndActiveMenu(created.id);
      showFlash(`Created menu “${created.name}”.`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        createFieldErrors.value = apiFieldErrorsToMap(err);
        error.value = err.message;
      } else {
        error.value = "Unable to create menu.";
      }
    } finally {
      creatingMenu.value = false;
    }
  }
  async function onAssignLocationFromTab(locationKey: string, menuId: string) {
    if (!canUpdateNavigation.value) return;
    assigningLocation.value = true;
    error.value = null;
    try {
      if (!menuId) {
        await unassignMenuLocation(locationKey);
        showFlash(`Unassigned ${locationKey} location.`);
      } else {
        await assignMenuLocation(locationKey, menuId);
        showFlash(`Assigned menu to ${locationKey}.`);
      }
      await refreshMetadataAndActiveMenu(selectedMenuId.value);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to update location assignment.";
    } finally {
      assigningLocation.value = false;
    }
  }
  async function onSaveSettingsTab() {
    if (!currentMenu.value || !canUpdateNavigation.value) return;
    savingSettings.value = true;
    error.value = null;
    try {
      await updateMenu(currentMenu.value.id, {
        name: settingsForm.value.name.trim(),
        description: settingsForm.value.description.trim() || null,
        is_enabled: settingsForm.value.is_enabled,
      });
      await refreshMetadataAndActiveMenu(currentMenu.value.id);
      showFlash("Menu settings updated.");
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to update menu settings.";
    } finally {
      savingSettings.value = false;
    }
  }
  function requestDeleteMenu(menu: NavigationMenu) {
    if (!canDeleteNavigation.value) return;
    confirmDialog.value = {
      open: true,
      title: `Delete “${menu.name}”?`,
      description: `This will permanently delete the “${menu.name}” menu and all of its items.`,
      confirmLabel: "Delete Menu",
      onConfirm: async () => {
        await deleteMenu(menu.id);
        manageDialogOpen.value = false;
        const nextId = menus.value.find((m) => m.id !== menu.id)?.id ?? "";
        await refreshMetadataAndActiveMenu(nextId);
        showFlash(`Deleted menu “${menu.name}”.`);
      },
    };
  }
  function onExportMenu() {
    if (!currentMenu.value) return;
    const payload = {
      schema: "branble-navigation-menu/v1",
      exported_at: new Date().toISOString(),
      menu: {
        key: currentMenu.value.key,
        name: draftName.value || currentMenu.value.name,
        description: currentMenu.value.description,
        locations: draftLocations.value,
        is_enabled: currentMenu.value.is_enabled,
        items: draftTree.value,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = `${currentMenu.value.key || "navigation-menu"}.json`;
    anchor.click();
    URL.revokeObjectURL(href);
    showFlash(`Exported “${currentMenu.value.name}”.`);
  }
  async function importItemsRecursive(menuId: string, items: MenuItemNode[], parentId: string | null = null) {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const payload: CreateMenuItemPayload = {
        label: item.label || "Untitled",
        type: item.type || "custom",
        parent_id: parentId,
        target: item.target || "_self",
        css_class: item.css_class || null,
        sort_order: i,
        is_enabled: item.is_enabled ?? true,
      };
      if (item.type === "content" && item.content_id) {
        payload.content_id = item.content_id;
      } else if (item.type === "taxonomy" && item.term_id) {
        payload.term_id = item.term_id;
      } else {
        payload.type = item.type === "external" ? "external" : "custom";
        payload.url = item.url || "/";
      }

      const created = await createMenuItem(menuId, payload);
      if (item.children?.length) {
        await importItemsRecursive(menuId, item.children, created.id);
      }
    }
  }
  async function onImportMenuFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !canCreateNavigation.value) return;

    error.value = null;
    try {
      const parsed = JSON.parse(await file.text()) as {
        menu?: {
          key?: string;
          name?: string;
          description?: string | null;
          is_enabled?: boolean;
          items?: MenuItemNode[];
        };
      };
      const menuData = parsed.menu;
      if (!menuData || !menuData.name) {
        throw new Error("The selected file is not a valid Branble menu export.");
      }

      const suffix = Math.random().toString(36).slice(2, 6);
      const baseKey = slugify(menuData.key || menuData.name).replace(/-/g, "_") || "imported_menu";
      const uniqueKey = menus.value.some((m) => m.key === baseKey) ? `${baseKey.slice(0, 56)}_${suffix}` : baseKey;
      const uniqueName = menus.value.some((m) => m.name === menuData.name)
        ? `${menuData.name} (Imported)`
        : menuData.name;

      const created = await createMenu({
        key: uniqueKey,
        name: uniqueName,
        description: menuData.description ?? null,
        is_enabled: menuData.is_enabled ?? true,
      });

      if (Array.isArray(menuData.items) && menuData.items.length > 0 && canManageNavigationItems.value) {
        await importItemsRecursive(created.id, menuData.items);
      }

      await refreshMetadataAndActiveMenu(created.id);
      activeTab.value = "menus";
      showFlash(`Imported menu “${created.name}”.`);
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Unable to import menu file.";
    } finally {
      input.value = "";
    }
  }
  mount(loadInitial);
  const bindings = {
    props,
    canViewNavigation,
    canCreateNavigation,
    canUpdateNavigation,
    canDeleteNavigation,
    canManageNavigationItems,
    activeTab,
    menus,
    locations,
    selectedMenuId,
    currentMenu,
    loading,
    loadingMenu,
    saving,
    addingItems,
    assigningLocation,
    deleting,
    forbidden,
    error,
    flash,
    draftName,
    draftTree,
    draftLocations,
    menuOptions,
    savedMenuOptions,
    expandedItemIds,
    bulkMode,
    selectedItemIds,
    draggedId,
    dropHint,
    createDialogOpen,
    manageDialogOpen,
    creatingMenu,
    createFieldErrors,
    createKeyManual,
    createForm,
    settingsForm,
    savingSettings,
    importInput,
    confirmDialog,
    canonicalLocations,
    savedLocationsForCurrent,
    hasUnsavedChanges,
  };
  return ($slots) => {
    const {
      props,
      canViewNavigation,
      canCreateNavigation,
      canUpdateNavigation,
      canDeleteNavigation,
      canManageNavigationItems,
      activeTab,
      menus,
      locations,
      selectedMenuId,
      currentMenu,
      loading,
      loadingMenu,
      saving,
      addingItems,
      assigningLocation,
      deleting,
      forbidden,
      error,
      flash,
      draftName,
      draftTree,
      draftLocations,
      menuOptions,
      savedMenuOptions,
      expandedItemIds,
      bulkMode,
      selectedItemIds,
      draggedId,
      dropHint,
      createDialogOpen,
      manageDialogOpen,
      creatingMenu,
      createFieldErrors,
      createKeyManual,
      createForm,
      settingsForm,
      savingSettings,
      importInput,
      confirmDialog,
      canonicalLocations,
      savedLocationsForCurrent,
      hasUnsavedChanges,
    } = viewValues(bindings);
    const { initialMenuId } = props;
    return (
      <>
        <Head title="Navigation Menus" />
        <AppLayout>
          <div className="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main className="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-6 md:px-7">
              <section className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#efe7ff] text-[#6d28d9]">
                    <SlidersHorizontal className="size-[22px] stroke-[2]" />
                  </span>
                  <div>
                    <h1 className="text-[22px] font-extrabold leading-tight tracking-[-0.03em] text-[#11101b]">
                      {" Navigation Menus "}
                    </h1>
                    <p className="mt-0.5 text-[13.5px] text-[#4e4a63]">
                      {" Create, manage and assign navigation menus for your website. "}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={scopeRef(bindings.importInput)}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(event: any) => onImportMenuFile(event.nativeEvent)}
                  />
                  {canCreateNavigation ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="h-[40px] rounded-[10px] border-[#dcd8e8] bg-white px-4 text-[13px] font-semibold text-[#171628] shadow-none hover:bg-[#faf8fe]"
                      onClick={($event: any) => {
                        importInput?.click();
                      }}
                    >
                      <ArrowDownToLine className="size-4" />
                      {" Import Menu "}
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    className="h-[40px] rounded-[10px] border-[#dcd8e8] bg-white px-4 text-[13px] font-semibold text-[#171628] shadow-none hover:bg-[#faf8fe]"
                    disabled={!currentMenu}
                    onClick={onExportMenu}
                  >
                    <ArrowUpFromLine className="size-4" />
                    {" Export Menu "}
                  </Button>
                  {canCreateNavigation ? (
                    <Button
                      type="button"
                      className="h-[40px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px] font-semibold text-white shadow-none hover:from-[#9748f5] hover:to-[#7125e4]"
                      onClick={openCreateMenuDialog}
                    >
                      <Plus className="size-4" />
                      {" Add New Menu "}
                    </Button>
                  ) : null}
                </div>
              </section>
              {forbidden ? (
                <div className="rounded-[12px] border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
                  {" You do not have permission to view navigation menus. "}
                </div>
              ) : (
                <>
                  {error ? (
                    <div className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-2.5 text-[13px] font-medium text-red-700">
                      {error}
                    </div>
                  ) : null}
                  {flash ? (
                    <div className="rounded-[10px] border border-violet-200 bg-violet-50 px-4 py-2.5 text-[13px] font-medium text-violet-800">
                      {flash}
                    </div>
                  ) : null}
                  <nav
                    aria-label="Navigation sections"
                    className="inline-flex items-center gap-1 rounded-[12px] border border-[#e5e2ef] bg-white p-1 shadow-[0_1px_2px_rgba(22,18,42,0.03)]"
                  >
                    {each(
                      [
                        { key: "menus", label: "Menus" },
                        { key: "locations", label: "Menu Locations" },
                        { key: "settings", label: "Settings" },
                      ] as const,
                      (tab, __index) => (
                        <button
                          key={tab.key}
                          type="button"
                          className={cx(
                            "rounded-[9px] px-5 py-2 text-[13px] font-semibold transition-all",
                            cx(
                              activeTab === tab.key
                                ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white shadow-sm"
                                : "text-[#232136] hover:bg-[#f6f3fc] hover:text-[#6d28d9]",
                            ),
                          )}
                          onClick={($event: any) => {
                            bindings.activeTab.value = tab.key;
                          }}
                        >
                          {tab.label}
                        </button>
                      ),
                    )}
                  </nav>
                  {loading ? (
                    <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)_320px]">
                      <Skeleton className="h-[480px] rounded-[14px]" />
                      <Skeleton className="h-[480px] rounded-[14px]" />
                      <Skeleton className="h-[480px] rounded-[14px]" />
                    </div>
                  ) : menus.length === 0 && activeTab === "menus" ? (
                    <div className="rounded-[14px] border border-dashed border-[#d8d3e8] bg-white p-12 text-center">
                      <div className="mx-auto flex size-12 items-center justify-center rounded-[12px] bg-[#efe7ff] text-[#6d28d9]">
                        <SlidersHorizontal className="size-6" />
                      </div>
                      <h2 className="mt-4 text-[17px] font-bold text-[#141326]">No navigation menus yet</h2>
                      <p className="mx-auto mt-1 max-w-md text-[13.5px] text-[#5c5872]">
                        {
                          " Create your first navigation menu to organize pages, posts, categories, and custom links for your site header or footer. "
                        }
                      </p>
                      <div className="mt-5 flex justify-center gap-3">
                        {canCreateNavigation ? (
                          <Button
                            type="button"
                            className="h-[40px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px] font-semibold text-white"
                            onClick={openCreateMenuDialog}
                          >
                            <Plus className="size-4" />
                            {" Add New Menu "}
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ) : activeTab === "menus" ? (
                    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[290px_minmax(0,1fr)_310px] xl:grid-cols-[310px_minmax(0,1fr)_330px]">
                      <AddMenuItemsPanel
                        disabled={!currentMenu || !canManageNavigationItems}
                        adding={addingItems}
                        defaultNewTab={menuOptions.openInNewTab}
                        onAdd={onAddItems}
                      />
                      <section className="flex flex-col rounded-[14px] border border-[#e4e1ed] bg-white p-5 shadow-[0_1px_3px_rgba(22,18,42,0.03)]">
                        <div className="flex flex-wrap items-center gap-3 pb-4">
                          <h2 className="text-[15px] font-bold tracking-[-0.015em] text-[#141326]">Edit Menu</h2>
                          <div className="flex items-center gap-2 sm:ml-4">
                            <label htmlFor="menu-selector" className="text-[13px] font-medium text-[#2d2b42]">
                              Menu:
                            </label>
                            <select
                              id="menu-selector"
                              value={selectedMenuId}
                              className="h-[34px] min-w-[175px] rounded-[8px] border border-[#dcd8e8] bg-white px-3 text-[13px] font-medium text-[#171628] outline-none focus:border-[#8b5cf6]"
                              onChange={($event: any) => {
                                onSelectMenuChange(($event.target as HTMLSelectElement).value);
                              }}
                            >
                              {each(menus, (m, __index) => (
                                <option key={m.id} value={m.id}>
                                  {m.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <button
                            type="button"
                            className="ml-auto text-[13px] font-semibold text-[#6d28d9] hover:underline"
                            onClick={($event: any) => {
                              bindings.manageDialogOpen.value = true;
                            }}
                          >
                            {" Manage Menus "}
                          </button>
                        </div>
                        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
                          <label
                            htmlFor="active-menu-name"
                            className="shrink-0 text-[13px] font-semibold text-[#232136]"
                          >
                            {" Menu Name "}
                            <span className="text-[#ef4444]">*</span>
                          </label>
                          <input
                            id="active-menu-name"
                            value={draftName ?? ""}
                            onChange={($event: any) => {
                              bindings.draftName.value = $event.target.value;
                            }}
                            type="text"
                            disabled={!canUpdateNavigation || loadingMenu}
                            placeholder="Main Menu"
                            className="h-[38px] w-full flex-1 rounded-[8px] border border-[#dcd8e8] bg-white px-3 text-[13.5px] font-medium text-[#171628] outline-none placeholder:text-[#86819c] focus:border-[#8b5cf6] focus:ring-2 focus:ring-violet-100 disabled:bg-slate-50"
                          />
                        </div>
                        <p className="mt-3 mb-3.5 text-[12px] text-[#64607b]">
                          {" Drag and drop items to reorder. Click the arrow to configure each item. "}
                        </p>
                        <div className="min-h-[260px] flex-1">
                          {loadingMenu ? (
                            <div className="space-y-2.5">
                              {each(5, (n, __index) => (
                                <Skeleton key={n} className="h-[44px] w-full rounded-[9px]" />
                              ))}
                            </div>
                          ) : draftTree.length === 0 ? (
                            <div className="flex min-h-[240px] flex-col items-center justify-center rounded-[10px] border border-dashed border-[#ded9ec] bg-[#fcfbfe] px-6 py-10 text-center">
                              <p className="text-[13.5px] font-semibold text-[#2a2740]">
                                This menu has no items yet
                              </p>
                              <p className="mt-1 max-w-sm text-[12px] text-[#6a6580]">
                                {
                                  " Select pages, posts, categories, or custom links from the panel on the left and click “Add to Menu”. "
                                }
                              </p>
                            </div>
                          ) : (
                            <MenuEditorTree
                              items={draftTree}
                              canManage={canManageNavigationItems && !saving}
                              bulkMode={bulkMode}
                              selectedIds={selectedItemIds}
                              expandedIds={expandedItemIds}
                              draggedId={draggedId}
                              dropHint={dropHint}
                              onToggleExpand={toggleExpandItem}
                              onToggleSelect={toggleSelectItem}
                              onUpdateItem={updateDraftItem}
                              onRemoveItem={requestRemoveItem}
                              onMove={moveItem}
                              onIndent={indentItem}
                              onOutdent={outdentItem}
                              onDragStart={onDragStart}
                              onDragOver={onDragOver}
                              onDragEnd={onDragEnd}
                              onDrop={onDrop}
                            />
                          )}
                        </div>
                        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-2">
                          <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-[#232136]">
                            <Checkbox
                              size="sm"
                              checked={bulkMode}
                              disabled={!canManageNavigationItems || draftTree.length === 0}
                              onUpdateChecked={($event: any) => {
                                bindings.bulkMode.value = $event === true;
                              }}
                            />
                            {" Bulk Select "}
                          </label>
                          <button
                            type="button"
                            className="inline-flex h-[36px] items-center gap-1.5 rounded-[8px] border border-[#f2c4c4] bg-white px-3.5 text-[12.5px] font-semibold text-[#dc2626] transition-colors hover:bg-[#fef2f2] disabled:cursor-not-allowed disabled:opacity-45"
                            disabled={!canManageNavigationItems || selectedItemIds.length === 0}
                            onClick={requestBulkDelete}
                          >
                            <Trash2 className="size-3.5" />
                            {" Delete Selected"}
                            {selectedItemIds.length > 0 ? (
                              <span>
                                {" ("}
                                {selectedItemIds.length})
                              </span>
                            ) : null}
                          </button>
                        </div>
                      </section>
                      <aside className="rounded-[14px] border border-[#e4e1ed] bg-white p-5 shadow-[0_1px_3px_rgba(22,18,42,0.03)]">
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-[30px] items-center justify-center rounded-[8px] bg-[#efe7ff] text-[#6d28d9]">
                            <Settings className="size-[17px]" />
                          </span>
                          <h2 className="text-[15px] font-bold tracking-[-0.015em] text-[#141326]">
                            Menu Settings
                          </h2>
                        </div>
                        <div className="mt-4">
                          <h3 className="text-[13.5px] font-bold text-[#171628]">Display Location</h3>
                          <p className="mt-0.5 text-[12px] text-[#64607b]">
                            Choose where this menu should appear.
                          </p>
                          <div className="mt-2.5 space-y-2.5">
                            {each(canonicalLocations, (loc, __index) => (
                              <label
                                key={loc.key}
                                className="flex cursor-pointer items-center justify-between gap-2 text-[13px] font-medium text-[#1e1c30]"
                              >
                                <span className="flex items-center gap-2.5">
                                  <Checkbox
                                    size="sm"
                                    checked={isLocationChecked(loc.key)}
                                    disabled={!canUpdateNavigation || !currentMenu}
                                    onUpdateChecked={($event: any) => {
                                      toggleLocationCheckbox(loc.key, $event);
                                    }}
                                  />
                                  <span>{loc.label}</span>
                                </span>
                                {locationMenuHint(loc.key) ? (
                                  <span
                                    className="truncate text-[10.5px] text-[#7a7591]"
                                    title={locationMenuHint(loc.key) || ""}
                                  >
                                    {locationMenuHint(loc.key)}
                                  </span>
                                ) : null}
                              </label>
                            ))}
                          </div>
                        </div>
                        <div className="mt-5">
                          <h3 className="text-[13.5px] font-bold text-[#171628]">Menu Options</h3>
                          <div className="mt-2.5 space-y-2.5">
                            <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#1e1c30]">
                              <Checkbox
                                size="sm"
                                checked={menuOptions.autoAddPages}
                                disabled={!canUpdateNavigation || !currentMenu}
                                onUpdateChecked={($event: any) => {
                                  menuOptions.autoAddPages = $event === true;
                                }}
                              />
                              <span>Automatically add new top-level pages</span>
                            </label>
                            <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#1e1c30]">
                              <Checkbox
                                size="sm"
                                checked={menuOptions.openInNewTab}
                                disabled={!canUpdateNavigation || !currentMenu}
                                onUpdateChecked={($event: any) => {
                                  menuOptions.openInNewTab = $event === true;
                                }}
                              />
                              <span>Open links in a new tab</span>
                            </label>
                            <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#1e1c30]">
                              <Checkbox
                                size="sm"
                                checked={menuOptions.relNofollow}
                                disabled={!canUpdateNavigation || !currentMenu}
                                onUpdateChecked={($event: any) => {
                                  menuOptions.relNofollow = $event === true;
                                }}
                              />
                              <span>Add rel="nofollow" to links</span>
                            </label>
                          </div>
                        </div>
                        <div className="mt-5 rounded-[11px] border border-[#e3d9fb] bg-[#f7f4ff] p-3.5">
                          <div className="flex items-center gap-2">
                            <Info className="size-[17px] shrink-0 text-[#7c2ae8]" />
                            <h3 className="text-[13.5px] font-bold text-[#171628]">Menu Tips</h3>
                          </div>
                          <ul className="mt-2 list-disc space-y-1 pl-4 text-[12px] leading-[1.45] text-[#2a2740]">
                            <li>Drag and drop items to reorder.</li>
                            <li>Drag items right to create sub-menus.</li>
                            <li>Use Custom Links for external URLs.</li>
                            <li>Assign this menu to a display location to make it visible on your site.</li>
                          </ul>
                        </div>
                        <div className="mt-5 flex items-center justify-end gap-2.5">
                          <button
                            type="button"
                            className="h-[38px] rounded-[9px] border border-[#dcd8e8] bg-white px-4 text-[13px] font-semibold text-[#171628] transition-colors hover:bg-[#faf8fe] disabled:cursor-not-allowed disabled:opacity-50"
                            disabled={saving || !hasUnsavedChanges}
                            onClick={onDiscardChanges}
                          >
                            {" Discard Changes "}
                          </button>
                          <button
                            type="button"
                            className="inline-flex h-[38px] items-center gap-1.5 rounded-[9px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px] font-semibold text-white transition-all hover:from-[#9748f5] hover:to-[#7125e4] disabled:cursor-not-allowed disabled:opacity-55"
                            disabled={
                              saving || !currentMenu || (!canUpdateNavigation && !canManageNavigationItems)
                            }
                            onClick={onSaveMenu}
                          >
                            <Save className="size-4" /> {saving ? "Saving…" : "Save Menu"}
                          </button>
                        </div>
                      </aside>
                    </div>
                  ) : activeTab === "locations" ? (
                    <section className="rounded-[14px] border border-[#e4e1ed] bg-white p-5 shadow-[0_1px_3px_rgba(22,18,42,0.03)]">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-[16px] font-bold text-[#141326]">Theme Display Locations</h2>
                          <p className="mt-0.5 text-[13px] text-[#5c5872]">
                            {
                              " Each location can display one active menu. The same menu may be assigned to multiple locations. "
                            }
                          </p>
                        </div>
                      </div>
                      <div className="grid gap-3.5 md:grid-cols-2">
                        {each(locations, (loc, __index) => (
                          <div
                            key={loc.key}
                            className="flex flex-col justify-between gap-3 rounded-[11px] border border-[#e2dfed] bg-[#fcfbfe] p-4"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <h3 className="text-[14px] font-bold text-[#171628]">{loc.label}</h3>
                                <p className="mt-0.5 text-[12.5px] text-[#5e5a75]">{loc.description}</p>
                                {loc.theme_name || (loc.source && loc.source !== "core") ? (
                                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#6b6784]">
                                    {loc.theme_name ? (
                                      <span className="font-semibold">{loc.theme_name}</span>
                                    ) : null}
                                    {loc.source ? (
                                      <span className="rounded-full bg-[#f1eff7] px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-[#4b4663]">
                                        {loc.source}
                                      </span>
                                    ) : null}
                                  </p>
                                ) : null}
                              </div>
                              <span
                                className={cx(
                                  "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                                  cx(loc.menu ? "bg-[#e2f7eb] text-[#15803d]" : "bg-[#fef3c7] text-[#92400e]"),
                                )}
                              >
                                {loc.menu ? "Assigned" : "Unassigned"}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <select
                                className="h-[38px] flex-1 rounded-[8px] border border-[#dcd8e8] bg-white px-3 text-[13px] font-medium text-[#171628] outline-none focus:border-[#8b5cf6]"
                                disabled={!canUpdateNavigation || assigningLocation}
                                value={loc.menu?.id ?? ""}
                                onChange={($event: any) => {
                                  onAssignLocationFromTab(loc.key, ($event.target as HTMLSelectElement).value);
                                }}
                              >
                                <option value="">No menu assigned</option>
                                {each(menus, (menu, __index) => (
                                  <option key={menu.id} value={menu.id}>
                                    {menu.name}
                                  </option>
                                ))}
                              </select>
                              {loc.menu ? (
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="h-[38px] rounded-[8px] border-[#dcd8e8] bg-white px-3 text-[12.5px] font-semibold"
                                  onClick={($event: any) => {
                                    bindings.selectedMenuId.value = loc.menu!.id;
                                    bindings.activeTab.value = "menus";
                                    void loadActiveMenu(loc.menu!.id);
                                  }}
                                >
                                  {" Edit Menu "}
                                </Button>
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  ) : (
                    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                      <section className="rounded-[14px] border border-[#e4e1ed] bg-white p-5 shadow-[0_1px_3px_rgba(22,18,42,0.03)]">
                        <h2 className="text-[16px] font-bold text-[#141326]">Active Menu Settings</h2>
                        {!currentMenu ? (
                          <p className="mt-2 text-[13px] text-[#5c5872]">
                            Select or create a menu to configure its settings.
                          </p>
                        ) : (
                          <form
                            className="mt-4 space-y-4"
                            onSubmit={($event: any) => {
                              $event.preventDefault();
                              (onSaveSettingsTab as Function)($event);
                            }}
                          >
                            <div className="space-y-1.5">
                              <label className="block text-[12.5px] font-semibold text-[#232136]">Menu Name</label>
                              <input
                                value={settingsForm.name ?? ""}
                                onChange={($event: any) => {
                                  settingsForm.name = $event.target.value;
                                }}
                                type="text"
                                required
                                disabled={!canUpdateNavigation}
                                className="h-[38px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-3 text-[13.5px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="block text-[12.5px] font-semibold text-[#232136]">
                                Machine Key
                              </label>
                              <input
                                value={currentMenu.key}
                                type="text"
                                disabled
                                className="h-[38px] w-full rounded-[8px] border border-[#e5e2ef] bg-[#f8f7fb] px-3 font-mono text-[12.5px] text-[#5c5872]"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="block text-[12.5px] font-semibold text-[#232136]">
                                Description
                              </label>
                              <textarea
                                value={settingsForm.description ?? ""}
                                onChange={($event: any) => {
                                  settingsForm.description = $event.target.value;
                                }}
                                rows={3}
                                disabled={!canUpdateNavigation}
                                placeholder="Optional description of where and how this menu is used"
                                className="w-full rounded-[8px] border border-[#dcd8e8] bg-white px-3 py-2 text-[13px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                              />
                            </div>
                            <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#1e1c30]">
                              <Checkbox
                                size="sm"
                                checked={settingsForm.is_enabled}
                                disabled={!canUpdateNavigation}
                                onUpdateChecked={($event: any) => {
                                  settingsForm.is_enabled = $event === true;
                                }}
                              />
                              {" Menu enabled on public site "}
                            </label>
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                              {canDeleteNavigation ? (
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="h-[38px] rounded-[9px] border-[#f2c4c4] text-[13px] font-semibold text-[#dc2626] hover:bg-[#fef2f2]"
                                  onClick={($event: any) => {
                                    requestDeleteMenu(currentMenu);
                                  }}
                                >
                                  <Trash2 className="size-4" />
                                  {" Delete Menu "}
                                </Button>
                              ) : null}
                              {canUpdateNavigation ? (
                                <Button
                                  type="submit"
                                  className="ml-auto h-[38px] rounded-[9px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px] font-semibold text-white"
                                  disabled={savingSettings}
                                >
                                  {savingSettings ? "Saving…" : "Save Settings"}
                                </Button>
                              ) : null}
                            </div>
                          </form>
                        )}
                      </section>
                      <section className="rounded-[14px] border border-[#e4e1ed] bg-white p-5 shadow-[0_1px_3px_rgba(22,18,42,0.03)]">
                        <div className="mb-4 flex items-center justify-between gap-2">
                          <div>
                            <h2 className="text-[16px] font-bold text-[#141326]">All Menus</h2>
                            <p className="mt-0.5 text-[12.5px] text-[#5c5872]">
                              Overview of all navigation menus and assigned locations.
                            </p>
                          </div>
                          {canCreateNavigation ? (
                            <Button
                              type="button"
                              size="sm"
                              className="h-[34px] rounded-[8px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-3 text-[12px] font-semibold text-white"
                              onClick={openCreateMenuDialog}
                            >
                              <Plus className="size-3.5" />
                              {" New Menu "}
                            </Button>
                          ) : null}
                        </div>
                        <div className="overflow-x-auto rounded-[10px] border border-[#e5e2ef]">
                          <table className="w-full text-left text-[13px]">
                            <thead className="border-b border-[#e5e2ef] bg-[#faf8fd] text-[12px] font-semibold text-[#4e4a63]">
                              <tr>
                                <th className="px-3.5 py-2.5">Menu</th>
                                <th className="px-3.5 py-2.5">Locations</th>
                                <th className="px-3.5 py-2.5">Items</th>
                                <th className="px-3.5 py-2.5 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#efedf5]">
                              {each(menus, (menu, __index) => (
                                <tr key={menu.id} className="hover:bg-[#fcfbfe]">
                                  <td className="px-3.5 py-2.5">
                                    <div className="font-semibold text-[#171628]">{menu.name}</div>
                                    <code className="text-[11px] text-[#6d6884]">{menu.key}</code>
                                  </td>
                                  <td className="px-3.5 py-2.5">
                                    {(menu.locations ?? []).length ? (
                                      <div className="flex flex-wrap gap-1">
                                        {each(menu.locations, (loc, __index) => (
                                          <span
                                            key={loc}
                                            className="rounded-full bg-[#efe7ff] px-2 py-0.5 text-[11px] font-semibold text-[#6d28d9]"
                                          >
                                            {loc}
                                          </span>
                                        ))}
                                      </div>
                                    ) : (
                                      <span className="text-xs text-[#8a859e]">—</span>
                                    )}
                                  </td>
                                  <td className="px-3.5 py-2.5 tabular-nums text-[#2d2b42]">
                                    {menu.items_count ?? 0}
                                  </td>
                                  <td className="px-3.5 py-2.5 text-right">
                                    <div className="inline-flex items-center gap-1.5">
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="h-7 rounded-[7px] border-[#dcd8e8] px-2.5 text-[11.5px]"
                                        onClick={($event: any) => {
                                          bindings.selectedMenuId.value = menu.id;
                                          bindings.activeTab.value = "menus";
                                          void loadActiveMenu(menu.id);
                                        }}
                                      >
                                        {" Edit "}
                                      </Button>
                                      {canDeleteNavigation ? (
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="sm"
                                          className="h-7 rounded-[7px] px-2 text-[11.5px] text-[#dc2626] hover:bg-red-50 hover:text-[#dc2626]"
                                          onClick={($event: any) => {
                                            requestDeleteMenu(menu);
                                          }}
                                        >
                                          {" Delete "}
                                        </Button>
                                      ) : null}
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    </div>
                  )}
                </>
              )}
            </main>
          </div>
          <Dialog
            open={createDialogOpen}
            onUpdateOpen={($event: any) => {
              bindings.createDialogOpen.value = $event;
            }}
          >
            <DialogContent className="rounded-[14px] border-[#e5e1ed] sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="text-[#141326]">Create New Menu</DialogTitle>
                <DialogDescription className="text-[13px] text-[#5c5872]">
                  {" Give your navigation menu a name and optionally assign it to a theme location. "}
                </DialogDescription>
              </DialogHeader>
              <form
                className="space-y-4 pt-1"
                onSubmit={($event: any) => {
                  $event.preventDefault();
                  (onCreateMenuSubmit as Function)($event);
                }}
              >
                <div className="space-y-1.5">
                  <label htmlFor="new-menu-name" className="block text-[12.5px] font-semibold text-[#232136]">
                    {" Menu Name "}
                    <span className="text-[#ef4444]">*</span>
                  </label>
                  <input
                    id="new-menu-name"
                    value={createForm.name}
                    type="text"
                    required
                    placeholder="e.g. Main Menu"
                    className="h-[38px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-3 text-[13.5px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                    onInput={($event: any) => {
                      onCreateNameInput(($event.target as HTMLInputElement).value);
                    }}
                  />
                  <InputError message={createFieldErrors.name} />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="new-menu-key" className="block text-[12.5px] font-semibold text-[#232136]">
                    {" Machine Key "}
                    <span className="text-[#ef4444]">*</span>
                  </label>
                  <input
                    id="new-menu-key"
                    value={createForm.key ?? ""}
                    onChange={($event: any) => {
                      createForm.key = $event.target.value;
                    }}
                    type="text"
                    required
                    placeholder="main_menu"
                    className="h-[38px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-3 font-mono text-[12.5px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                    onInput={($event: any) => {
                      bindings.createKeyManual.value = true;
                    }}
                  />
                  <InputError message={createFieldErrors.key} />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="new-menu-location" className="block text-[12.5px] font-semibold text-[#232136]">
                    {" Display Location (optional) "}
                  </label>
                  <select
                    id="new-menu-location"
                    value={createForm.location ?? ""}
                    onChange={($event: any) => {
                      createForm.location = $event.target.value;
                    }}
                    className="h-[38px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-3 text-[13px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                  >
                    <option value="">Unassigned</option>
                    {each(canonicalLocations, (loc, __index) => (
                      <option key={loc.key} value={loc.key}>
                        {loc.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="new-menu-desc" className="block text-[12.5px] font-semibold text-[#232136]">
                    Description
                  </label>
                  <textarea
                    id="new-menu-desc"
                    value={createForm.description ?? ""}
                    onChange={($event: any) => {
                      createForm.description = $event.target.value;
                    }}
                    rows={2}
                    placeholder="Optional notes"
                    className="w-full rounded-[8px] border border-[#dcd8e8] bg-white px-3 py-2 text-[13px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                  />
                </div>
                <DialogFooter className="gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-[9px] border-[#dcd8e8]"
                    disabled={creatingMenu}
                    onClick={($event: any) => {
                      bindings.createDialogOpen.value = false;
                    }}
                  >
                    {" Cancel "}
                  </Button>
                  <Button
                    type="submit"
                    className="rounded-[9px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                    disabled={creatingMenu}
                  >
                    {creatingMenu ? "Creating…" : "Create Menu"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
          <Dialog
            open={manageDialogOpen}
            onUpdateOpen={($event: any) => {
              bindings.manageDialogOpen.value = $event;
            }}
          >
            <DialogContent className="rounded-[14px] border-[#e5e1ed] sm:max-w-lg">
              <DialogHeader>
                <DialogTitle className="text-[#141326]">Manage Menus</DialogTitle>
                <DialogDescription className="text-[13px] text-[#5c5872]">
                  {" Switch between menus, inspect assigned locations, or remove unused menus. "}
                </DialogDescription>
              </DialogHeader>
              <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                {each(menus, (menu, __index) => (
                  <div
                    key={menu.id}
                    className={cx(
                      "flex items-center justify-between gap-3 rounded-[10px] border px-3.5 py-2.5",
                      cx(
                        menu.id === selectedMenuId ? "border-[#8b5cf6] bg-[#faf7ff]" : "border-[#e5e2ef] bg-white",
                      ),
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-bold text-[#171628]">{menu.name}</p>
                      <p className="text-[11.5px] text-[#64607b]">
                        <code>{menu.key}</code>
                        {" · "}
                        {menu.items_count ?? 0}
                        {" items "}
                        {(menu.locations ?? []).length ? (
                          <span>
                            {" · "}
                            {(menu.locations ?? []).join(", ")}
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 rounded-[8px] border-[#dcd8e8] text-[12px]"
                        onClick={($event: any) => {
                          onSelectMenuChange(menu.id);
                          bindings.manageDialogOpen.value = false;
                        }}
                      >
                        {menu.id === selectedMenuId ? "Selected" : "Edit"}
                      </Button>
                      {canDeleteNavigation ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 rounded-[8px] px-2 text-[#dc2626] hover:bg-red-50 hover:text-[#dc2626]"
                          onClick={($event: any) => {
                            requestDeleteMenu(menu);
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
              <DialogFooter className="justify-between gap-2 pt-2 sm:justify-between">
                {canCreateNavigation ? (
                  <Button
                    type="button"
                    className="rounded-[9px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                    onClick={($event: any) => {
                      bindings.manageDialogOpen.value = false;
                      openCreateMenuDialog();
                    }}
                  >
                    <Plus className="size-4" />
                    {" Add New Menu "}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-[9px] border-[#dcd8e8]"
                  onClick={($event: any) => {
                    bindings.manageDialogOpen.value = false;
                  }}
                >
                  {" Close "}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <ConfirmDialog
            open={confirmDialog.open}
            title={confirmDialog.title}
            description={confirmDialog.description}
            confirmLabel={confirmDialog.confirmLabel}
            variant="destructive"
            loading={deleting}
            onUpdateOpen={($event: any) => {
              confirmDialog.open = $event;
            }}
            onConfirm={runConfirmAction}
          />
        </AppLayout>
      </>
    );
  };
});
export default NavigationWorkspace;
