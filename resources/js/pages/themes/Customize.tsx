import { screen, viewValues, scopeRef, each, cssStyle, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import BrandIcon from "@/components/BrandIcon";
import { useDeveloperMode } from "@/composables/useDeveloperMode";
import CustomizerSection from "@/components/themes/CustomizerSection";
import CustomizerSidebar from "@/components/themes/CustomizerSidebar";
import ThemeAgentPanel from "@/components/themes/ThemeAgentPanel";
import ThemeAdvancedPanel from "@/components/themes/ThemeAdvancedPanel";
import { themeAdvanced, type AdvancedTheme } from "@/lib/themes-api";
import AppContent from "@/components/AppContent";
import AppShell from "@/components/AppShell";
import CustomizePanelSkeleton from "@/components/themes/CustomizePanelSkeleton";
import MediaPicker from "@/components/media/MediaPicker";
import ThemeFieldControl from "@/components/themes/ThemeFieldControl";
import ThemeFilesWorkspace from "@/components/themes/files/ThemeFilesWorkspace";
import ThemeSettingsPanel from "@/components/themes/ThemeSettingsPanel";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import { listContents } from "@/lib/content-api";
import { mediaFileUrl } from "@/lib/media-api";
import { listMenus } from "@/lib/navigation-api";
import { getSettingsGroup, updateSettingsGroup } from "@/lib/settings-api";
import {
  assignThemeLocation,
  clearThemeCustomizerPreview,
  getTheme,
  getThemeConfiguration,
  startThemeCustomizerPreview,
  unassignThemeLocation,
  updateThemeContentArea,
  updateThemeCustomizerPreview,
  updateThemeDesignTokens,
  updateThemeSettings,
  updateThemeTemplatePartSettings,
  type ThemeConfigurationPayload,
  type ThemeCustomizerOverlay,
} from "@/lib/themes-api";
import type { ContentItem } from "@/types/content";
import type { ContentMediaAssociation } from "@/types/media";
import type { NavigationMenu } from "@/types/navigation";
import type { ThemeFieldDefinition, ThemePackage, ThemeSettingsSection } from "@/types/themes";
import { Head, router } from "@inertiajs/react";

import {
  ArrowUpRight,
  ChevronDown,
  Code2,
  Folder,
  Image,
  LayoutGrid,
  Monitor,
  Palette,
  PanelTop,
  Redo2,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Tablet,
  Undo2,
  X,
} from "lucide-react";
import { derived, mount, cleanupEffect, store, field, observe } from "@/model";
import "./Customize.css";

const Customize = screen(function CustomizeController(ctx) {
  const developerMode = useDeveloperMode();
  const props = ctx.inputs<{ themeId: string }>();
  type SettingRow = ThemeConfigurationPayload["settings"][number];
  type TokenMap = NonNullable<ThemeConfigurationPayload["tokens"]>;
  const advanced = field<AdvancedTheme | null>(null);
  const cssKey = "custom_code.css";
  const advancedCss = derived(() => String(settingsDraft[cssKey] ?? ""));
  function editAdvanced(change: Partial<AdvancedTheme>) {
    if (!advanced.value || saving.value) return;
    remember();
    if (change.css !== undefined) settingsDraft[cssKey] = change.css;
    if (change.enabled !== undefined) advanced.value.enabled = change.enabled;
    if (change.script !== undefined) advanced.value.script = change.script;
  }
  type DraftSnapshot = {
    script: string | null;
    enabled: boolean;
    settings: Record<string, unknown>;
    identity: { site_name: string; tagline: string; logo_media_id: string | null };
    locations: Record<string, string | null>;
    areas: Record<string, { enabled: boolean; fields: Record<string, unknown> }>;
    parts: Record<string, Record<string, unknown>>;
    tokens: TokenMap;
    reading: { homepage_display: string; posts_per_page: number };
  };
  const {
    canManageThemeSettings,
    canManageThemeLocations,
    canManageThemeAreas,
    canManageThemeParts,
    canUpdateSettings,
    canViewNavigation,
    canUpdateDesignSystem,
    canUpdateThemes,
    canExportThemes,
  } = useCmsPermissions();
  const theme = field<ThemePackage | null>(null);
  const configuration = field<ThemeConfigurationPayload | null>(null);
  const menus = field<NavigationMenu[]>([]);
  const pages = field<ContentItem[]>([]);
  const posts = field<ContentItem[]>([]);
  const loading = field(true);
  const saving = field(false);
  const message = field("");
  const error = field("");
  const viewport = field<"desktop" | "tablet" | "mobile">("desktop");
  const openSection = field("Site Identity");
  const activeRail = field("Customize");
  const panelOpen = field(true);
  const previewKey = field(0);
  const previewToken = field("");
  const previewPath = field("");
  const previewReady = field(false);
  const logoPickerOpen = field(false);
  const filesWorkspace = field<{ confirmLeave: () => boolean } | null>(null);
  const fileDrafts = field<Record<string, string>>({});
  const settingsDraft = store<Record<string, unknown>>({});
  const identityDraft = store({ site_name: "", tagline: "", logo_media_id: null as string | null });
  const locationDraft = store<Record<string, string | null>>({});
  const areaDraft = store<Record<string, { enabled: boolean; fields: Record<string, unknown> }>>({});
  const partDraft = store<Record<string, Record<string, unknown>>>({});
  const tokensDraft = field<TokenMap>({});
  const readingDraft = store({ homepage_display: "latest_posts", posts_per_page: 10 });
  const saved = field<DraftSnapshot | null>(null);
  const undoStack = field<DraftSnapshot[]>([]);
  const redoStack = field<DraftSnapshot[]>([]);
  const applyingHistory = field(false);
  let overlayTimer: ReturnType<typeof setTimeout> | null = null;
  let lastRememberAt = 0;
  const previewWidth = derived(() =>
    viewport.value === "mobile" ? "390px" : viewport.value === "tablet" ? "768px" : "100%",
  );
  const declaredSettings = derived(() => configuration.value?.settings ?? []);
  const contentAreas = derived(() => configuration.value?.content_areas ?? []);
  const templateParts = derived(() => configuration.value?.template_parts ?? []);
  const locationRows = derived(() => configuration.value?.location_assignments ?? []);
  const themeSettingsSections = derived(() =>
    (configuration.value?.sections ?? []).filter((section) => section.key !== "site_identity"),
  );
  const settingGroups = derived(() => {
    const declared = Array.isArray(configuration.value?.config?.settings)
      ? []
      : ((configuration.value?.config?.settings as { groups?: Array<{ key: string; name: string }> } | undefined)
          ?.groups ?? []);
    const groups: Array<{ key: string; name: string; fields: SettingRow[] }> = [];
    const used = new Set<string>();
    for (const group of declared) {
      const fields = declaredSettings.value.filter((setting) => setting.group === group.key);
      fields.forEach((field) => used.add(field.key));
      if (fields.length) groups.push({ key: group.key, name: group.name, fields });
    }
    const leftovers = declaredSettings.value.filter((setting) => !used.has(setting.key));
    const byGroup = new Map<string, SettingRow[]>();
    for (const setting of leftovers) {
      const key = setting.group || "general";
      byGroup.set(key, [...(byGroup.get(key) ?? []), setting]);
    }
    for (const [key, fields] of byGroup) {
      groups.push({
        key,
        name:
          key === "general"
            ? "General Settings"
            : key.replace(/[-_]/g, " ").replace(/\b\w/g, (m) => m.toUpperCase()),
        fields,
      });
    }
    return groups;
  });
  const headerParts = derived(() =>
    templateParts.value.filter((part) => (part.area ?? "").toLowerCase() === "header"),
  );
  const footerParts = derived(() =>
    templateParts.value.filter((part) => (part.area ?? "").toLowerCase() === "footer"),
  );
  const otherParts = derived(() =>
    templateParts.value.filter((part) => !["header", "footer"].includes((part.area ?? "").toLowerCase())),
  );
  const accordion = derived(() => {
    const items: Array<{ id: string; name: string; icon: typeof Settings }> = [
      { id: "identity", name: "Site Identity", icon: Image },
    ];
    for (const group of settingGroups.value) {
      items.push({
        id: `settings:${group.key}`,
        name: group.name,
        icon: group.key === "layout" ? PanelTop : Settings,
      });
    }
    if (headerParts.value.length) items.push({ id: "header", name: "Header", icon: PanelTop });
    if (footerParts.value.length) items.push({ id: "footer", name: "Footer", icon: PanelTop });
    if (locationRows.value.length) items.push({ id: "menus", name: "Menus", icon: LayoutGrid });
    if (contentAreas.value.length) items.push({ id: "areas", name: "Content Areas", icon: LayoutGrid });
    if (otherParts.value.length) items.push({ id: "parts", name: "Template Parts", icon: Code2 });
    return items;
  });
  const dirty = derived(() => JSON.stringify(snapshot()) !== JSON.stringify(saved.value));
  const canSave = derived(
    () =>
      dirty.value &&
      (advanced.value?.script != null ||
        canManageThemeSettings.value ||
        canManageThemeLocations.value ||
        canManageThemeAreas.value ||
        canManageThemeParts.value ||
        canUpdateSettings.value ||
        canUpdateDesignSystem.value),
  );
  const previewSrc = derived(() => {
    if (!previewPath.value) return "";
    return previewPath.value;
  });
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
      min: typeof definition.min === "number" ? definition.min : undefined,
      max: typeof definition.max === "number" ? definition.max : undefined,
      step: typeof definition.step === "number" ? definition.step : undefined,
      placeholder: typeof definition.placeholder === "string" ? definition.placeholder : null,
    };
  }
  function clone<T>(value: T): T {
    return JSON.parse(JSON.stringify(value)) as T;
  }
  function snapshot(): DraftSnapshot {
    return {
      settings: clone({ ...settingsDraft }),
      script: advanced.value?.script ?? null,
      enabled: advanced.value?.enabled ?? true,
      identity: clone({ ...identityDraft }),
      locations: clone({ ...locationDraft }),
      areas: clone({ ...areaDraft }),
      parts: clone({ ...partDraft }),
      tokens: clone(tokensDraft.value),
      reading: clone({ ...readingDraft }),
    };
  }
  function applySnapshot(next: DraftSnapshot) {
    applyingHistory.value = true;
    Object.keys(settingsDraft).forEach((key) => delete settingsDraft[key]);
    Object.assign(settingsDraft, clone(next.settings));
    if (advanced.value) Object.assign(advanced.value, { script: next.script, enabled: next.enabled });
    identityDraft.site_name = next.identity.site_name;
    identityDraft.tagline = next.identity.tagline;
    identityDraft.logo_media_id = next.identity.logo_media_id;
    Object.keys(locationDraft).forEach((key) => delete locationDraft[key]);
    Object.assign(locationDraft, clone(next.locations));
    Object.keys(areaDraft).forEach((key) => delete areaDraft[key]);
    Object.assign(areaDraft, clone(next.areas));
    Object.keys(partDraft).forEach((key) => delete partDraft[key]);
    Object.assign(partDraft, clone(next.parts));
    tokensDraft.value = clone(next.tokens ?? {});
    readingDraft.homepage_display = next.reading?.homepage_display ?? "latest_posts";
    readingDraft.posts_per_page = next.reading?.posts_per_page ?? 10;
    applyingHistory.value = false;
  }
  function remember() {
    if (applyingHistory.value) return;
    const now = Date.now();
    if (undoStack.value.length && now - lastRememberAt < 500) {
      lastRememberAt = now;
      return;
    }
    undoStack.value.push(snapshot());
    redoStack.value = [];
    lastRememberAt = now;
  }
  function undo() {
    const previous = undoStack.value.pop();
    if (!previous) return;
    redoStack.value.push(snapshot());
    applySnapshot(previous);
  }
  function redo() {
    const next = redoStack.value.pop();
    if (!next) return;
    undoStack.value.push(snapshot());
    applySnapshot(next);
  }
  function overlayPayload(): ThemeCustomizerOverlay {
    const settings: Record<string, unknown> = {};
    for (const setting of declaredSettings.value) {
      if (
        saved.value &&
        JSON.stringify(settingsDraft[setting.key]) !== JSON.stringify(saved.value.settings[setting.key])
      ) {
        settings[setting.key] = settingsDraft[setting.key];
      }
    }
    const identity: ThemeCustomizerOverlay["identity"] = {};
    if (saved.value) {
      if (identityDraft.site_name !== saved.value.identity.site_name) identity.site_name = identityDraft.site_name;
      if (identityDraft.tagline !== saved.value.identity.tagline) identity.tagline = identityDraft.tagline;
      if (identityDraft.logo_media_id !== saved.value.identity.logo_media_id)
        identity.logo_media_id = identityDraft.logo_media_id;
    }
    const locations: Record<string, string | null> = {};
    for (const [location, menuId] of Object.entries(locationDraft)) {
      if (!saved.value || saved.value.locations[location] !== menuId) locations[location] = menuId;
    }
    const areas: ThemeCustomizerOverlay["areas"] = {};
    for (const area of contentAreas.value) {
      const draft = areaDraft[area.key];
      const baseline = saved.value?.areas[area.key];
      if (!draft || !baseline) continue;
      const fieldsChanged = JSON.stringify(draft.fields) !== JSON.stringify(baseline.fields);
      if (draft.enabled !== baseline.enabled || fieldsChanged) {
        areas[area.key] = { is_enabled: draft.enabled, fields: draft.fields };
      }
    }
    const parts: ThemeCustomizerOverlay["parts"] = {};
    for (const part of templateParts.value) {
      const draft = partDraft[part.key];
      const baseline = saved.value?.parts[part.key];
      if (draft && baseline && JSON.stringify(draft) !== JSON.stringify(baseline)) {
        parts[part.key] = { settings: draft };
      }
    }
    const tokens =
      saved.value && JSON.stringify(tokensDraft.value) !== JSON.stringify(saved.value.tokens)
        ? tokensDraft.value
        : undefined;
    const cssChanged =
      saved.value &&
      (settingsDraft[cssKey] !== saved.value.settings[cssKey] ||
        (advanced.value?.enabled ?? true) !== saved.value.enabled);
    const customCss = cssChanged ? (advanced.value?.enabled === false ? "" : advancedCss.value) : undefined;
    return {
      settings,
      identity,
      locations,
      areas,
      parts,
      tokens,
      custom_css: customCss,
      files: Object.keys(fileDrafts.value).length ? fileDrafts.value : undefined,
    };
  }
  function onFileDrafts(files: Record<string, string>) {
    fileDrafts.value = files;
    schedulePreview();
  }
  function leaveCustomizer() {
    if (activeRail.value === "Theme Files" && filesWorkspace.value && !filesWorkspace.value.confirmLeave()) return;
    if (
      dirty.value &&
      saved.value &&
      activeRail.value === "Advanced" &&
      !window.confirm("Discard unsaved changes and leave?")
    )
      return;
    router.visit(adminUrl("/themes"));
  }
  function seedFromConfiguration(payload: ThemeConfigurationPayload) {
    configuration.value = payload;
    for (const setting of payload.settings) {
      settingsDraft[setting.key] =
        setting.value ?? setting.definition.default ?? (setting.type === "boolean" ? false : "");
    }
    for (const row of payload.location_assignments) {
      locationDraft[row.location] = row.menu_id;
    }
    for (const area of payload.content_areas) {
      const fields: Record<string, unknown> = {};
      for (const field of area.field_schema ?? []) {
        fields[field.key] =
          area.field_values?.[field.key] ?? field.default ?? (field.type === "boolean" ? false : "");
      }
      areaDraft[area.key] = { enabled: area.is_enabled, fields };
    }
    for (const part of payload.template_parts) {
      const values: Record<string, unknown> = {};
      for (const field of part.settings_schema ?? []) {
        values[field.key] =
          part.settings_values?.[field.key] ?? field.default ?? (field.type === "boolean" ? false : "");
      }
      partDraft[part.key] = values;
    }
    tokensDraft.value = clone(payload.tokens ?? {});
  }
  async function loadIdentity() {
    try {
      const [general, branding] = await Promise.all([getSettingsGroup("general"), getSettingsGroup("branding")]);
      const siteName = general.settings.find((setting) => setting.key === "general.site_name")?.value;
      const tagline = general.settings.find((setting) => setting.key === "general.tagline")?.value;
      const logo = branding.settings.find((setting) => setting.key === "branding.logo_media_id")?.value;
      identityDraft.site_name = typeof siteName === "string" ? siteName : "";
      identityDraft.tagline = typeof tagline === "string" ? tagline : "";
      identityDraft.logo_media_id = typeof logo === "string" && logo !== "" ? logo : null;
      try {
        const reading = await getSettingsGroup("reading");
        const display = reading.settings.find((setting) => setting.key === "reading.homepage_display")?.value;
        const perPage = reading.settings.find((setting) => setting.key === "reading.posts_per_page")?.value;
        readingDraft.homepage_display = typeof display === "string" ? display : "latest_posts";
        readingDraft.posts_per_page = typeof perPage === "number" ? perPage : Number(perPage ?? 10) || 10;
      } catch {
        readingDraft.homepage_display = "latest_posts";
        readingDraft.posts_per_page = 10;
      }
    } catch {
      identityDraft.site_name = theme.value?.name ?? "";
      identityDraft.tagline = "";
      identityDraft.logo_media_id = null;
    }
  }
  async function ensurePreview() {
    if (!theme.value) return;
    if (!theme.value.is_active && !previewToken.value && overlayPayload().custom_css === undefined) {
      previewPath.value = `${(theme.value.site_preview_path || `/theme-preview/${theme.value.id}`).replace(/\/$/, "")}/`;
      previewReady.value = true;
      previewKey.value += 1;
      return;
    }
    try {
      if (!previewToken.value) {
        const started = await startThemeCustomizerPreview(theme.value.id, overlayPayload());
        previewToken.value = started.token;
        previewPath.value = started.preview_path;
      } else {
        const updated = await updateThemeCustomizerPreview(theme.value.id, previewToken.value, overlayPayload());
        previewPath.value = updated.preview_path;
      }
      previewReady.value = true;
      previewKey.value += 1;
    } catch (err) {
      previewPath.value = theme.value.site_preview_path
        ? `${theme.value.site_preview_path.replace(/\/$/, "")}/?data=live`
        : `/theme-preview/${theme.value.id}/?data=live`;
      previewReady.value = true;
      previewKey.value += 1;
      error.value =
        err instanceof Error ? err.message : "Live draft preview is unavailable; showing the saved theme.";
    }
  }
  function schedulePreview() {
    if (loading.value || applyingHistory.value) return;
    if (overlayTimer) clearTimeout(overlayTimer);
    overlayTimer = setTimeout(() => {
      void ensurePreview();
    }, 350);
  }
  async function load() {
    loading.value = true;
    error.value = "";
    try {
      theme.value = await getTheme(props.themeId);
      const payload = await getThemeConfiguration(props.themeId);
      seedFromConfiguration(payload);
      advanced.value = await themeAdvanced(props.themeId).catch(() => null);
      if (advanced.value) settingsDraft[cssKey] = advanced.value.css;
      await loadIdentity();
      if (canViewNavigation.value) {
        try {
          menus.value = (await listMenus({ sort: "name", per_page: 100 })).items;
        } catch {
          menus.value = [];
        }
      }
      try {
        const [pageRows, postRows] = await Promise.all([
          listContents({ content_type: "page", status: "published", per_page: 100 }),
          listContents({ content_type: "post", status: "published", per_page: 20 }),
        ]);
        pages.value = pageRows.items;
        posts.value = postRows.items;
      } catch {
        pages.value = [];
        posts.value = [];
      }
      saved.value = snapshot();
      undoStack.value = [];
      redoStack.value = [];
      await ensurePreview();
      if (!openSection.value && accordion.value[0]) openSection.value = accordion.value[0].name;
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Unable to load this theme.";
    } finally {
      loading.value = false;
    }
  }
  function normalizeSettingValue(setting: SettingRow, value: unknown): unknown {
    if (setting.type === "boolean" || setting.type === "toggle") return Boolean(value);
    if (setting.type === "number" || setting.type === "slider")
      return value === "" || value === null ? null : Number(value);
    if (value === undefined) return setting.definition.default ?? "";
    return value;
  }
  async function save() {
    if (!theme.value || saving.value || !canSave.value || !saved.value) return;
    saving.value = true;
    message.value = "";
    error.value = "";
    try {
      const changes: Partial<AdvancedTheme> = {};
      if (advanced.value) {
        if (advanced.value.script !== saved.value.script) changes.script = advanced.value.script;
        if (advanced.value.enabled !== saved.value.enabled) changes.enabled = advanced.value.enabled;
        if (settingsDraft[cssKey] !== saved.value.settings[cssKey]) changes.css = advancedCss.value;
      }
      if (Object.keys(changes).length) {
        advanced.value = await themeAdvanced(theme.value.id, changes);
        settingsDraft[cssKey] = advanced.value.css;
        saved.value.settings[cssKey] = advanced.value.css;
        saved.value.script = advanced.value.script;
        saved.value.enabled = advanced.value.enabled;
        // Code-only saves should never require access to global settings.
        if (!dirty.value) {
          undoStack.value = [];
          redoStack.value = [];
          message.value =
            changes.script !== undefined ? "Saved. Script remains an undeployed draft." : "Theme changes saved.";
          await ensurePreview();
          return;
        }
      }
      if (canUpdateSettings.value) {
        const general = await getSettingsGroup("general");
        const branding = await getSettingsGroup("branding");
        if (
          identityDraft.site_name !== saved.value.identity.site_name ||
          identityDraft.tagline !== saved.value.identity.tagline
        ) {
          const values = Object.fromEntries(
            general.settings
              .filter((setting) => !setting.read_only)
              .map((setting) => [setting.key, setting.value ?? null]),
          );
          values["general.site_name"] = identityDraft.site_name;
          values["general.tagline"] = identityDraft.tagline;
          await updateSettingsGroup("general", values);
        }
        if (identityDraft.logo_media_id !== saved.value.identity.logo_media_id) {
          const values = Object.fromEntries(
            branding.settings
              .filter((setting) => !setting.read_only)
              .map((setting) => [setting.key, setting.value ?? null]),
          );
          values["branding.logo_media_id"] = identityDraft.logo_media_id;
          await updateSettingsGroup("branding", values);
        }
        if (
          readingDraft.homepage_display !== saved.value.reading.homepage_display ||
          readingDraft.posts_per_page !== saved.value.reading.posts_per_page
        ) {
          const reading = await getSettingsGroup("reading");
          const values = Object.fromEntries(
            reading.settings
              .filter((setting) => !setting.read_only)
              .map((setting) => [setting.key, setting.value ?? null]),
          );
          values["reading.homepage_display"] = readingDraft.homepage_display;
          values["reading.posts_per_page"] = readingDraft.posts_per_page;
          await updateSettingsGroup("reading", values);
        }
      }

      if (canManageThemeSettings.value) {
        const dirtySettings: Record<string, unknown> = {};
        for (const setting of declaredSettings.value) {
          if (
            !(advanced.value && setting.key === cssKey) &&
            JSON.stringify(settingsDraft[setting.key]) !== JSON.stringify(saved.value.settings[setting.key])
          ) {
            dirtySettings[setting.key] = normalizeSettingValue(setting, settingsDraft[setting.key]);
          }
        }
        if (Object.keys(dirtySettings).length) {
          await updateThemeSettings(theme.value.id, dirtySettings);
        }
      }

      if (canManageThemeLocations.value) {
        for (const row of locationRows.value) {
          const next = locationDraft[row.location] ?? null;
          if (next === (saved.value.locations[row.location] ?? null)) continue;
          if (next) await assignThemeLocation(theme.value.id, row.location, next);
          else await unassignThemeLocation(theme.value.id, row.location);
        }
      }

      if (canManageThemeAreas.value) {
        for (const area of contentAreas.value) {
          const draft = areaDraft[area.key];
          const baseline = saved.value.areas[area.key];
          if (!draft || !baseline) continue;
          const fieldsChanged = JSON.stringify(draft.fields) !== JSON.stringify(baseline.fields);
          if (draft.enabled === baseline.enabled && !fieldsChanged) continue;
          if (area.mode === "fields") {
            await updateThemeContentArea(theme.value.id, area.key, {
              fields: { ...draft.fields },
              is_enabled: draft.enabled,
            });
          } else {
            await updateThemeContentArea(theme.value.id, area.key, { is_enabled: draft.enabled });
          }
        }
      }

      if (canManageThemeParts.value) {
        for (const part of templateParts.value) {
          if (part.type !== "framework") continue;
          const draft = partDraft[part.key];
          const baseline = saved.value.parts[part.key];
          if (!draft || JSON.stringify(draft) === JSON.stringify(baseline)) continue;
          await updateThemeTemplatePartSettings(theme.value.id, part.key, { ...draft });
        }
      }

      if (
        canUpdateDesignSystem.value &&
        JSON.stringify(tokensDraft.value) !== JSON.stringify(saved.value.tokens)
      ) {
        await updateThemeDesignTokens(theme.value.id, tokensDraft.value);
      }

      const payload = await getThemeConfiguration(theme.value.id);
      seedFromConfiguration(payload);
      await loadIdentity();
      saved.value = snapshot();
      undoStack.value = [];
      redoStack.value = [];
      message.value =
        changes.script !== undefined ? "Saved. Script remains an undeployed draft." : "Theme changes saved.";
      await ensurePreview();
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Could not save theme changes.";
    } finally {
      saving.value = false;
    }
  }
  function discard() {
    if (!saved.value) return;
    remember();
    applySnapshot(saved.value);
    message.value = "Unsaved changes discarded.";
  }
  function resetSetting(setting: SettingRow) {
    remember();
    settingsDraft[setting.key] = setting.definition.default ?? (setting.type === "boolean" ? false : "");
  }
  function resetSettingKey(key: string) {
    const setting = declaredSettings.value.find((row) => row.key === key);
    if (setting) resetSetting(setting);
  }
  function resetThemeSection(section: ThemeSettingsSection) {
    remember();
    for (const key of section.fields) {
      const setting = declaredSettings.value.find((row) => row.key === key);
      if (setting)
        settingsDraft[setting.key] = setting.definition.default ?? (setting.type === "boolean" ? false : "");
    }
    if (section.key === "site_identity" && saved.value) {
      identityDraft.site_name = saved.value.identity.site_name;
      identityDraft.tagline = saved.value.identity.tagline;
      identityDraft.logo_media_id = saved.value.identity.logo_media_id;
    }
    if (["colors", "typography", "layout", "buttons"].includes(section.key)) {
      const defaults = configuration.value?.token_defaults ?? {};
      for (const category of section.token_categories) {
        if (defaults[category])
          tokensDraft.value = { ...tokensDraft.value, [category]: clone(defaults[category]) };
      }
    }
    if (section.key === "menus" && saved.value) {
      Object.assign(locationDraft, clone(saved.value.locations));
    }
  }
  function restoreThemeDefaults() {
    remember();
    for (const setting of declaredSettings.value) {
      settingsDraft[setting.key] = setting.definition.default ?? (setting.type === "boolean" ? false : "");
    }
    tokensDraft.value = clone(configuration.value?.token_defaults ?? tokensDraft.value);
  }
  function updateToken(
    category: string,
    key: string,
    value: unknown,
    breakpoint?: "desktop" | "tablet" | "mobile",
  ) {
    const current = tokensDraft.value[category]?.[key] ?? { label: key, value: "" };
    if (breakpoint && breakpoint !== "desktop" && category === "typography") {
      const responsive = { ...((current.responsive as Record<string, unknown>) ?? {}) };
      responsive[breakpoint] =
        value && typeof value === "object" ? { fontSize: (value as Record<string, string>).fontSize } : value;
      tokensDraft.value = {
        ...tokensDraft.value,
        [category]: {
          ...tokensDraft.value[category],
          [key]: { ...current, responsive },
        },
      };
      return;
    }
    tokensDraft.value = {
      ...tokensDraft.value,
      [category]: {
        ...tokensDraft.value[category],
        [key]: { ...current, value },
      },
    };
  }
  function onLogoConfirm(items: ContentMediaAssociation[]) {
    remember();
    identityDraft.logo_media_id = items[0]?.id ?? null;
    logoPickerOpen.value = false;
  }
  function openPreview() {
    window.open(theme.value?.is_active ? "/" : previewSrc.value || "/", "_blank", "noopener");
  }
  function setRail(name: string) {
    if (
      activeRail.value === "Theme Files" &&
      name !== "Theme Files" &&
      filesWorkspace.value &&
      !filesWorkspace.value.confirmLeave()
    ) {
      return;
    }
    panelOpen.value = true;
    if (name === activeRail.value) return;
    activeRail.value = name;
    if (name === "Theme Settings") openSection.value = themeSettingsSections.value[0]?.name ?? "Site Identity";
  }
  observe(
    [
      settingsDraft,
      () => advanced.value?.enabled,
      identityDraft,
      locationDraft,
      areaDraft,
      partDraft,
      tokensDraft,
      readingDraft,
    ],
    () => schedulePreview(),
    { deep: true },
  );
  mount(() => {
    document.documentElement.classList.add("theme-customizer-open");
    void load();
  });
  cleanupEffect(() => {
    document.documentElement.classList.remove("theme-customizer-open");
    if (overlayTimer) clearTimeout(overlayTimer);
    if (theme.value && previewToken.value) {
      void clearThemeCustomizerPreview(theme.value.id, previewToken.value);
    }
  });
  const bindings = {
    developerMode,
    props,
    advanced,
    cssKey,
    advancedCss,
    canManageThemeSettings,
    canManageThemeLocations,
    canManageThemeAreas,
    canManageThemeParts,
    canUpdateSettings,
    canViewNavigation,
    canUpdateDesignSystem,
    canUpdateThemes,
    canExportThemes,
    theme,
    configuration,
    menus,
    pages,
    posts,
    loading,
    saving,
    message,
    error,
    viewport,
    openSection,
    activeRail,
    panelOpen,
    previewKey,
    previewToken,
    previewPath,
    previewReady,
    logoPickerOpen,
    filesWorkspace,
    fileDrafts,
    settingsDraft,
    identityDraft,
    locationDraft,
    areaDraft,
    partDraft,
    tokensDraft,
    readingDraft,
    saved,
    undoStack,
    redoStack,
    applyingHistory,
    overlayTimer,
    lastRememberAt,
    previewWidth,
    declaredSettings,
    contentAreas,
    templateParts,
    locationRows,
    themeSettingsSections,
    settingGroups,
    headerParts,
    footerParts,
    otherParts,
    accordion,
    dirty,
    canSave,
    previewSrc,
  };
  return ($slots) => {
    const {
      developerMode,
      props,
      advanced,
      cssKey,
      advancedCss,
      canManageThemeSettings,
      canManageThemeLocations,
      canManageThemeAreas,
      canManageThemeParts,
      canUpdateSettings,
      canViewNavigation,
      canUpdateDesignSystem,
      canUpdateThemes,
      canExportThemes,
      theme,
      configuration,
      menus,
      pages,
      posts,
      loading,
      saving,
      message,
      error,
      viewport,
      openSection,
      activeRail,
      panelOpen,
      previewKey,
      previewToken,
      previewPath,
      previewReady,
      logoPickerOpen,
      filesWorkspace,
      fileDrafts,
      settingsDraft,
      identityDraft,
      locationDraft,
      areaDraft,
      partDraft,
      tokensDraft,
      readingDraft,
      saved,
      undoStack,
      redoStack,
      applyingHistory,
      overlayTimer,
      lastRememberAt,
      previewWidth,
      declaredSettings,
      contentAreas,
      templateParts,
      locationRows,
      themeSettingsSections,
      settingGroups,
      headerParts,
      footerParts,
      otherParts,
      accordion,
      dirty,
      canSave,
      previewSrc,
    } = viewValues(bindings);
    const { themeId } = props;
    return (
      <>
        <Head title={`Customize ${theme?.name ?? "Theme"}`} />
        <AppShell variant="header">
          <AppContent className="!m-0 !h-[100dvh] !min-h-0 !max-w-none !gap-0 !overflow-hidden !rounded-none">
            <div className="customizer flex min-h-0 flex-1 flex-col overflow-hidden bg-[#f8f7fb] text-[#111127]">
              <header className="editor-topbar z-20 flex h-14 shrink-0 items-center gap-2 bg-[#19142f] px-3 lg:gap-5 lg:px-5 text-white shadow-md">
                <a
                  href={adminUrl("/themes")}
                  className="flex shrink-0 items-center gap-3 text-[15px] font-semibold"
                  onClick={($event: any) => {
                    $event.preventDefault();
                    (leaveCustomizer as Function)($event);
                  }}
                >
                  <BrandIcon className="size-8 rounded-[9px]" />
                  <span>Branble CMS</span>
                </a>
                <span className="h-7 w-px bg-white/25" />
                <div className="shrink-0 text-sm font-medium">Theme Customizer</div>
                <div className="ml-3 inline-flex h-10 min-w-[240px] items-center gap-2 rounded-lg bg-white px-3 text-left text-sm font-semibold text-[#16132a] shadow-sm">
                  <Palette className="size-4 text-violet-700" />
                  <span className="truncate">
                    {theme?.name ?? "Theme"}
                    {" ("}
                    {theme?.is_active ? "Active" : "Installed"})
                  </span>
                  <ChevronDown className="ml-auto size-4 opacity-40" />
                </div>
                <div className="mx-auto flex h-10 items-center rounded-xl bg-white/10 p-1">
                  {each(
                    [
                      { key: "desktop", icon: Monitor },
                      { key: "tablet", icon: Tablet },
                      { key: "mobile", icon: Smartphone },
                    ],
                    (device, __index) => (
                      <button
                        key={device.key}
                        className={cx(
                          "grid h-8 w-11 place-items-center rounded-md",
                          cx(
                            viewport === device.key
                              ? "bg-violet-600 text-white"
                              : "text-white/70 hover:bg-white/10",
                          ),
                        )}
                        aria-label={`${device.key} preview`}
                        onClick={($event: any) => {
                          bindings.viewport.value = device.key as "desktop" | "tablet" | "mobile";
                        }}
                      >
                        <Dynamic as={device.icon} className="size-[18px]" />
                      </button>
                    ),
                  )}
                </div>
                <div className="flex h-10 shrink-0 items-center overflow-hidden rounded-xl bg-white/10">
                  <button
                    className="grid h-full w-11 place-items-center hover:bg-white/10"
                    title="Undo"
                    disabled={!undoStack.length}
                    onClick={undo}
                  >
                    <Undo2 className="size-4" />
                  </button>
                  <button
                    className="grid h-full w-11 place-items-center hover:bg-white/10"
                    title="Redo"
                    disabled={!redoStack.length}
                    onClick={redo}
                  >
                    <Redo2 className="size-4" />
                  </button>
                </div>
                <button
                  className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-[#17142c] hover:bg-violet-50"
                  onClick={openPreview}
                >
                  <ArrowUpRight className="size-4" />
                  {"Preview Site "}
                </button>
                <button
                  className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-[#17142c] hover:bg-violet-50"
                  onClick={discard}
                >
                  <RotateCcw className="size-4" />
                  {"Reset "}
                </button>
                <button
                  className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-gradient-to-r from-[#7f25f2] to-[#5910d8] px-4 text-sm font-semibold text-white shadow disabled:opacity-60"
                  disabled={saving || !canSave}
                  onClick={save}
                >
                  <SlidersHorizontal className="size-4" />
                  {saving ? "Saving…" : dirty ? "Save Changes" : "Saved"}
                </button>
              </header>
              <div className="flex min-h-0 flex-1 overflow-hidden">
                <nav className="flex w-[86px] shrink-0 flex-col items-center gap-1 overflow-y-auto [scrollbar-width:none] bg-gradient-to-b from-[#211a3b] to-[#17152e] px-1.5 py-3 text-white">
                  <button
                    className="mb-3 grid size-10 place-items-center rounded-lg text-white/75 hover:bg-white/10"
                    title="Close customizer"
                    onClick={leaveCustomizer}
                  >
                    <X className="size-5" />
                  </button>
                  {each(
                    [
                      { name: "Customize", icon: SlidersHorizontal },
                      { name: "Theme Settings", icon: Settings },
                      { name: "Theme Files", icon: Folder },
                      { name: "Advanced", icon: Code2 },
                      { name: "AI Agent", icon: Sparkles },
                    ],
                    (item, __index) => (
                      <button
                        key={item.name}
                        className={cx(
                          "flex w-full shrink-0 flex-col items-center gap-1 rounded-lg px-1 py-3 text-[10px] font-medium leading-tight",
                          cx(
                            panelOpen && activeRail === item.name
                              ? "bg-gradient-to-r from-[#8628f4] to-[#5d19d8] shadow-lg"
                              : "text-white/80 hover:bg-white/10",
                          ),
                        )}
                        aria-expanded={panelOpen && activeRail === item.name}
                        onClick={($event: any) => {
                          setRail(item.name);
                        }}
                      >
                        <Dynamic as={item.icon} className="size-5" />
                        <span className="text-center">{item.name}</span>
                      </button>
                    ),
                  )}
                </nav>
                <ThemeAgentPanel
                  style={{ display: activeRail === "AI Agent" && panelOpen ? undefined : "none" }}
                  theme={theme}
                  onCollapse={($event: any) => {
                    bindings.panelOpen.value = false;
                  }}
                />
                {activeRail === "Theme Files" ? (
                  <ThemeFilesWorkspace
                    style={{ display: panelOpen ? undefined : "none" }}
                    onCollapse={($event: any) => {
                      bindings.panelOpen.value = false;
                    }}
                    ref={scopeRef(bindings.filesWorkspace)}
                    themeId={themeId}
                    canUpdate={canUpdateThemes}
                    canExport={canExportThemes}
                    onClose={leaveCustomizer}
                    onDrafts={onFileDrafts}
                  />
                ) : activeRail === "Advanced" ? (
                  <ThemeAdvancedPanel
                    style={{ display: panelOpen ? undefined : "none" }}
                    onCollapse={($event: any) => {
                      bindings.panelOpen.value = false;
                    }}
                    theme={theme}
                    advanced={advanced}
                    css={advancedCss}
                    baseline={saved}
                    canEdit={canManageThemeSettings}
                    busy={saving}
                    loading={loading}
                    onEdit={editAdvanced}
                    onSave={save}
                    onClose={leaveCustomizer}
                    onRefresh={ensurePreview}
                  />
                ) : activeRail !== "AI Agent" ? (
                  <CustomizerSidebar
                    style={{ display: panelOpen ? undefined : "none" }}
                    onCollapse={($event: any) => {
                      bindings.panelOpen.value = false;
                    }}
                    title={activeRail}
                    theme={theme}
                    thumbnail={advanced?.thumbnail}
                    onClose={leaveCustomizer}
                  >
                    {loading ? (
                      <CustomizePanelSkeleton className="px-1" />
                    ) : error && !configuration ? (
                      <p className="rounded-2xl bg-red-50 p-3 text-[12px] text-red-700">{error}</p>
                    ) : activeRail === "Theme Settings" ? (
                      <ThemeSettingsPanel
                        sections={themeSettingsSections}
                        settings={declaredSettings}
                        settingsDraft={settingsDraft}
                        identityDraft={identityDraft}
                        locationDraft={locationDraft}
                        locationRows={locationRows}
                        menus={menus}
                        contentAreas={contentAreas}
                        areaDraft={areaDraft}
                        templateParts={templateParts}
                        partDraft={partDraft}
                        tokens={tokensDraft}
                        tokenDefaults={configuration?.token_defaults ?? {}}
                        viewport={viewport}
                        pages={pages}
                        posts={posts}
                        reading={readingDraft}
                        orphaned={configuration?.orphaned_settings ?? []}
                        compatibility={configuration?.compatibility ?? {}}
                        canUpdateSettings={canUpdateSettings}
                        canManageThemeSettings={canManageThemeSettings}
                        canManageThemeLocations={canManageThemeLocations}
                        canManageThemeAreas={canManageThemeAreas}
                        canManageThemeParts={canManageThemeParts}
                        canUpdateDesignSystem={canUpdateDesignSystem}
                        themeId={themeId}
                        onRemember={remember}
                        onUpdateSetting={(key: any, value: any) => (settingsDraft[key] = value)}
                        onResetSetting={resetSettingKey}
                        onResetSection={resetThemeSection}
                        onRestoreDefaults={restoreThemeDefaults}
                        onUpdateIdentity={(patch: any) => Object.assign(identityDraft, patch)}
                        onPickLogo={($event: any) => {
                          bindings.logoPickerOpen.value = true;
                        }}
                        onUpdateLocation={(location: string, menuId: any) => (locationDraft[location] = menuId)}
                        onUpdateArea={(key: any, patch: any) => {
                          if (patch.enabled !== undefined) areaDraft[key].enabled = patch.enabled;
                          if (patch.fields) areaDraft[key].fields = patch.fields;
                        }}
                        onUpdatePart={(key: any, field: string, value: any) => (partDraft[key][field] = value)}
                        onUpdateToken={updateToken}
                        onUpdateReading={(patch: any) => Object.assign(readingDraft, patch)}
                      />
                    ) : (
                      <section className="space-y-2">
                        {each(accordion, (section, __index) => (
                          <CustomizerSection
                            key={section.id}
                            title={section.name}
                            icon={section.icon}
                            expanded={openSection === section.name}
                            onToggle={($event: any) => {
                              bindings.openSection.value = openSection === section.name ? "" : section.name;
                            }}
                          >
                            <div className="space-y-3">
                              {section.id === "identity" ? (
                                <>
                                  <label className="block px-2 text-[13px] font-semibold text-[#232136]">
                                    {" Site Title "}
                                    <input
                                      className="mt-1.5 h-10 w-full rounded-xl border-0 bg-[#f4f2f8] px-3 text-[13px] outline-none focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)]"
                                      value={identityDraft.site_name}
                                      disabled={!canUpdateSettings}
                                      onFocus={remember}
                                      onInput={($event: any) => {
                                        identityDraft.site_name = ($event.target as HTMLInputElement).value;
                                      }}
                                    />
                                  </label>
                                  <label className="block px-2 text-[13px] font-semibold text-[#232136]">
                                    {" Tagline "}
                                    <textarea
                                      className="mt-1.5 min-h-16 w-full rounded-xl border-0 bg-[#f4f2f8] p-3 text-[13px] outline-none focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)]"
                                      value={identityDraft.tagline}
                                      disabled={!canUpdateSettings}
                                      onFocus={remember}
                                      onInput={($event: any) => {
                                        identityDraft.tagline = ($event.target as HTMLTextAreaElement).value;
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
                                            bindings.logoPickerOpen.value = true;
                                          }}
                                        >
                                          Change
                                        </button>
                                        <button
                                          className="text-[11px] text-[#6d687c]"
                                          disabled={!canUpdateSettings}
                                          onClick={($event: any) => {
                                            remember();
                                            identityDraft.logo_media_id = null;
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
                                          bindings.logoPickerOpen.value = true;
                                        }}
                                      >
                                        Select Logo
                                      </button>
                                    )}
                                  </div>
                                </>
                              ) : section.id.startsWith("settings:") ? (
                                <>
                                  {each(
                                    settingGroups.find((group) => `settings:${group.key}` === section.id)
                                      ?.fields ?? [],
                                    (setting, __index) => (
                                      <div key={setting.key} className="space-y-1 px-2">
                                        <ThemeFieldControl
                                          field={fieldDefinition(setting)}
                                          modelValue={settingsDraft[setting.key]}
                                          disabled={!canManageThemeSettings}
                                          onUpdateModelValue={($event: any) => {
                                            remember();
                                            settingsDraft[setting.key] = $event;
                                          }}
                                        />
                                        <button
                                          className="text-[10px] font-medium text-[#8a84a0] hover:text-violet-700"
                                          disabled={!canManageThemeSettings}
                                          onClick={($event: any) => {
                                            resetSetting(setting);
                                          }}
                                        >
                                          Reset to default
                                        </button>
                                      </div>
                                    ),
                                  )}
                                </>
                              ) : section.id === "header" || section.id === "footer" || section.id === "parts" ? (
                                <>
                                  {each(
                                    section.id === "header"
                                      ? headerParts
                                      : section.id === "footer"
                                        ? footerParts
                                        : otherParts,
                                    (part, __index) => (
                                      <div key={part.key} className="space-y-2 rounded-2xl bg-[#f7f5fb] p-3">
                                        <div className="flex items-center justify-between gap-2">
                                          <p className="text-[12px] font-bold">{part.name}</p>
                                          <span className="text-[10px] uppercase tracking-wide text-[#8a859f]">
                                            {part.type}
                                          </span>
                                        </div>
                                        {part.description ? (
                                          <p className="text-[11px] leading-4 text-[#8a84a0]">
                                            {part.description}
                                          </p>
                                        ) : null}
                                        {part.type === "framework" ? (
                                          <>
                                            {each(part.settings_schema ?? [], (field, __index) => (
                                              <ThemeFieldControl
                                                key={field.key}
                                                field={field}
                                                modelValue={partDraft[part.key]?.[field.key]}
                                                disabled={!canManageThemeParts}
                                                onUpdateModelValue={($event: any) => {
                                                  remember();
                                                  partDraft[part.key][field.key] = $event;
                                                }}
                                              />
                                            ))}
                                            {!(part.settings_schema ?? []).length ? (
                                              <p className="text-[11px] text-[#8a84a0]">
                                                This part has no editable settings.
                                              </p>
                                            ) : null}
                                          </>
                                        ) : developerMode && part.document_id ? (
                                          <a
                                            className="inline-flex text-[11px] font-semibold text-violet-700"
                                            href={adminUrl(`/builder/${part.document_id}/edit`)}
                                          >
                                            {" Edit in Theme Builder "}
                                          </a>
                                        ) : null}
                                      </div>
                                    ),
                                  )}
                                </>
                              ) : section.id === "menus" ? (
                                <>
                                  {each(locationRows, (row, __index) => (
                                    <label
                                      key={row.location}
                                      className="block px-2 text-[13px] font-semibold text-[#232136]"
                                    >
                                      {row.name || row.location}{" "}
                                      <select
                                        className="mt-1.5 h-10 w-full rounded-xl border-0 bg-[#f4f2f8] px-3 text-[13px] outline-none focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)]"
                                        value={locationDraft[row.location] ?? ""}
                                        disabled={!canManageThemeLocations}
                                        onChange={($event: any) => {
                                          remember();
                                          locationDraft[row.location] =
                                            ($event.target as HTMLSelectElement).value || null;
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
                                  <a
                                    className="px-2 text-[11px] font-semibold text-violet-700"
                                    href={adminUrl("/navigation")}
                                  >
                                    Open Navigation Manager
                                  </a>
                                </>
                              ) : section.id === "areas" ? (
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
                                            remember();
                                            areaDraft[area.key].enabled = !areaDraft[area.key].enabled;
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
                                                remember();
                                                areaDraft[area.key].fields[field.key] = $event;
                                              }}
                                            />
                                          ))}
                                        </>
                                      ) : developerMode && area.document_id ? (
                                        <a
                                          className="inline-flex text-[11px] font-semibold text-violet-700"
                                          href={adminUrl(`/builder/${area.document_id}/edit`)}
                                        >
                                          {" Edit composition in Builder "}
                                        </a>
                                      ) : (
                                        <a
                                          className="inline-flex text-[11px] font-semibold text-violet-700"
                                          href={adminUrl(`/themes/${themeId}/content-areas`)}
                                        >
                                          {" Open Content Areas "}
                                        </a>
                                      )}
                                    </div>
                                  ))}
                                </>
                              ) : null}
                            </div>
                          </CustomizerSection>
                        ))}
                      </section>
                    )}
                  </CustomizerSidebar>
                ) : null}
                {activeRail !== "Theme Files" || !panelOpen ? (
                  <main className="customizer-preview relative min-h-0 min-w-0 flex-1 overflow-hidden bg-[#eceaf3]">
                    {message || error ? (
                      <div
                        className="absolute right-5 top-4 z-40 rounded-2xl bg-white px-4 py-2 text-sm shadow-[0_8px_24px_rgba(28,20,48,.12)]"
                        onClick={($event: any) => {
                          bindings.message.value = "";
                          bindings.error.value = "";
                        }}
                      >
                        <span>{message || error}</span>
                        <button className="ml-3 text-[#807b8e]">×</button>
                      </div>
                    ) : null}
                    <div className="flex h-full items-stretch justify-center overflow-hidden p-0">
                      {previewReady && previewSrc ? (
                        <iframe
                          key={previewKey}
                          title="Theme customizer preview"
                          className="h-full border-0 bg-white shadow-[0_0_20px_rgba(28,20,48,.12)]"
                          style={cssStyle({ width: previewWidth, maxWidth: "100%" })}
                          src={previewSrc}
                        />
                      ) : (
                        <div className="grid h-full w-full place-items-center text-sm text-[#6d687c]">
                          Loading theme preview…
                        </div>
                      )}
                    </div>
                  </main>
                ) : null}
              </div>
            </div>
          </AppContent>
        </AppShell>
        <MediaPicker
          open={logoPickerOpen}
          multiple={false}
          selected={
            identityDraft.logo_media_id
              ? [{ id: identityDraft.logo_media_id, role: "attachment", sort_order: 0 }]
              : []
          }
          onUpdateOpen={($event: any) => {
            bindings.logoPickerOpen.value = $event;
          }}
          onConfirm={onLogoConfirm}
        />
      </>
    );
  };
});
export default Customize;
