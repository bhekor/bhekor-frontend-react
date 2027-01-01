import { unavailableWidgets } from "@/lib/builder-document";
import { screen, viewValues, each, cssStyle, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Fragment } from "react";
import BrandIcon from "@/components/BrandIcon";
import { useDeveloperMode } from "@/composables/useDeveloperMode";
import AppContent from "@/components/AppContent";
import AppShell from "@/components/AppShell";
import ThemeAgentPanel from "@/components/themes/ThemeAgentPanel";
import ComponentPanel from "@/components/builder/editor/ComponentPanel";
import EditorCanvas from "@/components/builder/editor/EditorCanvas";
import NavigatorPanel from "@/components/builder/editor/NavigatorPanel";
import SettingsPanel from "@/components/builder/editor/SettingsPanel";
import { Button } from "@/components/controls";
import { Input } from "@/components/controls";
import { useBuilderEditor } from "@/composables/useBuilderEditor";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import { useUnsavedChanges } from "@/composables/useUnsavedChanges";
import { adminUrl } from "@/lib/admin-url";
import {
  linkBuilderPage,
  createBuilderPagePreview,
  getBuilderDocument,
  listBuilderDocuments,
  listBuilderRevisions,
  restoreBuilderRevision,
} from "@/lib/builder-api";
import { findParent } from "@/lib/builder-document";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BuilderDocument, BuilderDocumentRevision } from "@/types/builder";
import type { BuilderElement } from "@/types/builder-document";
import { Head, Link } from "@inertiajs/react";

import {
  ArrowRight,
  Box,
  ChevronDown,
  Eye,
  FileImage,
  Globe,
  Grid2X2,
  Home as HouseIcon,
  Layers3,
  Library,
  Monitor,
  MoreHorizontal as MoreHorizontalIcon,
  MousePointer2,
  Puzzle,
  Redo2,
  Save,
  Search,
  Settings,
  Smartphone,
  Sparkles,
  Tablet,
  Type,
  Undo2,
  WandSparkles,
  X,
} from "lucide-react";
import { derived, mount, store, field, observe } from "@/model";

const Edit = screen(function EditController(ctx) {
  const developerMode = useDeveloperMode();
  const props = ctx.inputs<{
    documentId: string;
  }>();
  const {
    canPublishContent,
    canCreateContent,
    canViewContent,
    canPublishBuilder,
    canRestoreBuilderRevisions,
    canViewBuilder,
    canUpdateBuilder,
    canCreateComponents,
  } = useCmsPermissions();
  const editor = useBuilderEditor(props.documentId);
  const missingWidgets = derived(() => unavailableWidgets(editor.document.value?.root, editor.widgets.value));
  useUnsavedChanges(editor.isDirty);
  const pageId = field<string | null>();
  observe(editor.record, (record) => {
    if (record?.page_id !== undefined) pageId.value = record.page_id;
  });
  async function linkPage() {
    const live = editor.record.value?.status === "published";
    const message = live
      ? "Create and publish a new CMS page for this published layout?"
      : "Create a draft CMS page linked to this layout?";
    if (editor.isDirty.value || !confirm(message)) return;
    try {
      const linked = await linkBuilderPage(props.documentId, live);
      window.location.assign(adminUrl("/content/" + linked.meta.content_id + "/edit"));
    } catch (err) {
      notifyApiError(err, { fallback: "Unable to link this layout." });
    }
  }
  const readOnly = derived(
    () =>
      !canUpdateBuilder.value ||
      editor.publishing.value ||
      (editor.record.value?.status === "published" && !canPublishBuilder.value),
  );
  const showSaveComponent = field(false);
  const savingComponent = field(false);
  const inspectorTab = field<"content" | "style" | "advanced">("style");
  const workspaceTab = field<"widgets" | "globals">("widgets");
  const activeRail = field("elements");
  const widgetSearch = field("");
  const saveForm = store({
    name: "",
    category: "section",
    description: "",
  });
  mount(() => {
    if (!canViewBuilder.value) {
      editor.forbidden.value = true;
      editor.loading.value = false;
      return;
    }
    void editor.load();
  });
  function openSaveComponent() {
    saveForm.name = editor.selectedElement.value?.type?.split(".").pop() || "Component";
    saveForm.category = "section";
    saveForm.description = "";
    showSaveComponent.value = true;
  }
  async function submitSaveComponent() {
    if (!canCreateComponents.value) {
      return;
    }
    savingComponent.value = true;
    const ok = await editor.saveSelectionAsComponent({
      name: saveForm.name,
      category: saveForm.category,
      description: saveForm.description || undefined,
    });
    savingComponent.value = false;
    if (ok) {
      showSaveComponent.value = false;
    }
  }
  const collapsed = field(false);
  const panelWidth = derived(() => {
    if (collapsed.value) return "0px";
    return activeRail.value === "agent" ? "clamp(260px, 28vw, 336px)" : "260px";
  });
  const previewing = field(false);
  const revisions = field<BuilderDocumentRevision[]>([]);
  const historyOpen = field(false);
  async function openPagePreview() {
    if (!editor.document.value || previewing.value) {
      return;
    }
    const win = window.open("about:blank", "_blank");
    previewing.value = true;
    try {
      const payload = {
        ...editor.document.value,
        title: editor.title.value || editor.document.value.title,
      };
      const session = await createBuilderPagePreview(props.documentId, {
        document: payload as unknown as Record<string, unknown>,
        title: editor.title.value || editor.document.value.title,
      });
      const opened = win && !win.closed ? win : window.open(session.preview_path, "_blank");
      if (opened) {
        if (opened === win) {
          opened.location.replace(session.preview_path);
        }
      } else {
        toast.error("Allow pop-ups to preview the full page in a new tab.");
      }
    } catch (err) {
      win?.close();
      notifyApiError(err, { fallback: "Unable to open page preview." });
    } finally {
      previewing.value = false;
    }
  }
  async function history() {
    historyOpen.value = !historyOpen.value;
    if (!historyOpen.value) return;
    try {
      revisions.value = (await listBuilderRevisions(props.documentId, { per_page: 100 })).items;
    } catch (err) {
      notifyApiError(err, { fallback: "Cannot load revisions." });
    }
  }
  async function restore(id: string) {
    if (
      editor.isDirty.value ||
      !confirm(
        pageId.value
          ? "Restore the page content and layout while keeping its current publication status?"
          : "Restore this revision, including its publication status?",
      )
    )
      return;
    editor.loading.value = true;
    try {
      await restoreBuilderRevision(props.documentId, id, editor.record.value?.revision_number);
      historyOpen.value = false;
      await editor.load();
    } catch (err) {
      notifyApiError(err, { fallback: "Restore failed." });
    } finally {
      editor.loading.value = false;
    }
  }
  const trail = derived(() => {
    const root = editor.document.value?.root;
    const nodes = [];
    let node = editor.selectedElement.value;
    while (node && root) {
      nodes.unshift(node);
      node = findParent(root, node.id);
    }
    return nodes;
  });
  const templates = field<BuilderDocument[]>([]);
  observe(activeRail, async (tab) => {
    if (tab !== "templates") return;
    try {
      templates.value = (await listBuilderDocuments({ type: "template", per_page: 100 })).items.filter(
        (t) => t.id !== props.documentId,
      );
    } catch (err) {
      notifyApiError(err, { fallback: "Unable to load templates." });
    }
  });
  async function insertTemplate(id: string) {
    try {
      const template = await getBuilderDocument(id);
      if (template.document.root && !readOnly.value)
        editor.insertSnapshot(template.document.root as BuilderElement);
    } catch (err) {
      notifyApiError(err, { fallback: "Unable to insert template." });
    }
  }
  const groups = derived(() => {
    const all = editor.widgets.value;
    const layout = [
      ...all.filter((w) => ["core.container", "core.grid"].includes(w.type)),
      { name: "Section", type: "section" },
      { name: "Columns", type: "columns" },
    ];
    return [
      { name: "Basic", items: all.filter((w) => w.category === "basic") },
      { name: "Layout", items: layout },
      {
        name: "Content",
        items: all.filter((w) => w.category !== "basic" && !layout.some((x) => x.type === w.type)),
      },
    ]
      .map((g) => ({
        ...g,
        items: g.items.filter((w) => w.name.toLowerCase().includes(widgetSearch.value.toLowerCase())),
      }))
      .filter((g) => g.items.length);
  });
  const bindings = {
    developerMode,
    props,
    canPublishContent,
    canCreateContent,
    canViewContent,
    canPublishBuilder,
    canRestoreBuilderRevisions,
    canViewBuilder,
    canUpdateBuilder,
    canCreateComponents,
    editor,
    pageId,
    readOnly,
    showSaveComponent,
    savingComponent,
    inspectorTab,
    workspaceTab,
    activeRail,
    widgetSearch,
    saveForm,
    collapsed,
    panelWidth,
    previewing,
    revisions,
    historyOpen,
    trail,
    templates,
    groups,
  };
  return ($slots) => {
    const {
      developerMode,
      props,
      canPublishContent,
      canCreateContent,
      canViewContent,
      canPublishBuilder,
      canRestoreBuilderRevisions,
      canViewBuilder,
      canUpdateBuilder,
      canCreateComponents,
      editor,
      pageId,
      readOnly,
      showSaveComponent,
      savingComponent,
      inspectorTab,
      workspaceTab,
      activeRail,
      widgetSearch,
      saveForm,
      collapsed,
      panelWidth,
      previewing,
      revisions,
      historyOpen,
      trail,
      templates,
      groups,
    } = viewValues(bindings);
    const { documentId } = props;
    return (
      <>
        <Head title={`Page Builder — ${editor.title.value || "Homepage"}`} />
        <AppShell variant="header">
          <AppContent className="!m-0 !max-w-none !gap-0 !rounded-none">
            <div className="builder-workspace relative flex h-[100dvh] min-h-[680px] flex-col overflow-hidden bg-[#f7f6fa] text-[#17152b]">
              {editor.forbidden.value ? (
                <div className="m-6 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
                  {" You do not have permission to view this Builder document. "}
                </div>
              ) : editor.loading.value ? (
                <div className="flex-1 animate-pulse bg-[#f1eff6]" />
              ) : !editor.document.value ? (
                <div>{editor.error.value}</div>
              ) : editor.document.value ? (
                <>
                  {missingWidgets.value.length > 0 && (
                    <p role="alert" className="bg-amber-50 px-4 py-2 text-sm text-amber-950">
                      Some widgets are unavailable. Their data is retained, but saving may require their packages. {missingWidgets.value.join(", ")}
                    </p>
                  )}
                  <header className="editor-topbar flex h-[56px] shrink-0 items-center gap-2 bg-[#17132b] px-3 lg:gap-4 lg:px-5 text-white shadow-md">
                    <Link href={adminUrl("/dashboard")} aria-label="Dashboard">
                      <BrandIcon className="size-8 rounded-[8px]" />
                    </Link>
                    <b className="hidden text-[16px] sm:block">Branble CMS</b>
                    <span className="h-6 border-l border-white/20" />
                    <strong className="text-[14px]">Page Builder</strong>
                    {canViewContent && pageId ? (
                      <Link
                        href={adminUrl("/content/" + pageId + "/edit")}
                        className="text-xs font-medium hover:underline"
                      >
                        Edit with Content Editor
                      </Link>
                    ) : pageId === null &&
                      canCreateContent &&
                      canUpdateBuilder &&
                      editor.record.value?.type === "page" &&
                      (editor.record.value.status === "draft" || (canPublishBuilder && canPublishContent)) &&
                      !editor.record.value.meta?.content_id ? (
                      <button
                        className="text-xs font-medium hover:underline disabled:opacity-50"
                        disabled={editor.isDirty.value}
                        onClick={linkPage}
                      >
                        Link to a new page
                      </button>
                    ) : null}
                    <button
                      onClick={history}
                      className="mx-auto flex h-10 min-w-[200px] items-center gap-2 rounded-[9px] border border-white/20 bg-white/10 px-3 text-[13px] font-semibold"
                    >
                      <HouseIcon className="size-4" />
                      {editor.title.value}
                      <ChevronDown className="ml-auto size-4" />
                    </button>
                    <div className="hidden items-center gap-1 rounded-[9px] bg-white/10 p-1 md:flex">
                      {each(["desktop", "tablet", "mobile"], (v, __index) => (
                        <button
                          key={v}
                          className={cx(
                            "grid size-8 place-items-center rounded-[7px]",
                            cx(editor.viewport.value === v ? "bg-violet-600 text-white" : "text-white/70"),
                          )}
                          aria-label={v}
                          onClick={($event: any) => {
                            editor.viewport.value = v as typeof editor.viewport.value;
                          }}
                        >
                          {v === "desktop" ? (
                            <Monitor className="size-4" />
                          ) : v === "tablet" ? (
                            <Tablet className="size-4" />
                          ) : (
                            <Smartphone className="size-4" />
                          )}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center rounded-[8px] border border-white/20">
                      <button
                        className="grid size-9 place-items-center"
                        disabled={readOnly || !editor.canUndo.value}
                        aria-label="Undo"
                        onClick={editor.undo}
                      >
                        <Undo2 className="size-4" />
                      </button>
                      <button
                        className="grid size-9 place-items-center border-l border-white/20"
                        disabled={readOnly || !editor.canRedo.value}
                        aria-label="Redo"
                        onClick={editor.redo}
                      >
                        <Redo2 className="size-4" />
                      </button>
                    </div>
                    <Button
                      variant="outline"
                      className="h-9 border-white/30 bg-transparent text-white hover:bg-white/10"
                      disabled={previewing}
                      onClick={openPagePreview}
                    >
                      <Eye className="mr-2 size-4" />
                      {previewing ? "Opening…" : "Preview"}
                    </Button>
                    <Button
                      variant="outline"
                      className="h-9 border-white/30 bg-transparent text-white hover:bg-white/10"
                      disabled={readOnly || !editor.isDirty.value || editor.saveStatus.value === "saving"}
                      onClick={($event: any) => {
                        editor.save();
                      }}
                    >
                      <Save className="mr-2 size-4" />{" "}
                      {editor.record.value?.status === "published" ? "Update live" : "Save Draft"}
                    </Button>
                    <Button
                      className="h-9 bg-gradient-to-r from-[#8b35f2] to-[#641ddb]"
                      disabled={readOnly || !canPublishBuilder || editor.saveStatus.value === "saving"}
                      onClick={editor.publish}
                    >
                      Publish
                    </Button>
                    <button aria-label="Revisions" onClick={history} className="grid size-8 place-items-center">
                      <MoreHorizontalIcon className="size-5" />
                    </button>
                  </header>
                  {historyOpen ? (
                    <div className="absolute right-3 top-14 z-30 max-h-96 overflow-auto rounded-lg bg-white p-4 shadow-xl">
                      <button
                        className="float-right"
                        onClick={($event: any) => {
                          bindings.historyOpen.value = false;
                        }}
                      >
                        ×
                      </button>
                      <strong>Revisions</strong>
                      {editor.isDirty.value ? <p className="text-xs">Save changes before restoring.</p> : null}
                      {each(revisions, (r, __index) => (
                        <div key={r.id} className="flex gap-3 py-2 text-xs">
                          {" #"}
                          {r.revision_number} {new Date(r.created_at ?? "").toLocaleString()}{" "}
                          {canRestoreBuilderRevisions ? (
                            <button
                              className="text-violet-700"
                              disabled={readOnly || editor.isDirty.value || !canPublishBuilder}
                              onClick={($event: any) => {
                                restore(r.id);
                              }}
                            >
                              {" Restore "}
                            </button>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <div className="pointer-events-none absolute left-1/2 top-[68px] z-20 grid w-max max-w-[min(90%,28rem)] -translate-x-1/2 gap-2">
                    {each(["saveError", "error", "componentMessage"] as const, (key, __index) => (
                      <Fragment key={key}>
                        {editor[key].value ? (
                          <div
                            role={key === "componentMessage" ? "status" : "alert"}
                            className={cx(
                              "pointer-events-auto flex items-center gap-3 rounded-lg border py-2 pl-4 pr-2 text-xs font-medium shadow-md",
                              cx(
                                key === "componentMessage"
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                  : "border-red-200 bg-red-50 text-red-800",
                              ),
                            )}
                          >
                            <span className="min-w-0 flex-1 break-words">{editor[key].value}</span>
                            <button
                              type="button"
                              aria-label="Dismiss notification"
                              className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-black/5"
                              onClick={($event: any) => {
                                editor[key].value = null;
                              }}
                            >
                              <X className="size-4" />
                            </button>
                          </div>
                        ) : null}
                      </Fragment>
                    ))}
                  </div>
                  {readOnly && !editor.publishing.value ? (
                    <div className="bg-amber-50 px-4 py-1.5 text-xs text-amber-800">
                      {" View only. Editing a live page requires update and publish permissions. "}
                    </div>
                  ) : null}
                  <div
                    className="grid min-h-0 flex-1"
                    style={cssStyle({ gridTemplateColumns: "72px " + panelWidth + " minmax(0,1fr) 316px" })}
                  >
                    <nav className="flex min-h-0 flex-col items-center gap-1 overflow-y-auto [scrollbar-width:none] bg-[#201a3a] py-3 text-white">
                      {each(
                        [
                          { id: "elements", label: "Elements", icon: Grid2X2 },
                          { id: "templates", label: "Templates", icon: FileImage },
                          { id: "sections", label: "Sections", icon: Layers3 },
                          { id: "widgets", label: "Widgets", icon: Puzzle },
                          ...(developerMode ? [{ id: "global", label: "Global", icon: Globe }] : []),
                          { id: "library", label: "Library", icon: Library },
                          { id: "agent", label: "AI Agent", icon: Sparkles },
                        ],
                        (item, __index) => (
                          <button
                            key={item.id}
                            aria-expanded={!collapsed && activeRail === item.id}
                            className={cx(
                              "flex h-[62px] w-[62px] shrink-0 flex-col items-center justify-center gap-1 rounded-[10px] text-[10px]",
                              cx(
                                !collapsed && activeRail === item.id
                                  ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] shadow-lg"
                                  : "text-white/70 hover:bg-white/10",
                              ),
                            )}
                            onClick={($event: any) => {
                              bindings.collapsed.value = false;
                              bindings.activeRail.value = item.id;
                              bindings.workspaceTab.value = item.id === "global" ? "globals" : "widgets";
                              editor.leftTab.value = item.id === "library" ? "components" : "widgets";
                            }}
                          >
                            <Dynamic as={item.icon} className="size-5" />
                            {item.label}
                          </button>
                        ),
                      )}
                    </nav>
                    <div
                      style={{ display: activeRail === "agent" ? undefined : "none" }}
                      className="min-h-0 min-w-0 overflow-hidden"
                      {...(collapsed ? { inert: "" } : {})}
                    >
                      <ThemeAgentPanel
                        className="h-full"
                        pageTitle={editor.title.value || editor.document.value.title || "Untitled page"}
                        onCollapse={($event: any) => {
                          bindings.collapsed.value = true;
                        }}
                      />
                    </div>
                    <aside
                      style={{ display: activeRail !== "agent" ? undefined : "none" }}
                      {...(collapsed ? { inert: "" } : {})}
                      className="min-h-0 overflow-hidden border-r border-[#e5e1ed] bg-white"
                    >
                      <div className="flex h-[52px] items-center border-b border-[#e8e4ef] px-2">
                        <button
                          className={cx(
                            "h-9 flex-1 rounded-[8px] text-[12px] font-bold",
                            cx(workspaceTab === "widgets" ? "bg-[#f0e7ff] text-violet-800" : "text-[#333047]"),
                          )}
                          onClick={($event: any) => {
                            bindings.workspaceTab.value = "widgets";
                            bindings.activeRail.value = "elements";
                          }}
                        >
                          {" Widgets"}
                        </button>
                        {developerMode ? (
                          <button
                            className={cx(
                              "h-9 flex-1 rounded-[8px] text-[12px] font-bold",
                              cx(workspaceTab === "globals" ? "bg-[#f0e7ff] text-violet-800" : "text-[#333047]"),
                            )}
                            onClick={($event: any) => {
                              bindings.workspaceTab.value = "globals";
                              bindings.activeRail.value = "global";
                            }}
                          >
                            {" Globals"}
                          </button>
                        ) : null}
                        <button
                          className="ml-1 grid size-8 place-items-center text-slate-500"
                          aria-label="Close panel"
                          onClick={($event: any) => {
                            bindings.collapsed.value = true;
                          }}
                        >
                          <X className="size-4" />
                        </button>
                      </div>
                      <div className="flex h-[56px] items-center border-b px-3">
                        <label className="flex h-9 w-full items-center gap-2 rounded-[8px] border border-[#dfdbea] px-2.5 text-slate-500">
                          <Search className="size-4" />
                          <input
                            value={widgetSearch ?? ""}
                            onChange={($event: any) => {
                              bindings.widgetSearch.value = $event.target.value;
                            }}
                            placeholder="Search widgets..."
                            className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[12px] outline-none focus:ring-0"
                          />
                          <X
                            onClick={($event: any) => {
                              bindings.widgetSearch.value = "";
                            }}
                            className="size-3.5 cursor-pointer"
                          />
                        </label>
                      </div>
                      <div className="h-[calc(100%-108px)] overflow-auto p-3">
                        {activeRail === "templates" ? (
                          <div className="space-y-3">
                            {each(
                              templates.filter((t) => t.title.toLowerCase().includes(widgetSearch.toLowerCase())),
                              (item, __index) => (
                                <button
                                  key={item.id}
                                  className="w-full rounded-md border p-3 text-left text-xs hover:bg-violet-50"
                                  disabled={readOnly}
                                  onClick={($event: any) => {
                                    insertTemplate(item.id);
                                  }}
                                >
                                  {" ＋ "}
                                  {item.title}
                                </button>
                              ),
                            )}
                            {developerMode ? (
                              <a
                                href={adminUrl("/builder/template-library")}
                                target="_blank"
                                className="text-sm text-violet-700"
                              >
                                Open template library ↗
                              </a>
                            ) : null}
                          </div>
                        ) : ["elements", "widgets"].includes(activeRail) ? (
                          <>
                            {each(groups, (g, __index) => (
                              <section key={g.name}>
                                <h3 className="mb-2 text-[12px] font-extrabold">{g.name}</h3>
                                <div className="mb-4 grid grid-cols-2 gap-2">
                                  {each(g.items, (w, __index) => (
                                    <button
                                      key={w.type}
                                      disabled={readOnly}
                                      draggable={!readOnly}
                                      onDragStart={($event: any) => {
                                        $event.dataTransfer?.setData(
                                          "application/x-bhekor",
                                          JSON.stringify({ kind: "new", type: w.type }),
                                        );
                                      }}
                                      className="flex h-[74px] flex-col items-center justify-center gap-1 rounded-[9px] border border-[#e5e1eb] bg-white text-center text-[11px] font-medium shadow-[0_1px_3px_rgba(30,20,60,.04)] hover:border-violet-400 hover:bg-violet-50"
                                      onClick={($event: any) => {
                                        !readOnly && editor.addWidget(w.type);
                                      }}
                                    >
                                      <Dynamic
                                        as={
                                          w.type.includes("heading")
                                            ? Type
                                            : w.type.includes("image")
                                              ? FileImage
                                              : w.type.includes("button")
                                                ? MousePointer2
                                                : Box
                                        }
                                        className="size-5 text-[#28233e]"
                                      />
                                      {w.name}
                                    </button>
                                  ))}
                                </div>
                              </section>
                            ))}
                          </>
                        ) : activeRail === "library" ? (
                          <ComponentPanel disabled={readOnly} onInsert={editor.insertComponent} />
                        ) : activeRail === "sections" ? (
                          <NavigatorPanel
                            root={editor.document.value.root}
                            selectedId={editor.selectedId.value}
                            onSelect={editor.select}
                          />
                        ) : developerMode ? (
                          <div className="space-y-3">
                            <h3 className="text-[13px] font-bold">Global styles</h3>
                            <p className="text-xs leading-5 text-slate-500">
                              {" Manage shared colors, typography, and design tokens for this website. "}
                            </p>
                            <a
                              target="_blank"
                              href={adminUrl("/builder/design-system")}
                              className="flex w-full items-center gap-2 rounded-lg border p-3 text-left text-xs"
                            >
                              <Settings className="size-4 text-violet-700" />
                              Open Global Design System
                              <ArrowRight className="ml-auto size-4" />
                            </a>
                          </div>
                        ) : null}
                      </div>
                    </aside>
                    <main className="relative min-w-0 overflow-auto bg-[#eeedf2]">
                      <EditorCanvas
                        onImageSettings={($event: any) => {
                          bindings.inspectorTab.value = "content";
                        }}
                        onDuplicate={editor.duplicateSelected}
                        onRemove={editor.deleteSelected}
                        preview={editor.centerMode.value === "preview"}
                        html={editor.previewHtml.value}
                        css={editor.previewCss.value}
                        loading={editor.previewLoading.value}
                        error={editor.previewError.value}
                        warnings={editor.previewWarnings.value}
                        root={editor.document.value.root}
                        selectedId={editor.selectedId.value}
                        widgets={editor.widgets.value}
                        width={editor.canvasWidth.value}
                        disabled={readOnly}
                        onSelect={editor.select}
                        onDrop={editor.dropPayload}
                      />
                    </main>
                    <aside className="flex min-h-0 min-w-0 flex-col border-l border-[#e5e1eb] bg-white">
                      <div className="flex h-[60px] shrink-0 border-b border-[#e9e7ef] bg-white">
                        {each(
                          [
                            { id: "content", label: "Content", icon: MousePointer2 },
                            { id: "style", label: "Style", icon: WandSparkles },
                            { id: "advanced", label: "Advanced", icon: Settings },
                          ],
                          (t, __index) => (
                            <button
                              key={t.id}
                              className={cx(
                                "flex flex-1 flex-col items-center justify-center gap-1.5 border-b-2 text-xs font-semibold transition-colors hover:bg-violet-50",
                                cx(
                                  inspectorTab === t.id
                                    ? "border-violet-600 bg-violet-50/60 text-violet-700"
                                    : "border-transparent text-slate-600",
                                ),
                              )}
                              onClick={($event: any) => {
                                bindings.inspectorTab.value = t.id as typeof inspectorTab;
                              }}
                            >
                              <Dynamic as={t.icon} className="size-4" />
                              {t.label}
                            </button>
                          ),
                        )}
                      </div>
                      <SettingsPanel
                        isRoot={editor.selectedId.value === editor.document.value.root.id}
                        canSave={canCreateComponents}
                        onSaveComponent={openSaveComponent}
                        key={editor.selectedId.value ?? undefined}
                        tab={inspectorTab}
                        onBinding={editor.setBinding}
                        element={editor.selectedElement.value}
                        viewport={editor.viewport.value}
                        disabled={readOnly}
                        widgets={editor.widgets.value}
                        resolveStyle={editor.resolvedStyleValue}
                        onUpdateSettings={editor.updateSelectedSettings}
                        onUpdateStyle={(group: any, patch: any) => editor.updateSelectedStyles(group, patch)}
                        onClearStyle={(group: any, key: any) => editor.clearSelectedStyleKey(group, key)}
                        onDuplicate={editor.duplicateSelected}
                        onRemove={editor.deleteSelected}
                      />
                    </aside>
                  </div>
                  <footer className="flex h-[42px] shrink-0 items-center gap-4 border-t border-[#e5e1eb] bg-white px-4 text-[11px]">
                    <Layers3 className="size-4 text-violet-800" />
                    {each(trail, (node, __index) => (
                      <button
                        key={node.id}
                        onClick={($event: any) => {
                          editor.select(node.id);
                        }}
                        className="text-violet-700"
                      >
                        {node.type.replace("core.", "")}
                        {" ›"}
                      </button>
                    ))}
                    <span className="ml-auto text-slate-500">
                      {editor.saveStatus.value}
                      {" · Revision "}
                      {editor.record.value?.revision_number}
                    </span>
                    <span className="flex items-center gap-1 rounded-full bg-[#e4f7eb] px-3 py-1 font-bold text-[#138141]">
                      <span className="size-2 rounded-full bg-emerald-500" />
                      {readOnly
                        ? "View only"
                        : editor.record.value?.status === "draft"
                          ? "Autosave on"
                          : "Manual live updates"}
                    </span>
                  </footer>
                  {showSaveComponent ? (
                    <div
                      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
                      onClick={($event: any) => {
                        if ($event.target !== $event.currentTarget) return;
                        bindings.showSaveComponent.value = false;
                      }}
                    >
                      <div className="w-full max-w-md space-y-4 rounded-xl border bg-white p-5 shadow-xl">
                        <h2 className="text-lg font-bold">Save as reusable component</h2>
                        <p className="text-sm text-slate-500">
                          Element IDs are preserved in the library component; new IDs are generated on insert.
                        </p>
                        <label className="block space-y-1 text-sm">
                          <span>Name</span>
                          <Input
                            modelValue={saveForm.name}
                            onUpdateModelValue={($value: any) => {
                              saveForm.name = $value;
                            }}
                          />
                        </label>
                        <label className="block space-y-1 text-sm">
                          <span>Category</span>
                          <select
                            value={saveForm.category ?? ""}
                            onChange={($event: any) => {
                              saveForm.category = $event.target.value;
                            }}
                            className="h-9 w-full rounded-md border bg-white px-3 text-sm"
                          >
                            <option value="section">section</option>
                            <option value="container">container</option>
                            <option value="content_block">content_block</option>
                            <option value="reusable_layout">reusable_layout</option>
                            <option value="custom">custom</option>
                          </select>
                        </label>
                        <label className="block space-y-1 text-sm">
                          <span>Description</span>
                          <textarea
                            value={saveForm.description ?? ""}
                            onChange={($event: any) => {
                              saveForm.description = $event.target.value;
                            }}
                            className="min-h-20 w-full rounded-md border p-3 text-sm"
                          />
                        </label>
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            onClick={($event: any) => {
                              bindings.showSaveComponent.value = false;
                            }}
                          >
                            Cancel
                          </Button>
                          <Button disabled={savingComponent || !saveForm.name} onClick={submitSaveComponent}>
                            {savingComponent ? "Saving…" : "Save component"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </>
              ) : null}
            </div>
          </AppContent>
        </AppShell>
      </>
    );
  };
});
export default Edit;
