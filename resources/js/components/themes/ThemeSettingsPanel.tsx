import { screen, viewValues, each, cssStyle } from "@/model";
import { cn as cx } from "@/lib/utils";
import CustomizerSection from "@/components/themes/CustomizerSection";
import ThemeChoiceIllustration from "@/components/themes/ThemeChoiceIllustration";
import ThemeFieldControl from "@/components/themes/ThemeFieldControl";
import { adminUrl } from "@/lib/admin-url";
import { mediaFileUrl } from "@/lib/media-api";
import type { ThemeConfigurationPayload } from "@/lib/themes-api";
import type { ContentItem } from "@/types/content";
import type { NavigationMenu } from "@/types/navigation";
import type {
  ThemeContentArea,
  ThemeFieldDefinition,
  ThemeSettingsSection,
  ThemeTemplatePart,
} from "@/types/themes";
import {
  Code2,
  FileText,
  Image,
  LayoutGrid,
  LayoutTemplate,
  Menu,
  Newspaper,
  Palette,
  PanelBottom,
  PanelTop,
  Search,
  Settings2,
  Share2,
  SlidersHorizontal,
  Type,
  Wallpaper,
} from "lucide-react";
import { derived, field, type Component } from "@/model";

const ThemeSettingsPanel = screen(function ThemeSettingsPanelController(ctx) {
  type SettingRow = ThemeConfigurationPayload["settings"][number];
  type TokenMap = NonNullable<ThemeConfigurationPayload["tokens"]>;
  const props = ctx.inputs<{
    sections: ThemeSettingsSection[];
    settings: SettingRow[];
    settingsDraft: Record<string, unknown>;
    identityDraft: { site_name: string; tagline: string; logo_media_id: string | null };
    locationDraft: Record<string, string | null>;
    locationRows: Array<{ location: string; name?: string; description?: string; menu_id: string | null }>;
    menus: NavigationMenu[];
    contentAreas: ThemeContentArea[];
    areaDraft: Record<string, { enabled: boolean; fields: Record<string, unknown> }>;
    templateParts: ThemeTemplatePart[];
    partDraft: Record<string, Record<string, unknown>>;
    tokens: TokenMap;
    tokenDefaults: TokenMap;
    viewport: "desktop" | "tablet" | "mobile";
    pages: ContentItem[];
    posts: ContentItem[];
    reading: { homepage_display: string; posts_per_page: number };
    orphaned: Array<{ key: string; value: unknown }>;
    compatibility: Record<string, unknown>;
    canUpdateSettings: boolean;
    canManageThemeSettings: boolean;
    canManageThemeLocations: boolean;
    canManageThemeAreas: boolean;
    canManageThemeParts: boolean;
    canUpdateDesignSystem: boolean;
    themeId: string;
  }>();
  const emit = ctx.emit;
  const openSection = field(props.sections[0]?.key ?? "");
  const SECTION_ICONS: Record<string, Component> = {
    site_identity: Image,
    general: Settings2,
    colors: Palette,
    typography: Type,
    layout: LayoutTemplate,
    header: PanelTop,
    footer: PanelBottom,
    menus: Menu,
    widgets: LayoutGrid,
    homepage: Newspaper,
    blog: FileText,
    single_post: FileText,
    pages: FileText,
    archive_search: Search,
    buttons: SlidersHorizontal,
    forms: FileText,
    social_links: Share2,
    custom_code: Code2,
    performance: Wallpaper,
    advanced: Settings2,
  };
  const COLOR_PRESETS = [
    { name: "Journal", colors: { primary: "#0B3D2E", accent: "#B00020", background: "#FFFFFF", text: "#111111" } },
    { name: "Ink", colors: { primary: "#111111", accent: "#5C5C5C", background: "#FFFFFF", text: "#111111" } },
    { name: "Ocean", colors: { primary: "#0F4C81", accent: "#1D4ED8", background: "#F8FAFC", text: "#0F172A" } },
  ];
  const FONT_PRESETS = [
    {
      name: "Editorial",
      body: '"Libre Franklin", "Segoe UI", sans-serif',
      heading: '"Newsreader", Georgia, serif',
    },
    {
      name: "Modern",
      body: "ui-sans-serif, system-ui, sans-serif",
      heading: "ui-sans-serif, system-ui, sans-serif",
    },
    { name: "Classic", body: "Georgia, serif", heading: "Georgia, serif" },
  ];
  const inputClass =
    "h-10 w-full rounded-xl border-0 bg-[#f4f2f8] px-3 text-[13px] text-[#171628] outline-none focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)] disabled:opacity-60";
  const headerParts = derived(() =>
    props.templateParts.filter((part) => (part.area ?? "").toLowerCase() === "header"),
  );
  const footerParts = derived(() =>
    props.templateParts.filter((part) => (part.area ?? "").toLowerCase() === "footer"),
  );
  function fieldsFor(section: ThemeSettingsSection): SettingRow[] {
    return props.settings.filter((setting) => section.fields.includes(setting.key) && isVisible(setting));
  }
  function fieldDefinition(setting: SettingRow): ThemeFieldDefinition {
    const definition = setting.definition ?? {};
    return {
      key: setting.key,
      name: setting.name,
      type: setting.type,
      description: typeof definition.description === "string" ? definition.description : null,
      default: definition.default,
      required: Boolean(definition.required),
      options: Array.isArray(definition.options)
        ? (definition.options as ThemeFieldDefinition["options"])
        : undefined,
      presets: Array.isArray(definition.presets)
        ? (definition.presets as ThemeFieldDefinition["presets"])
        : undefined,
      min: typeof definition.min === "number" ? definition.min : undefined,
      max: typeof definition.max === "number" ? definition.max : undefined,
      step: typeof definition.step === "number" ? definition.step : undefined,
      placeholder: typeof definition.placeholder === "string" ? definition.placeholder : null,
      responsive: Boolean(definition.responsive),
      visible_when: (definition.visible_when as ThemeFieldDefinition["visible_when"]) ?? null,
      fields: Array.isArray(definition.fields) ? (definition.fields as ThemeFieldDefinition[]) : undefined,
      item_fields: Array.isArray(definition.item_fields)
        ? (definition.item_fields as ThemeFieldDefinition[])
        : undefined,
    };
  }
  function isVisible(setting: SettingRow): boolean {
    const condition = setting.definition?.visible_when as
      | { setting?: string; key?: string; equals?: unknown; in?: unknown[] }
      | undefined;
    if (!condition) return true;
    const key = condition.setting || condition.key;
    if (!key) return true;
    const current = props.settingsDraft[key];
    if (Array.isArray(condition.in)) return condition.in.includes(current);
    if ("equals" in condition) return current === condition.equals;
    return Boolean(current);
  }
  function tokenLabel(category: string, key: string): string {
    return props.tokens[category]?.[key]?.label || key;
  }
  function tokenValue(category: string, key: string): unknown {
    const token = props.tokens[category]?.[key];
    if (!token) return "";
    if (props.viewport !== "desktop" && token.responsive && typeof token.responsive === "object") {
      const override = (token.responsive as Record<string, unknown>)[props.viewport];
      if (override && typeof override === "object" && token.value && typeof token.value === "object") {
        return { ...(token.value as Record<string, unknown>), ...(override as Record<string, unknown>) };
      }
      if (override !== undefined) return override;
    }
    return token.value;
  }
  function scalarToken(category: string, key: string): string {
    const value = tokenValue(category, key);
    return typeof value === "string" ? value : "";
  }
  function tokenNumber(category: string, key: string): string {
    return scalarToken(category, key).replace(/px$/i, "");
  }
  function typographyToken(key: string): Record<string, string> {
    const value = tokenValue("typography", key);
    return value && typeof value === "object" ? (value as Record<string, string>) : {};
  }
  function applyColorPreset(preset: (typeof COLOR_PRESETS)[number]) {
    emit("remember");
    for (const [key, value] of Object.entries(preset.colors)) {
      if (props.tokens.colors?.[key]) emit("update-token", "colors", key, value);
    }
  }
  function applyFontPreset(preset: (typeof FONT_PRESETS)[number]) {
    emit("remember");
    for (const key of Object.keys(props.tokens.typography ?? {})) {
      const current = typographyToken(key);
      emit("update-token", "typography", key, {
        ...current,
        fontFamily: key.startsWith("h") ? preset.heading : preset.body,
      });
    }
  }
  function canEditTokens(): boolean {
    return props.canUpdateDesignSystem;
  }
  function updatePxToken(category: string, key: string, raw: string) {
    const numeric = raw.replace(/[^\d.]/g, "");
    emit("update-token", category, key, numeric === "" ? "" : `${numeric}px`);
  }
  function spacingBar(key: string): string {
    const value = Number.parseFloat(tokenNumber("spacing", key));
    if (!Number.isFinite(value)) return "24%";
    return `${Math.min(100, Math.max(12, value))}%`;
  }
  const bindings = {
    props,
    emit,
    openSection,
    SECTION_ICONS,
    COLOR_PRESETS,
    FONT_PRESETS,
    inputClass,
    headerParts,
    footerParts,
  };
  return ($slots) => {
    const {
      props,
      emit,
      openSection,
      SECTION_ICONS,
      COLOR_PRESETS,
      FONT_PRESETS,
      inputClass,
      headerParts,
      footerParts,
    } = viewValues(bindings);
    const {
      sections,
      settings,
      settingsDraft,
      identityDraft,
      locationDraft,
      locationRows,
      menus,
      contentAreas,
      areaDraft,
      templateParts,
      partDraft,
      tokens,
      tokenDefaults,
      viewport,
      pages,
      posts,
      reading,
      orphaned,
      compatibility,
      canUpdateSettings,
      canManageThemeSettings,
      canManageThemeLocations,
      canManageThemeAreas,
      canManageThemeParts,
      canUpdateDesignSystem,
      themeId,
    } = props;
    return (
      <>
        <section className="space-y-2">
          {each(sections, (section, __index) => (
            <CustomizerSection
              key={section.key}
              title={section.name}
              icon={SECTION_ICONS[section.key] ?? Settings2}
              expanded={openSection === section.key}
              onToggle={($event: any) => {
                bindings.openSection.value = openSection === section.key ? "" : section.key;
              }}
            >
              <div className="space-y-4">
                {section.description ? (
                  <p className="px-2 text-xs leading-[18px] text-[#635e75]">{section.description}</p>
                ) : null}
                {section.key === "site_identity" ? (
                  <>
                    <label className="block px-2 text-[13px] font-semibold text-[#232136]">
                      {" Site Title "}
                      <input
                        className={cx([inputClass, "mt-1.5"])}
                        value={identityDraft.site_name}
                        disabled={!canUpdateSettings}
                        onFocus={($event: any) => {
                          emit("remember");
                        }}
                        onInput={($event: any) => {
                          emit("update-identity", { site_name: ($event.target as HTMLInputElement).value });
                        }}
                      />
                    </label>
                    <label className="block px-2 text-[13px] font-semibold text-[#232136]">
                      {" Tagline "}
                      <textarea
                        className="mt-1.5 min-h-16 w-full rounded-xl border-0 bg-[#f4f2f8] p-3 text-[13px] outline-none focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)]"
                        value={identityDraft.tagline}
                        disabled={!canUpdateSettings}
                        onFocus={($event: any) => {
                          emit("remember");
                        }}
                        onInput={($event: any) => {
                          emit("update-identity", { tagline: ($event.target as HTMLTextAreaElement).value });
                        }}
                      />
                    </label>
                    <div className="space-y-2 px-2">
                      <p className="text-[13px] font-semibold text-[#232136]">Logo</p>
                      {identityDraft.logo_media_id ? (
                        <div className="flex items-center gap-2 rounded-2xl bg-[#f6f4fa] p-2">
                          <img
                            src={mediaFileUrl(identityDraft.logo_media_id)}
                            alt="Site logo"
                            className="h-10 w-10 rounded-xl object-contain"
                          />
                          <button
                            className="text-[11px] font-semibold text-violet-700"
                            disabled={!canUpdateSettings}
                            onClick={($event: any) => {
                              emit("pick-logo");
                            }}
                          >
                            Change
                          </button>
                          <button
                            className="text-[11px] text-[#6d687c]"
                            disabled={!canUpdateSettings}
                            onClick={($event: any) => {
                              emit("remember");
                              emit("update-identity", { logo_media_id: null });
                            }}
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <button
                          className="h-10 rounded-xl bg-[#f4f2f8] px-3 text-[12px] font-semibold"
                          disabled={!canUpdateSettings}
                          onClick={($event: any) => {
                            emit("pick-logo");
                          }}
                        >
                          Select Logo
                        </button>
                      )}
                    </div>
                  </>
                ) : null}
                {section.key === "colors" ? (
                  <>
                    <div className="grid grid-cols-3 gap-2 px-2">
                      {each(COLOR_PRESETS, (preset, __index) => (
                        <button
                          key={preset.name}
                          className="rounded-2xl bg-[#f6f4fa] p-2 text-center"
                          disabled={!canEditTokens()}
                          onClick={($event: any) => {
                            applyColorPreset(preset);
                          }}
                        >
                          <span className="mx-auto mb-1.5 flex justify-center gap-1">
                            <span
                              className="size-4 rounded-full"
                              style={cssStyle({ background: preset.colors.primary })}
                            />
                            <span
                              className="size-4 rounded-full"
                              style={cssStyle({ background: preset.colors.accent })}
                            />
                            <span
                              className="size-4 rounded-full shadow-[inset_0_0_0_1px_rgba(40,30,70,.08)]"
                              style={cssStyle({ background: preset.colors.background })}
                            />
                          </span>
                          <span className="text-[11px] font-semibold text-[#5c5872]">{preset.name}</span>
                        </button>
                      ))}
                    </div>
                    {each(Object.keys(tokens.colors ?? {}), (key, __index) => (
                      <label key={key} className="block px-2 text-[13px] font-semibold text-[#232136]">
                        {tokenLabel("colors", key)}{" "}
                        <div className="mt-1.5 flex items-center gap-2">
                          <input
                            type="color"
                            className="h-10 w-12 shrink-0 cursor-pointer appearance-none rounded-xl border-0 bg-[#f4f2f8] p-1"
                            value={
                              /^#[0-9a-fA-F]{6}$/.test(scalarToken("colors", key))
                                ? scalarToken("colors", key)
                                : "#000000"
                            }
                            disabled={!canEditTokens()}
                            onFocus={($event: any) => {
                              emit("remember");
                            }}
                            onInput={($event: any) => {
                              emit("update-token", "colors", key, ($event.target as HTMLInputElement).value);
                            }}
                          />
                          <input
                            className={cx(inputClass)}
                            value={scalarToken("colors", key)}
                            disabled={!canEditTokens()}
                            onFocus={($event: any) => {
                              emit("remember");
                            }}
                            onInput={($event: any) => {
                              emit("update-token", "colors", key, ($event.target as HTMLInputElement).value);
                            }}
                          />
                        </div>
                      </label>
                    ))}
                  </>
                ) : section.key === "typography" ? (
                  <>
                    <div className="grid grid-cols-3 gap-2 px-2">
                      {each(FONT_PRESETS, (preset, __index) => (
                        <button
                          key={preset.name}
                          className="rounded-2xl bg-[#f6f4fa] px-2 py-3 text-center"
                          disabled={!canEditTokens()}
                          onClick={($event: any) => {
                            applyFontPreset(preset);
                          }}
                        >
                          <span
                            className="block text-[15px] font-semibold text-[#232136]"
                            style={cssStyle({ fontFamily: preset.heading })}
                          >
                            Ag
                          </span>
                          <span className="mt-1 block text-[11px] font-semibold text-[#5c5872]">
                            {preset.name}
                          </span>
                        </button>
                      ))}
                    </div>
                    {each(Object.keys(tokens.typography ?? {}), (key, __index) => (
                      <div key={key} className="space-y-2 rounded-2xl bg-[#f7f5fb] p-3">
                        <p className="text-[12px] font-bold">{tokenLabel("typography", key)}</p>
                        <ThemeFieldControl
                          field={{ key, name: tokenLabel("typography", key), type: "typography" }}
                          modelValue={typographyToken(key)}
                          disabled={!canEditTokens()}
                          viewport={viewport}
                          hideLabel
                          onUpdateModelValue={($event: any) => {
                            emit("remember");
                            emit("update-token", "typography", key, $event, viewport);
                          }}
                        />
                      </div>
                    ))}
                  </>
                ) : section.key === "layout" ? (
                  <>
                    {each(fieldsFor(section), (setting, __index) => (
                      <div key={`layout-field.${setting.key}`} className="space-y-1 px-2">
                        <ThemeFieldControl
                          field={fieldDefinition(setting)}
                          modelValue={settingsDraft[setting.key]}
                          disabled={!canManageThemeSettings}
                          viewport={viewport}
                          onUpdateModelValue={($event: any) => {
                            emit("remember");
                            emit("update-setting", setting.key, $event);
                          }}
                        />
                        {setting.diagnostic?.message ? (
                          <p className="text-[10px] text-amber-700">{setting.diagnostic.message}</p>
                        ) : null}
                        <button
                          className="text-[10px] font-medium text-[#8a84a0] hover:text-violet-700"
                          disabled={!canManageThemeSettings}
                          onClick={($event: any) => {
                            emit("reset-setting", setting.key);
                          }}
                        >
                          Reset to default
                        </button>
                      </div>
                    ))}
                    {each(Object.keys(tokens.layout ?? {}), (key, __index) => (
                      <label key={`layout.${key}`} className="block px-2 text-[13px] font-semibold text-[#232136]">
                        {tokenLabel("layout", key)}{" "}
                        <div className="relative mt-1.5">
                          <input
                            className={cx([inputClass, "pr-10"])}
                            value={tokenNumber("layout", key)}
                            disabled={!canEditTokens()}
                            onFocus={($event: any) => {
                              emit("remember");
                            }}
                            onInput={($event: any) => {
                              updatePxToken("layout", key, ($event.target as HTMLInputElement).value);
                            }}
                          />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#8a84a0]">
                            px
                          </span>
                        </div>
                      </label>
                    ))}
                    {Object.keys(tokens.spacing ?? {}).length ? (
                      <div className="space-y-2 px-2">
                        <p className="text-[13px] font-semibold text-[#232136]">Spacing</p>
                        <div className="grid grid-cols-3 gap-2">
                          {each(Object.keys(tokens.spacing ?? {}), (key, __index) => (
                            <label key={key} className="text-center">
                              <span className="mb-1 block h-1.5 rounded-full bg-violet-200">
                                <span
                                  className="block h-1.5 rounded-full bg-violet-500"
                                  style={cssStyle({ width: spacingBar(key) })}
                                />
                              </span>
                              <input
                                type="number"
                                className="h-10 w-full rounded-xl border-0 bg-[#f4f2f8] px-1 text-center text-[13px] outline-none focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)]"
                                value={tokenNumber("spacing", key)}
                                disabled={!canEditTokens()}
                                onFocus={($event: any) => {
                                  emit("remember");
                                }}
                                onInput={($event: any) => {
                                  updatePxToken("spacing", key, ($event.target as HTMLInputElement).value);
                                }}
                              />
                              <span className="mt-1 block text-[10px] font-semibold text-[#8a84a0]">
                                {tokenLabel("spacing", key)}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </>
                ) : section.key === "buttons" ? (
                  <>
                    {each(Object.keys(tokens.buttons ?? {}), (key, __index) => (
                      <div key={key} className="space-y-2 rounded-2xl bg-[#f7f5fb] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[12px] font-bold">{tokenLabel("buttons", key)}</p>
                          <span
                            className="rounded-lg px-3 py-1.5 text-[11px] font-semibold"
                            style={cssStyle({
                              background: String(
                                (tokenValue("buttons", key) as Record<string, string> | undefined)?.background ??
                                  "#111",
                              ),
                              color: String(
                                (tokenValue("buttons", key) as Record<string, string> | undefined)?.color ??
                                  "#fff",
                              ),
                            })}
                          >
                            {" Preview "}
                          </span>
                        </div>
                        {each(["background", "color", "borderRadius", "padding"], (prop, __index) => (
                          <label key={prop} className="block text-[12px] font-semibold text-[#4b465c]">
                            {prop}{" "}
                            <input
                              className={cx([inputClass, "mt-1"])}
                              value={String(
                                (tokenValue("buttons", key) as Record<string, string> | undefined)?.[prop] ?? "",
                              )}
                              disabled={!canEditTokens()}
                              onFocus={($event: any) => {
                                emit("remember");
                              }}
                              onInput={($event: any) => {
                                emit("update-token", "buttons", key, {
                                  ...((tokens.buttons?.[key]?.value as Record<string, string>) ?? {}),
                                  [prop]: ($event.target as HTMLInputElement).value,
                                });
                              }}
                            />
                          </label>
                        ))}
                      </div>
                    ))}
                  </>
                ) : section.key === "menus" ? (
                  <>
                    {each(locationRows, (row, __index) => (
                      <label key={row.location} className="block px-2 text-[13px] font-semibold text-[#232136]">
                        {row.name || row.location}{" "}
                        <select
                          className={cx([inputClass, "mt-1.5"])}
                          value={locationDraft[row.location] ?? ""}
                          disabled={!canManageThemeLocations}
                          onChange={($event: any) => {
                            emit("remember");
                            emit(
                              "update-location",
                              row.location,
                              ($event.target as HTMLSelectElement).value || null,
                            );
                          }}
                        >
                          <option value="">— Unassigned —</option>
                          {each(menus, (menu, __index) => (
                            <option key={menu.id} value={menu.id}>
                              {menu.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                    <a className="px-2 text-[11px] font-semibold text-violet-700" href={adminUrl("/navigation")}>
                      Open Navigation Manager
                    </a>
                  </>
                ) : section.key === "widgets" ? (
                  <>
                    {each(contentAreas, (area, __index) => (
                      <div key={area.key} className="space-y-2 rounded-2xl bg-[#f7f5fb] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[12px] font-bold">{area.name}</p>
                          <button
                            type="button"
                            role="switch"
                            className={cx(
                              "relative h-6 w-11 shrink-0 rounded-full transition",
                              cx(areaDraft[area.key]?.enabled ? "bg-violet-600" : "bg-[#ddd8ea]"),
                            )}
                            disabled={!canManageThemeAreas}
                            onClick={($event: any) => {
                              emit("remember");
                              emit("update-area", area.key, { enabled: !areaDraft[area.key]?.enabled });
                            }}
                          >
                            <span
                              className={cx(
                                "absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition",
                                cx(areaDraft[area.key]?.enabled ? "left-[22px]" : "left-0.5"),
                              )}
                            />
                          </button>
                        </div>
                        {area.description ? (
                          <p className="text-[11px] leading-4 text-[#8a84a0]">{area.description}</p>
                        ) : null}
                        {area.mode === "fields" ? (
                          <>
                            {each(area.field_schema ?? [], (field, __index) => (
                              <ThemeFieldControl
                                key={field.key}
                                field={field}
                                modelValue={areaDraft[area.key]?.fields[field.key]}
                                disabled={!canManageThemeAreas}
                                onUpdateModelValue={($event: any) => {
                                  emit("remember");
                                  emit("update-area", area.key, {
                                    fields: { ...areaDraft[area.key].fields, [field.key]: $event },
                                  });
                                }}
                              />
                            ))}
                          </>
                        ) : area.document_id ? (
                          <a
                            className="inline-flex text-[11px] font-semibold text-violet-700"
                            href={adminUrl(`/builder/${area.document_id}/edit`)}
                          >
                            {" Edit composition in Builder "}
                          </a>
                        ) : null}
                      </div>
                    ))}
                  </>
                ) : section.key === "header" || section.key === "footer" ? (
                  <>
                    {each(section.key === "header" ? headerParts : footerParts, (part, __index) => (
                      <div key={part.key} className="space-y-2 rounded-2xl bg-[#f7f5fb] p-3">
                        <p className="text-[12px] font-bold">{part.name}</p>
                        {each(part.settings_schema ?? [], (field, __index) => (
                          <ThemeFieldControl
                            key={field.key}
                            field={field}
                            modelValue={partDraft[part.key]?.[field.key]}
                            disabled={!canManageThemeParts}
                            onUpdateModelValue={($event: any) => {
                              emit("remember");
                              emit("update-part", part.key, field.key, $event);
                            }}
                          />
                        ))}
                      </div>
                    ))}
                  </>
                ) : null}
                {section.key === "homepage" ? (
                  <>
                    <div className="px-2">
                      <p className="mb-2 text-[13px] font-semibold text-[#232136]">Homepage display</p>
                      <div className="rounded-2xl bg-violet-50 p-2 shadow-[0_0_0_2px_#7c3aed]">
                        <ThemeChoiceIllustration kind="latest_posts" active />
                        <span className="mt-1 block text-center text-[11px] font-semibold text-violet-700">
                          Latest posts
                        </span>
                      </div>
                    </div>
                    <label className="block px-2 text-[13px] font-semibold text-[#232136]">
                      {" Posts per page "}
                      <input
                        type="number"
                        min="1"
                        max="100"
                        className={cx([inputClass, "mt-1.5"])}
                        value={reading.posts_per_page}
                        disabled={!canUpdateSettings}
                        onFocus={($event: any) => {
                          emit("remember");
                        }}
                        onInput={($event: any) => {
                          emit("update-reading", {
                            posts_per_page: Number(($event.target as HTMLInputElement).value),
                          });
                        }}
                      />
                    </label>
                    <p className="px-2 text-[11px] leading-4 text-[#8a84a0]">
                      The homepage currently lists the latest published posts.
                    </p>
                    {posts.length ? (
                      <p className="px-2 text-[11px] text-[#8a84a0]">
                        {posts.length}
                        {" published posts are available to the homepage preview."}
                      </p>
                    ) : null}
                  </>
                ) : null}
                {each(section.key === "layout" ? [] : fieldsFor(section), (setting, __index) => (
                  <div key={setting.key} className="space-y-1 px-2">
                    <ThemeFieldControl
                      field={fieldDefinition(setting)}
                      modelValue={settingsDraft[setting.key]}
                      disabled={!canManageThemeSettings}
                      viewport={viewport}
                      onUpdateModelValue={($event: any) => {
                        emit("remember");
                        emit("update-setting", setting.key, $event);
                      }}
                    />
                    {setting.diagnostic?.message ? (
                      <p className="text-[10px] text-amber-700">{setting.diagnostic.message}</p>
                    ) : null}
                    <button
                      className="text-[10px] font-medium text-[#8a84a0] hover:text-violet-700"
                      disabled={!canManageThemeSettings}
                      onClick={($event: any) => {
                        emit("reset-setting", setting.key);
                      }}
                    >
                      Reset to default
                    </button>
                  </div>
                ))}
                {section.key === "advanced" ? (
                  <div className="space-y-2 px-2">
                    {compatibility.theme_version ? (
                      <p className="text-[11px] text-[#8a84a0]">
                        {"Theme version "}
                        {String(compatibility.theme_version)}
                      </p>
                    ) : null}
                    {each(orphaned, (row, __index) => (
                      <div key={row.key} className="rounded-xl bg-amber-50 p-2 text-[11px] text-amber-800">
                        {" Saved setting "}
                        <span className="font-semibold">{row.key}</span>
                        {" is no longer declared by this theme and was kept unused. "}
                      </div>
                    ))}
                    <button
                      className="text-[11px] font-semibold text-violet-700"
                      disabled={!canManageThemeSettings}
                      onClick={($event: any) => {
                        emit("restore-defaults");
                      }}
                    >
                      Restore theme defaults
                    </button>
                  </div>
                ) : null}
                {section.key !== "advanced" ? (
                  <button
                    className="mx-2 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-violet-700 hover:bg-violet-100 focus-visible:outline-violet-600"
                    onClick={($event: any) => {
                      emit("reset-section", section);
                    }}
                  >
                    {" Reset section "}
                  </button>
                ) : null}
              </div>
            </CustomizerSection>
          ))}
        </section>
      </>
    );
  };
});
export default ThemeSettingsPanel;
