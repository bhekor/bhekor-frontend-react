import { Checkbox } from "@/components/ui/checkbox/Checkbox";
import { screen, viewValues, each, Dynamic } from "@/model";
import { Fragment } from "react";
import BackgroundImage from "@/components/builder/editor/settings/BackgroundImage";
import BackgroundLayer from "@/components/builder/editor/settings/BackgroundLayer";
import SchemaDrivenSettings from "@/components/builder/editor/settings/SchemaDrivenSettings";
import StyleField from "@/components/builder/editor/settings/StyleField";
import MediaPicker from "@/components/media/MediaPicker";
import { Button } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Textarea } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import { useDesignSystem } from "@/composables/useDesignSystem";
import { apiData } from "@/lib/api";
import { mediaFileUrl } from "@/lib/media-api";
import { listMenuLocations, listMenus } from "@/lib/navigation-api";
import { notifyApiError } from "@core/notifications/index";
import type { BuilderWidget } from "@/types/builder";
import type { BuilderBinding, BuilderElement, BuilderStyleMap, BuilderViewport } from "@/types/builder-document";
import type { MenuLocationAssignment, NavigationMenu } from "@/types/navigation";
import {
  AlignLeft,
  BookmarkPlus,
  Box,
  ChevronDown,
  Code2,
  Columns2,
  Copy,
  Eye,
  EyeOff,
  GalleryHorizontal,
  Grid2X2,
  Image as ImageIcon,
  Info,
  Layers,
  List,
  MapPin,
  Minus,
  Monitor,
  MousePointer2,
  MoveVertical,
  Music,
  Navigation,
  PanelTop,
  Puzzle,
  Quote,
  Search,
  Smartphone,
  Star,
  Tablet,
  Trash2,
  Type,
  Video,
} from "lucide-react";
import InlineText from "./settings/InlineText";
import type { ContentMediaAssociation } from "@/types/media";
import { derived, field } from "@/model";
import "./SettingsPanel.css";

const SettingsPanel = screen(function SettingsPanelController(ctx) {
  const props = ctx.inputs<{
    isRoot: boolean;
    canSave: boolean;
    tab: "content" | "style" | "advanced";
    element: BuilderElement | null;
    viewport: BuilderViewport;
    disabled?: boolean;
    widgets?: BuilderWidget[];
    resolveStyle: (
      element: BuilderElement,
      group: keyof BuilderStyleMap,
      key: string,
      breakpoint: BuilderViewport,
    ) => { value: unknown; inherited: boolean };
  }>();
  const emit = ctx.emit;
  const pickerOpen = field(false);
  const galleryPickerOpen = field(false);
  const { typographyOptions, refresh } = useDesignSystem();
  void refresh();
  const mediaSelected = derived<ContentMediaAssociation[]>(() => {
    const id = props.element?.settings?.media_id;
    if (typeof id !== "string" || !id) {
      return [];
    }
    return [{ id, role: "attachment", sort_order: 0 }];
  });
  const gallerySelected = derived<ContentMediaAssociation[]>(() => {
    const ids = props.element?.settings?.media_ids;
    if (!Array.isArray(ids)) {
      return [];
    }
    return ids
      .filter((id): id is string => typeof id === "string" && id !== "")
      .map((id, index) => ({ id, role: "attachment", sort_order: index }));
  });
  const listItemsText = derived(() => {
    const items = props.element?.settings?.items;
    if (!Array.isArray(items)) {
      return "";
    }
    return items.map((item) => String(item)).join("\n");
  });
  function styleValue(group: keyof BuilderStyleMap, key: string) {
    if (!props.element) {
      return { value: undefined, inherited: false };
    }
    return props.resolveStyle(props.element, group, key, props.viewport);
  }
  function onStyleChange(group: keyof BuilderStyleMap, key: string, value: string) {
    emit("updateStyle", group, { [key]: value });
  }
  function onMediaConfirm(items: ContentMediaAssociation[]) {
    const item = items[0];
    if (!item) {
      emit("updateSettings", { media_id: null, src: "" });
      return;
    }
    emit("updateSettings", {
      media_id: item.id,
      src: "",
      alt: props.element?.settings?.alt || item.title || "",
    });
  }
  function onGalleryConfirm(items: ContentMediaAssociation[]) {
    emit("updateSettings", {
      media_ids: items.map((item) => item.id),
    });
  }
  function applyTypographyPreset(preset: string) {
    emit("updateSettings", { typography_preset: preset || null });
  }
  function updateListItems(value: string | number) {
    const items = String(value)
      .split("\n")
      .map((line) => line.trimEnd())
      .filter((line, index, all) => !(line === "" && index === all.length - 1));
    emit("updateSettings", { items });
  }
  const selectedWidget = derived(() => {
    if (!props.element || !props.widgets) {
      return null;
    }
    return props.widgets.find((widget) => widget.type === props.element?.type) ?? null;
  });
  const schemaDrivenSchema = derived(() => {
    const schema = selectedWidget.value?.settings_schema;
    return schema && typeof schema === "object" ? (schema as Record<string, unknown>) : {};
  });
  const { canDevelopThemes } = useCmsPermissions();
  const fields: Record<keyof BuilderStyleMap, string[]> = {
    typography: [
      "fontFamily",
      "fontWeight",
      "fontSize",
      "lineHeight",
      "letterSpacing",
      "textAlign",
      "textTransform",
      "color",
    ],
    background: ["color", "image", "size", "position", "repeat"],
    spacing: ["margin", "padding"],
    border: ["color", "width", "style", "radius"],
    sizing: [
      "width",
      "height",
      "minWidth",
      "maxWidth",
      "minHeight",
      "maxHeight",
      "objectFit",
      "objectPosition",
      "aspectRatio",
    ],
    layout: [
      "display",
      "flexDirection",
      "justifyContent",
      "alignItems",
      "gap",
      "columnGap",
      "rowGap",
      "gridTemplateColumns",
    ],
    effects: ["boxShadow", "opacity", "transform", "animation"],
    position: ["position", "top", "right", "bottom", "left", "zIndex"],
  };
  const widgetIcons: Record<string, typeof Type> = {
    heading: Type,
    text: AlignLeft,
    button: MousePointer2,
    container: Box,
    grid: Grid2X2,
    icon: Star,
    image: ImageIcon,
    video: Video,
    audio: Music,
    map: MapPin,
    gallery: GalleryHorizontal,
    alert: Info,
    list: List,
    quote: Quote,
    search: Search,
    embed: Code2,
    template_part: PanelTop,
    navigation: Navigation,
    divider: Minus,
    spacer: MoveVertical,
  };
  const kind = derived(() => props.element?.type.replace(/^core\./, "") ?? "");
  const section = derived(() => kind.value === "container" && props.element?.settings?.tag === "section");
  const name = derived(() =>
    props.isRoot ? "Page" : section.value ? "Section" : (selectedWidget.value?.name ?? kind.value),
  );
  const layout = derived(() => ["container", "grid", "gallery"].includes(kind.value));
  const showText = derived(
    () =>
      !["image", "video", "audio", "map", "gallery", "embed", "divider", "spacer", "icon"].includes(kind.value),
  );
  const labels: Record<string, string> = {
    fontFamily: "Font family",
    fontWeight: "Weight",
    fontSize: "Size",
    textAlign: "Alignment",
    textTransform: "Case",
    color: "Text color",
    gridTemplateColumns: "Tracks",
    justifyContent: "Justify",
    alignItems: "Align",
    flexDirection: "Direction",
    objectPosition: "Position",
    objectFit: "Fit",
    boxShadow: "Shadow",
    zIndex: "Z-index",
  };
  function fieldLabel(group: string, key: string) {
    if (key === "color" && group !== "typography") return "Color";
    if (key === "color" && kind.value === "icon") return "Icon color";
    return (
      labels[key] ?? key.replace(/[A-Z]/g, (c) => " " + c.toLowerCase()).replace(/^./, (c) => c.toUpperCase())
    );
  }
  type Group = keyof BuilderStyleMap;
  const panels = derived(() => {
    const list: { title: string; group: Group; keys: string[]; expanded: boolean }[] = [];
    function add(title: string, group: Group, keys = fields[group], expanded = false) {
      list.push({ title, group, keys, expanded });
    }
    if (props.tab === "advanced") {
      const mode = styleValue("position", "position").value;
      add("Positioning", "position", mode && mode !== "static" ? fields.position : ["position", "zIndex"], true);
      add("Motion & effects", "effects", ["animation", "opacity", "transform"], true);
      return list;
    }
    if (layout.value) {
      const display = styleValue("layout", "display").value ?? (kind.value === "container" ? "block" : "grid");
      const keys = ["display"];
      if (String(display).includes("flex")) keys.push("flexDirection");
      if (String(display).includes("grid")) keys.push("gridTemplateColumns");
      if (/grid|flex/.test(String(display)))
        keys.push("justifyContent", "alignItems", "gap", "columnGap", "rowGap");
      add("Layout", "layout", keys, true);
    }
    if (showText.value)
      add(
        "Typography",
        "typography",
        ["fontFamily", "fontWeight", "fontSize", "lineHeight", "letterSpacing", "textAlign", "textTransform"],
        !layout.value,
      );
    if (showText.value || kind.value === "icon") add("Color", "typography", ["color"], !layout.value);
    const media =
      kind.value === "image" || (kind.value === "video" && props.element?.settings?.provider === "self");
    add(
      "Dimensions",
      "sizing",
      fields.sizing.filter(
        (k) =>
          media ||
          (kind.value === "video" && k === "aspectRatio") ||
          !["objectFit", "objectPosition", "aspectRatio"].includes(k),
      ),
      !showText.value && !layout.value,
    );
    const image = styleValue("background", "image").value;
    add("Background", "background", image && image !== "none" ? fields.background : ["color", "image"]);
    add("Spacing", "spacing", fields.spacing, true);
    add("Border", "border", ["style", "width", "color", "radius"]);
    add("Shadow", "effects", ["boxShadow"]);
    return list;
  });
  const menus = field<NavigationMenu[]>([]);
  const locations = field<MenuLocationAssignment[]>([]);
  if (props.element?.type === "core.navigation") {
    void listMenus({ per_page: 100 })
      .then((r) => (menus.value = r.items))
      .catch(() => {});
    void listMenuLocations()
      .then((r) => (locations.value = r))
      .catch(() => {});
  }
  const posterOpen = field(false);
  const posterSelected = derived<ContentMediaAssociation[]>(() =>
    props.element?.settings?.poster_media_id
      ? [{ id: String(props.element.settings.poster_media_id), role: "attachment", sort_order: 0 }]
      : [],
  );
  const styleGroups = Object.keys(fields) as (keyof BuilderStyleMap)[];
  const hidden = derived(() => styleValue("layout", "display").value === "none");
  const beforeHide = field<Partial<Record<BuilderViewport, string>>>({});
  function toggleVisibility() {
    const display = styleValue("layout", "display");
    if (!hidden.value) {
      beforeHide.value[props.viewport] = display.inherited ? undefined : (display.value as string | undefined);
      onStyleChange("layout", "display", "none");
    } else {
      const previous = beforeHide.value[props.viewport];
      if (previous || display.inherited)
        onStyleChange(
          "layout",
          "display",
          previous ?? (kind.value === "grid" || kind.value === "gallery" ? "grid" : "block"),
        );
      else emit("clearStyle", "layout", "display");
    }
  }
  const css = field("");
  const cssError = field("");
  function applyCss() {
    const changes = [];
    for (const entry of css.value.split(";").filter((line) => line.trim())) {
      const split = entry.indexOf(":");
      const name = entry.slice(0, split).trim();
      const value = entry.slice(split + 1).trim();
      let found = false;
      for (const group of styleGroups) {
        const key = fields[group].find((k) => {
          const prefix = ["background", "border"].includes(group) ? group + "-" : "";
          return prefix + k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()) === name;
        });
        if (key && split > 0 && value) {
          changes.push({ group, key, value });
          found = true;
          break;
        }
      }
      if (!found) {
        cssError.value = "Unsupported declaration: " + entry;
        return;
      }
    }
    for (const change of changes) onStyleChange(change.group, change.key, change.value);
    cssError.value = "";
    css.value = "";
  }
  const source = field("content.current");
  const path = field("");
  const target = field("");
  const bindable = derived(() =>
    Object.keys(props.element?.settings ?? {}).filter(
      (key) =>
        typeof props.element?.settings?.[key] === "string" &&
        ![
          "markup",
          "approval",
          "media_id",
          "menu_id",
          "content_id",
          "poster_media_id",
          "typography_preset",
          "tag",
        ].includes(key),
    ),
  );
  function bind() {
    if (!target.value || !path.value) return;
    emit("binding", target.value, {
      source: source.value,
      path: path.value,
      fallback: String(props.element?.settings?.[target.value] ?? ""),
    });
    path.value = "";
  }
  const markup = field(String(props.element?.settings?.markup ?? ""));
  async function approve() {
    const id = props.element?.id;
    const value = markup.value.trim();
    try {
      const { data } = await apiData<{ approval: string }>("/api/v1/builder/approve-embed", {
        method: "POST",
        body: JSON.stringify({ markup: value }),
      });
      if (props.element?.id === id && !props.disabled)
        emit("updateSettings", { markup: value, approval: data.approval });
    } catch (err) {
      notifyApiError(err, { fallback: "Could not approve embed." });
    }
  }
  const bindings = {
    props,
    emit,
    pickerOpen,
    galleryPickerOpen,
    typographyOptions,
    refresh,
    mediaSelected,
    gallerySelected,
    listItemsText,
    selectedWidget,
    schemaDrivenSchema,
    canDevelopThemes,
    fields,
    widgetIcons,
    kind,
    section,
    name,
    layout,
    showText,
    labels,
    panels,
    menus,
    locations,
    posterOpen,
    posterSelected,
    styleGroups,
    hidden,
    beforeHide,
    css,
    cssError,
    source,
    path,
    target,
    bindable,
    markup,
  };
  return ($slots) => {
    const {
      props,
      emit,
      pickerOpen,
      galleryPickerOpen,
      typographyOptions,
      refresh,
      mediaSelected,
      gallerySelected,
      listItemsText,
      selectedWidget,
      schemaDrivenSchema,
      canDevelopThemes,
      fields,
      widgetIcons,
      kind,
      section,
      name,
      layout,
      showText,
      labels,
      panels,
      menus,
      locations,
      posterOpen,
      posterSelected,
      styleGroups,
      hidden,
      beforeHide,
      css,
      cssError,
      source,
      path,
      target,
      bindable,
      markup,
    } = viewValues(bindings);
    const { isRoot, canSave, tab, element, viewport, disabled, widgets, resolveStyle } = props;
    return (
      <>
        <div data-s045010f3e="" className="inspector">
          {!element ? (
            <div data-s045010f3e="" className="p-6 text-center text-xs text-slate-500">
              Select an element on the canvas to edit it.
            </div>
          ) : (
            <>
              <header data-s045010f3e="" className="selection">
                <span data-s045010f3e="" className="widget-icon">
                  <Dynamic as={isRoot ? Layers : section ? Columns2 : (widgetIcons[kind] ?? Puzzle)} />
                </span>
                <strong data-s045010f3e="" className="min-w-0 flex-1 truncate" title={name}>
                  {name}
                </strong>
                {tab !== "content" ? (
                  <span data-s045010f3e="" className="device" title={"Editing " + viewport}>
                    <Dynamic as={{ desktop: Monitor, tablet: Tablet, mobile: Smartphone }[viewport]} />
                  </span>
                ) : null}
                {!disabled ? (
                  <>
                    {canSave ? (
                      <button
                        data-s045010f3e=""
                        title="Save as reusable component"
                        aria-label="Save as reusable component"
                        onClick={($event: any) => {
                          emit("saveComponent");
                        }}
                      >
                        <BookmarkPlus />
                      </button>
                    ) : null}
                    {!isRoot ? (
                      <>
                        <button
                          data-s045010f3e=""
                          title="Duplicate"
                          aria-label="Duplicate"
                          onClick={($event: any) => {
                            emit("duplicate");
                          }}
                        >
                          <Copy />
                        </button>
                        <button
                          data-s045010f3e=""
                          className="delete"
                          title="Delete"
                          aria-label="Delete"
                          onClick={($event: any) => {
                            emit("remove");
                          }}
                        >
                          <Trash2 />
                        </button>
                      </>
                    ) : null}
                  </>
                ) : null}
              </header>
              <div data-s045010f3e="" key={tab} className="panel-body">
                {tab !== "content" ? (
                  <>
                    {each(panels, (panel, __index) => (
                      <details data-s045010f3e="" key={panel.title} open={panel.expanded}>
                        <summary data-s045010f3e="">
                          <ChevronDown />
                          {panel.title}
                        </summary>
                        <div data-s045010f3e="" className="controls">
                          {each(panel.keys, (key, __index) => (
                            <Fragment key={viewport + key}>
                              {panel.group === "background" && key === "image" ? (
                                <BackgroundImage
                                  {...styleValue("background", "image")}
                                  viewport={viewport}
                                  disabled={disabled}
                                  onChange={(image: any) => emit("updateStyle", "background", { image })}
                                  onClear={($event: any) => {
                                    emit("clearStyle", "background", "image");
                                  }}
                                />
                              ) : (
                                <StyleField
                                  {...styleValue(panel.group, key)}
                                  group={panel.group}
                                  styleKey={key}
                                  label={fieldLabel(panel.group, key)}
                                  videoSize={kind === "video" && panel.group === "sizing"}
                                  viewport={viewport}
                                  disabled={disabled}
                                  onChange={onStyleChange}
                                  onClear={(g: any, k: any) => emit("clearStyle", g, k)}
                                />
                              )}
                            </Fragment>
                          ))}
                          {panel.group === "background" ? (
                            <>
                              {each(["gradient", "overlay"] as const, (layer, __index) => (
                                <BackgroundLayer
                                  {...styleValue("background", layer)}
                                  key={viewport + layer}
                                  layer={layer}
                                  viewport={viewport}
                                  disabled={disabled}
                                  onChange={(value: any) => emit("updateStyle", "background", { [layer]: value })}
                                  onClear={($event: any) => {
                                    emit("clearStyle", "background", layer);
                                  }}
                                />
                              ))}
                            </>
                          ) : null}
                          {kind === "video" && panel.group === "sizing" ? (
                            <p data-s045010f3e="" className="help">
                              {
                                " 100% fills the parent container. Reset height to let the aspect ratio determine it. "
                              }
                            </p>
                          ) : null}
                        </div>
                      </details>
                    ))}
                    {tab === "advanced" ? (
                      <>
                        <details data-s045010f3e="" open>
                          <summary data-s045010f3e="">
                            <ChevronDown />
                            Responsive visibility
                          </summary>
                          <div data-s045010f3e="" className="controls">
                            <StyleField
                              {...styleValue("layout", "display")}
                              group="layout"
                              styleKey="display"
                              label="Display"
                              viewport={viewport}
                              disabled={disabled}
                              onChange={onStyleChange}
                              onClear={(g: any, k: any) => emit("clearStyle", g, k)}
                            />
                            <button
                              data-s045010f3e=""
                              className="visibility"
                              disabled={disabled}
                              onClick={toggleVisibility}
                            >
                              <Dynamic as={hidden ? Eye : EyeOff} className="size-4" /> {hidden ? "Show" : "Hide"}
                              {" on "}
                              {viewport}
                            </button>
                            <p data-s045010f3e="" className="help">
                              {viewport === "mobile"
                                ? "Changes apply to mobile only."
                                : "Smaller screens inherit this setting unless overridden."}
                            </p>
                          </div>
                        </details>
                        <details data-s045010f3e="">
                          <summary data-s045010f3e="">
                            <ChevronDown />
                            Custom CSS
                          </summary>
                          <div data-s045010f3e="" className="controls">
                            <Textarea
                              modelValue={css}
                              onUpdateModelValue={($value: any) => {
                                bindings.css.value = $value;
                              }}
                              aria-label="CSS declarations"
                              className="min-h-28 font-mono"
                              placeholder="color: #6438dd; padding: 20px;"
                              disabled={disabled}
                            />
                            <p data-s045010f3e="" className="help">
                              {"Enter supported CSS declarations for this element on "}
                              {viewport}.
                            </p>
                            {cssError ? (
                              <p data-s045010f3e="" className="text-xs text-red-600">
                                {cssError}
                              </p>
                            ) : null}
                            <Button disabled={disabled || !css.trim()} size="sm" onClick={applyCss}>
                              Apply CSS
                            </Button>
                          </div>
                        </details>
                      </>
                    ) : null}
                  </>
                ) : (
                  <>
                    <details data-s045010f3e="" open>
                      <summary data-s045010f3e="">
                        <ChevronDown />
                        {layout
                          ? "Structure"
                          : kind === "image" || kind === "video" || kind === "audio"
                            ? "Media"
                            : "Content"}
                      </summary>
                      <div data-s045010f3e="" className="controls content">
                        {element.type === "core.embed" ? (
                          <section data-s045010f3e="" className="space-y-2">
                            {canDevelopThemes ? (
                              <>
                                <Label>Sandboxed HTML and JavaScript</Label>
                                <Textarea
                                  modelValue={markup}
                                  onUpdateModelValue={($value: any) => {
                                    bindings.markup.value = $value;
                                  }}
                                  className="min-h-48 font-mono"
                                  disabled={disabled}
                                />
                                <Button disabled={disabled || !markup.trim()} onClick={approve}>
                                  Approve and apply
                                </Button>
                              </>
                            ) : (
                              <p data-s045010f3e="">Theme developer access required.</p>
                            )}
                          </section>
                        ) : element.type === "core.audio" || element.type === "core.map" ? (
                          <section data-s045010f3e="">
                            <Label>{element.type === "core.map" ? "Map address" : "Audio URL"}</Label>
                            <Input
                              disabled={disabled}
                              modelValue={String(
                                element.settings?.[element.type === "core.map" ? "address" : "src"] ?? "",
                              )}
                              onUpdateModelValue={($event: any) => {
                                emit("updateSettings", {
                                  [element.type === "core.map" ? "address" : "src"]: $event,
                                });
                              }}
                            />
                          </section>
                        ) : element.type === "core.container" ? (
                          <section data-s045010f3e="" className="space-y-3">
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">HTML tag</Label>
                              <select
                                data-s045010f3e=""
                                aria-label="HTML tag"
                                className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                disabled={disabled}
                                value={String(element.settings?.tag ?? "div")}
                                onChange={($event: any) => {
                                  emit("updateSettings", { tag: ($event.target as HTMLSelectElement).value });
                                }}
                              >
                                {each(
                                  ["div", "section", "article", "aside", "header", "footer", "main", "nav"],
                                  (tag, __index) => (
                                    <option data-s045010f3e="" key={tag} value={tag}>
                                      {tag}
                                    </option>
                                  ),
                                )}
                              </select>
                            </div>
                          </section>
                        ) : element.type === "core.grid" ? (
                          <section data-s045010f3e="" className="space-y-3">
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Columns</Label>
                              <Input
                                aria-label="Columns"
                                className="h-8"
                                type="number"
                                min="1"
                                max="12"
                                modelValue={Number(element.settings?.columns ?? 3)}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { columns: Number($event) || 1 });
                                }}
                              />
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Tablet columns</Label>
                              <Input
                                aria-label="Tablet columns"
                                className="h-8"
                                type="number"
                                min="1"
                                max="12"
                                modelValue={Number(element.settings?.tablet_columns ?? 2)}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { tablet_columns: Number($event) || 1 });
                                }}
                              />
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Mobile columns</Label>
                              <Input
                                aria-label="Mobile columns"
                                className="h-8"
                                type="number"
                                min="1"
                                max="12"
                                modelValue={Number(element.settings?.mobile_columns ?? 1)}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { mobile_columns: Number($event) || 1 });
                                }}
                              />
                            </div>
                          </section>
                        ) : element.type === "core.spacer" ? (
                          <section data-s045010f3e="">
                            <StyleField
                              label="Height"
                              group="sizing"
                              styleKey="height"
                              value={styleValue("sizing", "height").value ?? element.settings?.height ?? "32px"}
                              disabled={disabled}
                              viewport={viewport}
                              onChange={onStyleChange}
                              onClear={(g: any, k: any) => emit("clearStyle", g, k)}
                            />
                          </section>
                        ) : element.type === "core.divider" ? (
                          <section data-s045010f3e="" className="space-y-3">
                            {each(["style", "width", "color"], (key, __index) => (
                              <StyleField
                                key={key}
                                group="border"
                                styleKey={key}
                                label={key === "width" ? "Thickness" : key === "style" ? "Line style" : "Color"}
                                value={
                                  styleValue("border", key).value ??
                                  element.settings?.[key === "width" ? "thickness" : key]
                                }
                                viewport={viewport}
                                disabled={disabled}
                                onChange={onStyleChange}
                                onClear={(g: any, k: any) => emit("clearStyle", g, k)}
                              />
                            ))}
                          </section>
                        ) : element.type === "core.heading" ? (
                          <section data-s045010f3e="" className="space-y-3">
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Text</Label>
                              <Input
                                aria-label="Text"
                                className="h-8"
                                modelValue={String(element.settings?.text ?? "")}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { text: String($event) });
                                }}
                              />
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Heading level</Label>
                              <select
                                data-s045010f3e=""
                                aria-label="Heading level"
                                className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                disabled={disabled}
                                value={Number(element.settings?.level ?? 2)}
                                onChange={($event: any) => {
                                  emit("updateSettings", {
                                    level: Number(($event.target as HTMLSelectElement).value),
                                  });
                                }}
                              >
                                {each([1, 2, 3, 4, 5, 6], (level, __index) => (
                                  <option data-s045010f3e="" key={level} value={level}>
                                    H{level}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Typography preset</Label>
                              <select
                                data-s045010f3e=""
                                aria-label="Typography preset"
                                className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                disabled={disabled}
                                value={String(element.settings?.typography_preset ?? "")}
                                onChange={($event: any) => {
                                  applyTypographyPreset(($event.target as HTMLSelectElement).value);
                                }}
                              >
                                <option data-s045010f3e="" value="">
                                  None
                                </option>
                                {each(
                                  typographyOptions().filter((o) =>
                                    /^typography\.(h[1-6]|body|small)$/.test(o.path),
                                  ),
                                  (opt, __index) => (
                                    <option
                                      data-s045010f3e=""
                                      key={opt.path}
                                      value={opt.path.replace("typography.", "")}
                                    >
                                      {opt.label}
                                    </option>
                                  ),
                                )}
                              </select>
                            </div>
                          </section>
                        ) : element.type === "core.text" ? (
                          <section data-s045010f3e="" className="space-y-3">
                            <div data-s045010f3e="" className="space-y-1">
                              <InlineText
                                text={String(element.settings?.text ?? "")}
                                inlines={element.settings?.inlines}
                                disabled={disabled}
                                onUpdate={($event: any) => {
                                  emit("updateSettings", $event);
                                }}
                              />
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Typography preset</Label>
                              <select
                                data-s045010f3e=""
                                aria-label="Typography preset"
                                className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                disabled={disabled}
                                value={String(element.settings?.typography_preset ?? "")}
                                onChange={($event: any) => {
                                  applyTypographyPreset(($event.target as HTMLSelectElement).value);
                                }}
                              >
                                <option data-s045010f3e="" value="">
                                  None
                                </option>
                                <option data-s045010f3e="" value="body">
                                  Body
                                </option>
                                <option data-s045010f3e="" value="small">
                                  Small
                                </option>
                              </select>
                            </div>
                          </section>
                        ) : element.type === "core.image" ? (
                          <section data-s045010f3e="" className="space-y-3">
                            <div data-s045010f3e="" className="space-y-2">
                              <Label className="text-xs">Media</Label>
                              <button
                                data-s045010f3e=""
                                className="media-tile"
                                disabled={disabled}
                                onClick={($event: any) => {
                                  bindings.pickerOpen.value = true;
                                }}
                                aria-label="Choose image"
                              >
                                {element.settings?.media_id ? (
                                  <img
                                    data-s045010f3e=""
                                    src={mediaFileUrl(String(element.settings.media_id))}
                                    alt="Selected image"
                                  />
                                ) : (
                                  <>
                                    <ImageIcon className="size-6" />
                                    Choose from library
                                  </>
                                )}
                              </button>
                              {element.settings?.media_id ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={disabled}
                                  onClick={($event: any) => {
                                    bindings.pickerOpen.value = true;
                                  }}
                                >
                                  {element.settings?.media_id ? "Replace image" : "Choose image"}
                                </Button>
                              ) : null}
                              {element.settings?.media_id ? (
                                <button
                                  data-s045010f3e=""
                                  disabled={disabled}
                                  className="ml-3 text-xs text-red-600"
                                  onClick={($event: any) => {
                                    onMediaConfirm([]);
                                  }}
                                >
                                  {" Remove "}
                                </button>
                              ) : null}
                              <MediaPicker
                                open={pickerOpen}
                                multiple={false}
                                selected={mediaSelected}
                                onUpdateOpen={($event: any) => {
                                  bindings.pickerOpen.value = $event;
                                }}
                                onConfirm={onMediaConfirm}
                              />
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Source URL (optional)</Label>
                              <Input
                                aria-label="Source URL (optional)"
                                className="h-8"
                                modelValue={String(element.settings?.src ?? "")}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { src: String($event), media_id: null });
                                }}
                              />
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Alt text</Label>
                              <Input
                                aria-label="Alt text"
                                className="h-8"
                                modelValue={String(element.settings?.alt ?? "")}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { alt: String($event) });
                                }}
                              />
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Caption</Label>
                              <Input
                                aria-label="Caption"
                                className="h-8"
                                modelValue={String(element.settings?.caption ?? "")}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { caption: String($event) });
                                }}
                              />
                            </div>
                          </section>
                        ) : element.type === "core.navigation" ? (
                          <section data-s045010f3e="" className="space-y-3">
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Menu location</Label>
                              <select
                                data-s045010f3e=""
                                aria-label="Menu location"
                                className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                disabled={disabled}
                                value={String(element.settings?.location ?? "primary")}
                                onChange={($event: any) => {
                                  emit("updateSettings", { location: ($event.target as HTMLSelectElement).value });
                                }}
                              >
                                {each(
                                  locations.filter(
                                    (l) => !["primary", "footer", "mobile", "secondary"].includes(l.key),
                                  ),
                                  (location, __index) => (
                                    <option data-s045010f3e="" key={location.key} value={location.key}>
                                      {location.label}
                                    </option>
                                  ),
                                )}
                                <option data-s045010f3e="" value="primary">
                                  Primary
                                </option>
                                <option data-s045010f3e="" value="footer">
                                  Footer
                                </option>
                                <option data-s045010f3e="" value="mobile">
                                  Mobile
                                </option>
                                <option data-s045010f3e="" value="secondary">
                                  Secondary
                                </option>
                              </select>
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label>Menu override</Label>
                              <select
                                data-s045010f3e=""
                                aria-label="Menu override"
                                disabled={disabled}
                                value={String(element.settings?.menu_id ?? "")}
                                onChange={($event: any) => {
                                  emit("updateSettings", {
                                    menu_id: ($event.target as HTMLSelectElement).value || null,
                                  });
                                }}
                              >
                                <option data-s045010f3e="" value="">
                                  Use assigned menu
                                </option>
                                {element.settings?.menu_id &&
                                !menus.some((menu) => menu.id === element?.settings?.menu_id) ? (
                                  <option data-s045010f3e="" value={String(element.settings.menu_id)}>
                                    {" Current menu "}
                                  </option>
                                ) : null}
                                {each(menus, (menu, __index) => (
                                  <option data-s045010f3e="" key={menu.id} value={menu.id}>
                                    {menu.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Orientation</Label>
                              <select
                                data-s045010f3e=""
                                aria-label="Orientation"
                                className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                disabled={disabled}
                                value={String(element.settings?.orientation ?? "horizontal")}
                                onChange={($event: any) => {
                                  emit("updateSettings", {
                                    orientation: ($event.target as HTMLSelectElement).value,
                                  });
                                }}
                              >
                                <option data-s045010f3e="" value="horizontal">
                                  Horizontal
                                </option>
                                <option data-s045010f3e="" value="vertical">
                                  Vertical
                                </option>
                              </select>
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Alignment</Label>
                              <select
                                data-s045010f3e=""
                                aria-label="Alignment"
                                className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                disabled={disabled}
                                value={String(element.settings?.align ?? "start")}
                                onChange={($event: any) => {
                                  emit("updateSettings", { align: ($event.target as HTMLSelectElement).value });
                                }}
                              >
                                <option data-s045010f3e="" value="start">
                                  Start
                                </option>
                                <option data-s045010f3e="" value="center">
                                  Center
                                </option>
                                <option data-s045010f3e="" value="end">
                                  End
                                </option>
                              </select>
                            </div>
                            <label data-s045010f3e="" className="flex items-center gap-2 text-xs">
                              <Checkbox
                                data-s045010f3e=""
                                checked={element.settings?.show_dropdowns !== false}
                                disabled={disabled}
                                onChange={($event: any) => {
                                  emit("updateSettings", {
                                    show_dropdowns: ($event.target as HTMLInputElement).checked,
                                  });
                                }}
                              />
                              {" Show nested submenus "}
                            </label>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Accessible label</Label>
                              <Input
                                aria-label="Accessible label"
                                className="h-8"
                                modelValue={String(element.settings?.aria_label ?? "")}
                                disabled={disabled}
                                placeholder="Primary navigation"
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { aria_label: String($event) });
                                }}
                              />
                            </div>
                          </section>
                        ) : element.type === "core.button" ? (
                          <section data-s045010f3e="" className="space-y-3">
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Label</Label>
                              <Input
                                aria-label="Label"
                                className="h-8"
                                modelValue={String(element.settings?.label ?? "")}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { label: String($event) });
                                }}
                              />
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">URL</Label>
                              <Input
                                aria-label="URL"
                                className="h-8"
                                modelValue={String(element.settings?.href ?? "")}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { href: String($event) });
                                }}
                              />
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Open link in</Label>
                              <select
                                data-s045010f3e=""
                                aria-label="Open link in"
                                className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                disabled={disabled}
                                value={String(element.settings?.target ?? "_self")}
                                onChange={($event: any) => {
                                  emit("updateSettings", { target: ($event.target as HTMLSelectElement).value });
                                }}
                              >
                                <option data-s045010f3e="" value="_self">
                                  Same tab
                                </option>
                                <option data-s045010f3e="" value="_blank">
                                  New tab
                                </option>
                              </select>
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Variant</Label>
                              <select
                                data-s045010f3e=""
                                aria-label="Variant"
                                className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                disabled={disabled}
                                value={String(element.settings?.variant ?? "primary")}
                                onChange={($event: any) => {
                                  emit("updateSettings", { variant: ($event.target as HTMLSelectElement).value });
                                }}
                              >
                                {each(["primary", "secondary", "outline", "text"], (variant, __index) => (
                                  <option data-s045010f3e="" key={variant} value={variant}>
                                    {variant.charAt(0).toUpperCase() + variant.slice(1)}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Size</Label>
                              <select
                                data-s045010f3e=""
                                aria-label="Size"
                                className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                disabled={disabled}
                                value={String(element.settings?.size ?? "md")}
                                onChange={($event: any) => {
                                  emit("updateSettings", { size: ($event.target as HTMLSelectElement).value });
                                }}
                              >
                                {each(["sm", "md", "lg"], (size, __index) => (
                                  <option data-s045010f3e="" key={size} value={size}>
                                    {size === "sm" ? "Small" : size === "md" ? "Medium" : "Large"}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Alignment</Label>
                              <select
                                data-s045010f3e=""
                                aria-label="Alignment"
                                className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                disabled={disabled}
                                value={String(element.settings?.align ?? "left")}
                                onChange={($event: any) => {
                                  emit("updateSettings", { align: ($event.target as HTMLSelectElement).value });
                                }}
                              >
                                {each(["left", "center", "right"], (align, __index) => (
                                  <option data-s045010f3e="" key={align} value={align}>
                                    {align.charAt(0).toUpperCase() + align.slice(1)}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </section>
                        ) : element.type === "core.icon" ? (
                          <section data-s045010f3e="" className="space-y-3">
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Icon</Label>
                              <select
                                data-s045010f3e=""
                                aria-label="Icon"
                                className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                disabled={disabled}
                                value={String(element.settings?.name ?? "star")}
                                onChange={($event: any) => {
                                  emit("updateSettings", { name: ($event.target as HTMLSelectElement).value });
                                }}
                              >
                                {each(
                                  [
                                    "check",
                                    "close",
                                    "info",
                                    "warning",
                                    "star",
                                    "heart",
                                    "mail",
                                    "phone",
                                    "map",
                                    "arrow-right",
                                  ],
                                  (name, __index) => (
                                    <option data-s045010f3e="" key={name} value={name}>
                                      {name}
                                    </option>
                                  ),
                                )}
                              </select>
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Accessible label</Label>
                              <Input
                                aria-label="Accessible label"
                                className="h-8"
                                modelValue={String(element.settings?.label ?? "")}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { label: String($event) });
                                }}
                              />
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Size</Label>
                              <Input
                                aria-label="Size"
                                className="h-8"
                                modelValue={String(element.settings?.size ?? "24px")}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { size: String($event) });
                                }}
                              />
                            </div>
                          </section>
                        ) : element.type === "core.gallery" ? (
                          <section data-s045010f3e="" className="space-y-3">
                            <div data-s045010f3e="" className="space-y-2">
                              <Label className="text-xs">Images</Label>
                              <div data-s045010f3e="" className="grid grid-cols-3 gap-1">
                                {each(gallerySelected, (item, __index) => (
                                  <img
                                    data-s045010f3e=""
                                    key={item.id}
                                    className="aspect-square w-full rounded-md object-cover"
                                    src={mediaFileUrl(item.id)}
                                    alt="Gallery image"
                                    loading="lazy"
                                  />
                                ))}
                              </div>
                              <p data-s045010f3e="" className="help">
                                {gallerySelected.length}
                                {" selected"}
                              </p>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={disabled}
                                onClick={($event: any) => {
                                  bindings.galleryPickerOpen.value = true;
                                }}
                              >
                                {gallerySelected.length ? "Edit gallery" : "Choose images"}
                              </Button>
                              <MediaPicker
                                open={galleryPickerOpen}
                                multiple
                                selected={gallerySelected}
                                onUpdateOpen={($event: any) => {
                                  bindings.galleryPickerOpen.value = $event;
                                }}
                                onConfirm={onGalleryConfirm}
                              />
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Columns</Label>
                              <Input
                                aria-label="Columns"
                                className="h-8"
                                type="number"
                                min="1"
                                max="6"
                                modelValue={Number(element.settings?.columns ?? 3)}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { columns: Number($event) || 1 });
                                }}
                              />
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label>Tablet columns</Label>
                              <Input
                                type="number"
                                min="1"
                                max="12"
                                disabled={disabled}
                                modelValue={Number(element.settings?.tablet_columns ?? 2)}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { tablet_columns: Number($event) || 1 });
                                }}
                              />
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label>Mobile columns</Label>
                              <Input
                                type="number"
                                min="1"
                                max="12"
                                disabled={disabled}
                                modelValue={Number(element.settings?.mobile_columns ?? 1)}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { mobile_columns: Number($event) || 1 });
                                }}
                              />
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label>Object fit</Label>
                              <select
                                data-s045010f3e=""
                                className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                disabled={disabled}
                                value={String(element.settings?.object_fit ?? "cover")}
                                onChange={($event: any) => {
                                  emit("updateSettings", {
                                    object_fit: ($event.target as HTMLSelectElement).value,
                                  });
                                }}
                              >
                                {each(["cover", "contain", "fill", "none"], (fit, __index) => (
                                  <option data-s045010f3e="" key={fit} value={fit}>
                                    {fit}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Aspect ratio</Label>
                              <Input
                                aria-label="Aspect ratio"
                                className="h-8"
                                modelValue={String(element.settings?.aspect_ratio ?? "1 / 1")}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { aspect_ratio: String($event) });
                                }}
                              />
                            </div>
                          </section>
                        ) : element.type === "core.video" ? (
                          <section data-s045010f3e="" className="space-y-3">
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Provider</Label>
                              <select
                                data-s045010f3e=""
                                aria-label="Provider"
                                className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                disabled={disabled}
                                value={String(element.settings?.provider ?? "youtube")}
                                onChange={($event: any) => {
                                  emit("updateSettings", { provider: ($event.target as HTMLSelectElement).value });
                                }}
                              >
                                <option data-s045010f3e="" value="youtube">
                                  YouTube
                                </option>
                                <option data-s045010f3e="" value="vimeo">
                                  Vimeo
                                </option>
                                <option data-s045010f3e="" value="self">
                                  Self-hosted URL
                                </option>
                              </select>
                            </div>
                            {element.settings?.provider === "self" ? (
                              <div data-s045010f3e="" className="space-y-1">
                                <Label>Poster image</Label>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={disabled}
                                  onClick={($event: any) => {
                                    bindings.posterOpen.value = true;
                                  }}
                                >
                                  {posterSelected.length ? "Replace poster" : "Choose poster"}
                                </Button>
                                {posterSelected.length ? (
                                  <button
                                    data-s045010f3e=""
                                    className="ml-2 text-xs text-red-600"
                                    disabled={disabled}
                                    onClick={($event: any) => {
                                      emit("updateSettings", { poster_media_id: null });
                                    }}
                                  >
                                    {" Remove "}
                                  </button>
                                ) : null}
                                <MediaPicker
                                  open={posterOpen}
                                  multiple={false}
                                  selected={posterSelected}
                                  onUpdateOpen={($event: any) => {
                                    bindings.posterOpen.value = $event;
                                  }}
                                  onConfirm={(items: any) =>
                                    emit("updateSettings", { poster_media_id: items[0]?.id ?? null })
                                  }
                                />
                                <Label>Video URL</Label>
                                <Input
                                  className="h-8"
                                  modelValue={String(element.settings?.src ?? "")}
                                  disabled={disabled}
                                  onUpdateModelValue={($event: any) => {
                                    emit("updateSettings", { src: String($event) });
                                  }}
                                />
                              </div>
                            ) : (
                              <div data-s045010f3e="" className="space-y-1">
                                <Label className="text-xs">Video ID</Label>
                                <Input
                                  aria-label="Video ID"
                                  className="h-8"
                                  modelValue={String(element.settings?.video_id ?? "")}
                                  disabled={disabled}
                                  onUpdateModelValue={($event: any) => {
                                    emit("updateSettings", { video_id: String($event) });
                                  }}
                                />
                              </div>
                            )}
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Title</Label>
                              <Input
                                aria-label="Title"
                                className="h-8"
                                modelValue={String(element.settings?.title ?? "")}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { title: String($event) });
                                }}
                              />
                            </div>
                          </section>
                        ) : element.type === "core.alert" ? (
                          <section data-s045010f3e="" className="space-y-3">
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Type</Label>
                              <select
                                data-s045010f3e=""
                                aria-label="Type"
                                className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                disabled={disabled}
                                value={String(element.settings?.type ?? "info")}
                                onChange={($event: any) => {
                                  emit("updateSettings", { type: ($event.target as HTMLSelectElement).value });
                                }}
                              >
                                {each(["info", "success", "warning", "danger"], (t, __index) => (
                                  <option data-s045010f3e="" key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Title</Label>
                              <Input
                                aria-label="Title"
                                className="h-8"
                                modelValue={String(element.settings?.title ?? "")}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { title: String($event) });
                                }}
                              />
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Message</Label>
                              <Textarea
                                aria-label="Message"
                                rows={3}
                                modelValue={String(element.settings?.message ?? "")}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { message: String($event) });
                                }}
                              />
                            </div>
                            <label data-s045010f3e="" className="flex items-center gap-2 text-xs">
                              <Checkbox
                                data-s045010f3e=""
                                checked={Boolean(element.settings?.dismissible)}
                                disabled={disabled}
                                onChange={($event: any) => {
                                  emit("updateSettings", {
                                    dismissible: ($event.target as HTMLInputElement).checked,
                                  });
                                }}
                              />
                              {" Show close icon "}
                            </label>
                          </section>
                        ) : element.type === "core.list" ? (
                          <section data-s045010f3e="" className="space-y-3">
                            <label data-s045010f3e="" className="flex items-center gap-2 text-xs">
                              <Checkbox
                                data-s045010f3e=""
                                checked={Boolean(element.settings?.ordered)}
                                disabled={disabled}
                                onChange={($event: any) => {
                                  emit("updateSettings", { ordered: ($event.target as HTMLInputElement).checked });
                                }}
                              />
                              {" Ordered list "}
                            </label>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Items (one per line)</Label>
                              <Textarea
                                aria-label="Items (one per line)"
                                rows={6}
                                modelValue={listItemsText}
                                disabled={disabled}
                                onUpdateModelValue={updateListItems}
                              />
                            </div>
                          </section>
                        ) : element.type === "core.quote" ? (
                          <section data-s045010f3e="" className="space-y-3">
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Quote</Label>
                              <Textarea
                                aria-label="Quote"
                                rows={4}
                                modelValue={String(element.settings?.text ?? "")}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { text: String($event) });
                                }}
                              />
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Attribution</Label>
                              <Input
                                aria-label="Attribution"
                                className="h-8"
                                modelValue={String(element.settings?.attribution ?? "")}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { attribution: String($event) });
                                }}
                              />
                            </div>
                            <div data-s045010f3e="" className="space-y-1">
                              <Label className="text-xs">Citation URL</Label>
                              <Input
                                aria-label="Citation URL"
                                className="h-8"
                                modelValue={String(element.settings?.cite ?? "")}
                                disabled={disabled}
                                onUpdateModelValue={($event: any) => {
                                  emit("updateSettings", { cite: String($event) });
                                }}
                              />
                            </div>
                          </section>
                        ) : kind === "template_part" ? (
                          <section data-s045010f3e="" className="space-y-2">
                            <Label>Template part key</Label>
                            <Input
                              aria-label="Template part key"
                              disabled={disabled}
                              placeholder="e.g. site_header"
                              modelValue={String(element.settings?.key ?? "")}
                              onUpdateModelValue={($event: any) => {
                                emit("updateSettings", { key: String($event) });
                              }}
                            />
                            <p data-s045010f3e="" className="help">
                              Use the key of a Builder template part declared by your theme.
                            </p>
                          </section>
                        ) : selectedWidget ? (
                          <section data-s045010f3e="" className="space-y-3">
                            {selectedWidget.package_key ? (
                              <p data-s045010f3e="" className="text-[11px] text-muted-foreground">
                                {" Package "}
                                {selectedWidget.package_key}{" "}
                                {selectedWidget.package_version ? (
                                  <span data-s045010f3e="">
                                    {" · v"}
                                    {selectedWidget.package_version}
                                  </span>
                                ) : null}
                              </p>
                            ) : null}
                            <SchemaDrivenSettings
                              schema={schemaDrivenSchema}
                              settings={(element.settings as Record<string, unknown>) || {}}
                              disabled={disabled}
                              onUpdateSettings={(patch: any) => emit("updateSettings", patch)}
                            />
                          </section>
                        ) : (
                          <section data-s045010f3e="" className="space-y-2 text-sm text-muted-foreground">
                            {!selectedWidget ? (
                              <p
                                data-s045010f3e=""
                                className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1.5 text-amber-900 dark:text-amber-100"
                              >
                                {" Widget type "}
                                <strong data-s045010f3e="">{element.type}</strong>
                                {
                                  " is not registered. The document is preserved; publish/render will use the unavailable-widget fallback. "
                                }
                              </p>
                            ) : (
                              <p data-s045010f3e="">
                                {"No dedicated settings UI for "}
                                {element.type}. Structure editing is still available.
                              </p>
                            )}
                          </section>
                        )}
                      </div>
                    </details>
                    {bindable.length || Object.keys(element.bindings ?? {}).length ? (
                      <details data-s045010f3e="">
                        <summary data-s045010f3e="">
                          <ChevronDown />
                          Dynamic content
                        </summary>
                        <div data-s045010f3e="" className="controls content">
                          {each(element.bindings, (binding, key) => (
                            <div data-s045010f3e="" key={key}>
                              {key}
                              {" ← "}
                              {binding.source}.{binding.path}{" "}
                              <button
                                data-s045010f3e=""
                                disabled={disabled}
                                onClick={($event: any) => {
                                  emit("binding", String(key));
                                }}
                              >
                                Remove
                              </button>
                            </div>
                          ))}
                          <select
                            data-s045010f3e=""
                            value={target ?? ""}
                            onChange={($event: any) => {
                              bindings.target.value = $event.target.value;
                            }}
                            className="w-full rounded border p-2"
                          >
                            <option data-s045010f3e="" value="">
                              Choose field
                            </option>
                            {each(bindable, (key, __index) => (
                              <option data-s045010f3e="" key={key}>
                                {key}
                              </option>
                            ))}
                          </select>
                          <select
                            data-s045010f3e=""
                            value={source ?? ""}
                            onChange={($event: any) => {
                              bindings.source.value = $event.target.value;
                            }}
                            className="w-full rounded border p-2"
                          >
                            {each(
                              [
                                "content.current",
                                "content.field",
                                "content.taxonomy",
                                "website.setting",
                                "media.item",
                                "navigation.menu",
                              ],
                              (item, __index) => (
                                <option data-s045010f3e="" key={item}>
                                  {item}
                                </option>
                              ),
                            )}
                          </select>
                          <Input
                            modelValue={path}
                            onUpdateModelValue={($value: any) => {
                              bindings.path.value = $value;
                            }}
                            placeholder="Path, e.g. title"
                          />
                          <Button size="sm" disabled={disabled || !target || !path} onClick={bind}>
                            Bind field
                          </Button>
                        </div>
                      </details>
                    ) : null}
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </>
    );
  };
});
export default SettingsPanel;
