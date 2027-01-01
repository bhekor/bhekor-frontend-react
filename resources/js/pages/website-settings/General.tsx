import { screen, viewValues, scopeRef, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { useDeveloperMode } from "@/composables/useDeveloperMode";
import InputError from "@/components/InputError";
import MediaPicker from "@/components/media/MediaPicker";
import { Button } from "@/components/controls";
import { ConfirmDialog } from "@/components/controls";
import { Input } from "@/components/controls";
import type { SelectOption } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import { useUnsavedChanges } from "@/composables/useUnsavedChanges";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import { getMedia, mediaFileUrl } from "@/lib/media-api";
import { batchSettings, getSettingsGroup } from "@/lib/settings-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { SharedData } from "@/types";
import type { ContentMediaAssociation } from "@/types/media";
import type { SettingMediaSummary, SettingsGroup } from "@/types/settings";
import { Head, router } from "@inertiajs/react";
import { pageData } from "@/model";

import {
  Activity,
  ExternalLink,
  FileText,
  Globe2,
  Image as ImageIcon,
  Info,
  LayoutGrid,
  Newspaper,
  RotateCcw,
  Save,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { derived, cleanupEffect, mount, field, observe } from "@/model";
import SettingsSelect from "@/components/website-settings/SettingsSelect";
import SettingsHeading from "./SettingsHeading";
import SettingsNav from "./SettingsNav";
import { categories } from "./categories";

const General = screen(function GeneralController(ctx) {
  const developerMode = useDeveloperMode();
  const {
    canViewSettings,
    canUpdateSettings,
    canManageSettings,
    canViewContent,
    canViewMedia,
    canViewDesignSystem,
  } = useCmsPermissions();
  const page = pageData<SharedData>();
  const siteUrl = derived(() => page.props.cms?.site_url ?? "/");
  const adminEmail = derived(() => page.props.auth.user?.email ?? "");
  const runtimeName = derived(() => page.props.cms?.runtime_label ?? "Laravel PHP");
  const cmsVersion = derived(() => page.props.cms?.version || "1.0.0");
  const environmentLabel = derived(() => page.props.cms?.environment || "Production");
  const loading = field(true);
  const saving = field(false);
  const resetting = field(false);
  const forbidden = field(false);
  const error = field("");
  const flash = field("");
  const errors = field<Record<string, string>>({});
  const generalGroup = field<SettingsGroup | null>(null);
  const brandingGroup = field<SettingsGroup | null>(null);
  const values = field<Record<string, unknown>>({});
  const brandValues = field<Record<string, unknown>>({});
  const mediaMeta = field<Record<string, SettingMediaSummary | null>>({});
  const logoPickerOpen = field(false);
  const faviconPickerOpen = field(false);
  const resetConfirmOpen = field(false);
  const snapshot = field("");
  const searchQuery = field("");
  const searchOpen = field(false);
  const searchIndex = field(0);
  const searchRoot = field<HTMLElement | null>(null);
  type SearchHit = { label: string; href: string; icon: typeof Settings; keywords: string };
  type SelectChoice = { value: string; label: string };
  const localeOptions: SelectChoice[] = [
    { value: "en", label: "English (en)" },
    { value: "en_US", label: "English (United States)" },
    { value: "en_GB", label: "English (United Kingdom)" },
    { value: "fr", label: "French (fr)" },
    { value: "es", label: "Spanish (es)" },
  ];
  const timezoneOptions: SelectChoice[] = [
    { value: "Africa/Lagos", label: "(UTC+01:00) Lagos" },
    { value: "UTC", label: "(UTC+00:00) UTC" },
    { value: "Europe/London", label: "(UTC+00:00) London" },
    { value: "America/New_York", label: "(UTC-05:00) New York" },
    { value: "Asia/Dubai", label: "(UTC+04:00) Dubai" },
  ];
  const dateFormatOptions: SelectChoice[] = [
    { value: "M j, Y", label: "Jan 10, 2026" },
    { value: "F j, Y", label: "January 10, 2026" },
    { value: "Y-m-d", label: "2026-01-10" },
    { value: "d/m/Y", label: "10/01/2026" },
  ];
  const timeFormatOptions: SelectChoice[] = [
    { value: "g:i A", label: "10:34 AM" },
    { value: "H:i", label: "10:34" },
    { value: "h:i A", label: "10:34 AM (12-hour)" },
  ];
  const weekOptions: SelectChoice[] = [
    { value: "Monday", label: "Monday" },
    { value: "Sunday", label: "Sunday" },
    { value: "Saturday", label: "Saturday" },
  ];
  const categoryKeywords: Record<string, string> = {
    General: "site name tagline url email language timezone date time week logo favicon",
    "Writing & Publishing": "writing publishing defaults formats",
    Reading: "homepage posts reading display",
    Permalinks: "permalinks urls slugs",
    Media: "uploads images storage sizes",
    Discussion: "comments moderation spam",
    SEO: "metadata sitemap indexing robots",
    Email: "smtp mail notifications",
    Integrations: "api webhooks services",
    "Runtime & System": "runtime cache queue backups php",
  };
  const settingMap = derived(() =>
    Object.fromEntries((generalGroup.value?.settings ?? []).map((setting) => [setting.key, setting])),
  );
  const logoId = derived(() => String(brandValues.value["branding.logo_media_id"] ?? "") || null);
  const faviconId = derived(() => String(brandValues.value["branding.favicon_media_id"] ?? "") || null);
  const formState = derived(() => JSON.stringify({ values: values.value, brandValues: brandValues.value }));
  const isDirty = derived(() => snapshot.value !== "" && snapshot.value !== formState.value);
  useUnsavedChanges(isDirty);
  const searchHits = derived<SearchHit[]>(() => {
    const hits: SearchHit[] = categories.map((category) => ({
      label: category.name,
      href: category.href,
      icon: category.icon,
      keywords: `${category.name} ${categoryKeywords[category.name] ?? ""}`,
    }));
    hits.unshift({ label: "Dashboard", href: "/dashboard", icon: LayoutGrid, keywords: "dashboard home" });
    if (canViewContent.value) {
      hits.push(
        { label: "Posts", href: "/content?type=post", icon: Newspaper, keywords: "posts blog articles" },
        { label: "Pages", href: "/content?type=page", icon: FileText, keywords: "pages" },
      );
    }
    if (canViewMedia.value) {
      hits.push({
        label: "Media Library",
        href: "/media",
        icon: ImageIcon,
        keywords: "media library images files uploads",
      });
    }
    hits.push({ label: "Activity", href: "/activity", icon: Activity, keywords: "activity logs notifications" });
    if (developerMode.value && canViewDesignSystem.value) {
      hits.push({
        label: "Design System",
        href: "/builder/design-system",
        icon: Sparkles,
        keywords: "design tools theme tokens",
      });
    }
    return hits;
  });
  const filteredSearch = derived(() => {
    const query = searchQuery.value.trim().toLowerCase();
    if (!query) return [];
    return searchHits.value
      .filter((hit) => `${hit.label} ${hit.keywords}`.toLowerCase().includes(query))
      .slice(0, 8);
  });
  observe(filteredSearch, () => {
    searchIndex.value = 0;
  });
  function valueFor(key: string, fallback = ""): string {
    const value = values.value[key];
    return value === null || value === undefined || value === "" ? fallback : String(value);
  }
  function setValue(key: string, value: string) {
    values.value = { ...values.value, [key]: value };
    clearFieldError(key);
  }
  function clearFieldError(key: string) {
    if (!errors.value[key]) return;
    const next = { ...errors.value };
    delete next[key];
    errors.value = next;
  }
  function selectOptions(key: string, presets: SelectChoice[], fallback: string): SelectOption[] {
    const current = valueFor(key, fallback);
    if (current && !presets.some((option) => option.value === current)) {
      return [{ value: current, label: current }, ...presets];
    }
    return presets;
  }
  function isHttpUrl(value: string): boolean {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }
  function isImageMime(mime?: string | null): boolean {
    return !mime || mime.toLowerCase().startsWith("image/");
  }
  function validateForm(): boolean {
    const next: Record<string, string> = {};
    const name = valueFor("general.site_name").trim();
    const url = valueFor("general.site_url").trim();
    const email = valueFor("general.admin_email").trim();
    const tagline = valueFor("general.tagline").trim();
    const week = valueFor("general.week_starts_on", "Monday");
    if (!name) next["general.site_name"] = "Site name is required.";
    else if (name.length > 191) next["general.site_name"] = "Site name must be 191 characters or fewer.";
    if (!url) next["general.site_url"] = "Site URL is required.";
    else if (!isHttpUrl(url)) next["general.site_url"] = "Enter a valid URL starting with http:// or https://.";
    if (!email) next["general.admin_email"] = "Administrator email is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      next["general.admin_email"] = "Enter a valid email address.";
    if (tagline.length > 255) next["general.tagline"] = "Tagline must be 255 characters or fewer.";
    if (!weekOptions.some((option) => option.value === week))
      next["general.week_starts_on"] = "Choose Monday, Sunday, or Saturday.";
    for (const key of ["branding.logo_media_id", "branding.favicon_media_id"] as const) {
      const meta = mediaMeta.value[key];
      if (meta?.visibility && meta.visibility !== "public") {
        next[key] = "Choose a public image so it can appear on the website.";
      }
    }
    errors.value = next;
    if (Object.keys(next).length > 0) {
      error.value = "Please correct the highlighted fields.";
      return false;
    }
    return true;
  }
  function groupPayload(group: SettingsGroup, source: Record<string, unknown>) {
    return Object.fromEntries(
      group.settings
        .filter((setting) => !setting.read_only && !setting.sensitive)
        .map((setting) => {
          let value = source[setting.key] ?? null;
          if (typeof value === "string") {
            value = value.trim();
            if ((setting.type === "url" || setting.type === "email") && value === "") value = null;
          }
          return [setting.key, value];
        }),
    );
  }
  function applyGroups(general: SettingsGroup, branding: SettingsGroup) {
    generalGroup.value = general;
    brandingGroup.value = branding;
    values.value = Object.fromEntries(general.settings.map((setting) => [setting.key, setting.value ?? null]));
    if (!String(values.value["general.site_url"] ?? "").trim()) {
      const fallbackUrl = siteUrl.value && siteUrl.value !== "/" ? siteUrl.value : window.location.origin;
      values.value["general.site_url"] = fallbackUrl;
    }
    if (!String(values.value["general.admin_email"] ?? "").trim() && adminEmail.value) {
      values.value["general.admin_email"] = adminEmail.value;
    }
    brandValues.value = Object.fromEntries(
      branding.settings.map((setting) => [setting.key, setting.value ?? null]),
    );
    mediaMeta.value = Object.fromEntries(
      branding.settings
        .filter((setting) => setting.type === "media_uuid")
        .map((setting) => [setting.key, setting.media ?? null]),
    );
    snapshot.value = formState.value;
  }
  async function hydrateMediaVisibility() {
    const keys = ["branding.logo_media_id", "branding.favicon_media_id"] as const;
    const next = { ...mediaMeta.value };
    await Promise.all(
      keys.map(async (key) => {
        const id = String(brandValues.value[key] ?? "");
        if (!id) return;
        try {
          const item = await getMedia(id);
          next[key] = {
            id,
            title: item.title ?? next[key]?.title ?? null,
            mime_type: item.mime_type || next[key]?.mime_type || "image/png",
            category: String(item.category || next[key]?.category || "image"),
            visibility: item.visibility ? String(item.visibility) : undefined,
          };
        } catch {
          // Keep the saved summary when the media record cannot be loaded.
        }
      }),
    );
    mediaMeta.value = next;
  }
  async function load() {
    loading.value = true;
    error.value = "";
    forbidden.value = false;
    if (!canViewSettings.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    try {
      const [general, branding] = await Promise.all([getSettingsGroup("general"), getSettingsGroup("branding")]);
      applyGroups(general, branding);
      await hydrateMediaVisibility();
      snapshot.value = formState.value;
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) forbidden.value = true;
      else error.value = err instanceof ApiClientError ? err.message : "Unable to load general settings.";
    } finally {
      loading.value = false;
    }
  }
  function selectedMedia(id: string | null): ContentMediaAssociation[] {
    if (!id) return [];
    const key = id === logoId.value ? "branding.logo_media_id" : "branding.favicon_media_id";
    const meta = mediaMeta.value[key];
    return [
      { id, role: "attachment", sort_order: 0, mime_type: meta?.mime_type, title: meta?.title ?? undefined },
    ];
  }
  async function onMediaConfirm(key: string, items: ContentMediaAssociation[]) {
    const media = items[0];
    if (media && !isImageMime(media.mime_type)) {
      errors.value = { ...errors.value, [key]: "Choose a PNG, SVG, WebP, or ICO image." };
      error.value = "Choose a PNG, SVG, WebP, or ICO image.";
      return;
    }
    let visibility = media?.visibility;
    if (media?.id && !visibility) {
      try {
        visibility = (await getMedia(media.id)).visibility;
      } catch {
        visibility = undefined;
      }
    }
    brandValues.value = { ...brandValues.value, [key]: media?.id ?? null };
    mediaMeta.value = {
      ...mediaMeta.value,
      [key]: media
        ? {
            id: media.id,
            title: media.title ?? null,
            mime_type: media.mime_type ?? "image/png",
            category: "image",
            visibility: visibility ? String(visibility) : undefined,
          }
        : null,
    };
    if (visibility && visibility !== "public") {
      errors.value = { ...errors.value, [key]: "Choose a public image so it can appear on the website." };
      error.value = "Choose a public image so it can appear on the website.";
    } else {
      clearFieldError(key);
    }
    if (key === "branding.logo_media_id") logoPickerOpen.value = false;
    else faviconPickerOpen.value = false;
  }
  function removeMedia(key: string) {
    brandValues.value = { ...brandValues.value, [key]: null };
    mediaMeta.value = { ...mediaMeta.value, [key]: null };
  }
  async function save() {
    if (!canUpdateSettings.value || !generalGroup.value || !brandingGroup.value) return;
    error.value = "";
    flash.value = "";
    if (!validateForm()) return;
    saving.value = true;
    errors.value = {};
    try {
      const result = await batchSettings({
        general: groupPayload(generalGroup.value, values.value),
        branding: groupPayload(brandingGroup.value, brandValues.value),
      });
      applyGroups(result.general, result.branding);
      await hydrateMediaVisibility();
      snapshot.value = formState.value;
      flash.value = "Settings saved.";
      toast.success(flash.value);
      void router.reload({ only: ["cms"] });
    } catch (err) {
      if (err instanceof ApiClientError) {
        errors.value = apiFieldErrorsToMap(err);
        error.value = err.message;
      } else error.value = "Unable to save settings.";
      notifyApiError(err, { fallback: "Unable to save settings.", dedupeKey: "general-settings-save" });
    } finally {
      saving.value = false;
    }
  }
  async function discard() {
    if (generalGroup.value && brandingGroup.value) applyGroups(generalGroup.value, brandingGroup.value);
    await hydrateMediaVisibility();
    snapshot.value = formState.value;
    errors.value = {};
    error.value = "";
    flash.value = "";
  }
  function requestReset() {
    if (!canManageSettings.value || resetting.value || !generalGroup.value || !brandingGroup.value) return;
    resetConfirmOpen.value = true;
  }
  async function resetDefaults() {
    if (!canManageSettings.value || !generalGroup.value || !brandingGroup.value) return;
    resetting.value = true;
    error.value = "";
    flash.value = "";
    try {
      await batchSettings({ general: {}, branding: {} }, true);
      await load();
      flash.value = "Settings reset to defaults.";
      toast.success(flash.value);
      resetConfirmOpen.value = false;
      void router.reload({ only: ["cms"] });
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to reset settings.";
      notifyApiError(err, { fallback: "Unable to reset settings.", dedupeKey: "general-settings-reset" });
    } finally {
      resetting.value = false;
    }
  }
  function openHit(hit: SearchHit) {
    searchOpen.value = false;

    router.visit(adminUrl(hit.href));
  }
  function onSearchKeydown(event: KeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      searchOpen.value = true;
      searchIndex.value = Math.min(searchIndex.value + 1, Math.max(filteredSearch.value.length - 1, 0));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      searchIndex.value = Math.max(searchIndex.value - 1, 0);
      return;
    }
    if (event.key === "Escape") {
      searchOpen.value = false;
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const hit = filteredSearch.value[searchIndex.value] ?? filteredSearch.value[0];
      if (hit) openHit(hit);
    }
  }
  function onDocumentPointer(event: MouseEvent) {
    if (!searchRoot.value?.contains(event.target as Node)) searchOpen.value = false;
  }
  mount(() => {
    void load();
    document.addEventListener("pointerdown", onDocumentPointer);
  });
  cleanupEffect(() => {
    document.removeEventListener("pointerdown", onDocumentPointer);
  });
  const bindings = {
    developerMode,
    canViewSettings,
    canUpdateSettings,
    canManageSettings,
    canViewContent,
    canViewMedia,
    canViewDesignSystem,
    page,
    siteUrl,
    adminEmail,
    runtimeName,
    cmsVersion,
    environmentLabel,
    loading,
    saving,
    resetting,
    forbidden,
    error,
    flash,
    errors,
    generalGroup,
    brandingGroup,
    values,
    brandValues,
    mediaMeta,
    logoPickerOpen,
    faviconPickerOpen,
    resetConfirmOpen,
    snapshot,
    searchQuery,
    searchOpen,
    searchIndex,
    searchRoot,
    localeOptions,
    timezoneOptions,
    dateFormatOptions,
    timeFormatOptions,
    weekOptions,
    categoryKeywords,
    settingMap,
    logoId,
    faviconId,
    formState,
    isDirty,
    searchHits,
    filteredSearch,
  };
  return ($slots) => {
    const {
      developerMode,
      canViewSettings,
      canUpdateSettings,
      canManageSettings,
      canViewContent,
      canViewMedia,
      canViewDesignSystem,
      page,
      siteUrl,
      adminEmail,
      runtimeName,
      cmsVersion,
      environmentLabel,
      loading,
      saving,
      resetting,
      forbidden,
      error,
      flash,
      errors,
      generalGroup,
      brandingGroup,
      values,
      brandValues,
      mediaMeta,
      logoPickerOpen,
      faviconPickerOpen,
      resetConfirmOpen,
      snapshot,
      searchQuery,
      searchOpen,
      searchIndex,
      searchRoot,
      localeOptions,
      timezoneOptions,
      dateFormatOptions,
      timeFormatOptions,
      weekOptions,
      categoryKeywords,
      settingMap,
      logoId,
      faviconId,
      formState,
      isDirty,
      searchHits,
      filteredSearch,
    } = viewValues(bindings);
    return (
      <>
        <Head title="General settings" />
        <AppLayout>
          <div className="general-settings-page settings-editor text-[#171626]">
            <main scroll-region="" className="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
              <SettingsHeading title="General" description="Basic website information and system preferences." />
              <div ref={scopeRef(bindings.searchRoot)} className="relative mb-5 max-w-[500px] flex-1">
                <label className="settings-surface flex h-10 w-full items-center gap-3 rounded-[10px] bg-white px-3.5 text-slate-500">
                  <Search className="size-[18px]" />
                  <Input
                    modelValue={searchQuery}
                    onUpdateModelValue={($value: any) => {
                      bindings.searchQuery.value = $value;
                    }}
                    placeholder="Search settings..."
                    aria-label="Search settings"
                    className="h-auto w-full border-0 bg-transparent p-0 text-sm text-slate-800 outline-none placeholder:text-slate-500 focus:ring-0"
                    onFocus={($event: any) => {
                      bindings.searchOpen.value = true;
                    }}
                    onKeyDown={onSearchKeydown}
                  />
                </label>
                {searchOpen && searchQuery.trim() ? (
                  <div className="absolute left-0 top-[calc(100%+6px)] z-40 max-h-80 w-full overflow-auto rounded-[12px] bg-white p-1.5 shadow-[0_8px_24px_rgba(36,24,68,.08)]">
                    {each(filteredSearch, (hit, index) => (
                      <button
                        key={`${hit.label}-${hit.href ?? "soon"}`}
                        type="button"
                        className={cx(
                          "flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-left text-[13px] font-semibold text-[#18172c] hover:bg-[#f6f1ff]",
                          cx(index === searchIndex && "bg-[#f6f1ff]"),
                        )}
                        onMouseDown={($event: any) => {
                          $event.preventDefault();
                          openHit(hit);
                        }}
                      >
                        <Dynamic as={hit.icon} className="size-[18px] shrink-0 text-violet-700" />
                        {hit.label}
                      </button>
                    ))}
                    {filteredSearch.length === 0 ? (
                      <p className="px-3 py-2 text-[13px] text-[#4c4961]">No matching pages</p>
                    ) : null}
                  </div>
                ) : null}
              </div>
              {forbidden ? (
                <div className="rounded-xl bg-amber-50 p-6 text-sm text-amber-900">
                  {" You do not have permission to view website settings. "}
                </div>
              ) : (
                <div className="general-settings-layout grid items-stretch gap-4 xl:grid-cols-[268px_minmax(0,1.62fr)_minmax(360px,1fr)]">
                  <SettingsNav active="General" loading={loading} />
                  <section className="space-y-3.5">
                    <article className="settings-surface rounded-[14px] bg-white p-4">
                      <header className="mb-4 flex items-center gap-3">
                        <span className="flex size-10 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-violet-700">
                          <Info className="size-6" />
                        </span>
                        <div>
                          <h2 className="text-[18px] font-extrabold leading-5 tracking-tight text-[#141427]">
                            Site Information
                          </h2>
                          <p className="mt-0.5 text-[13px] leading-4 text-[#25243b]">
                            {" Set your site's basic details, identity, and administrative contact. "}
                          </p>
                        </div>
                      </header>
                      <div className="space-y-2">
                        {each(
                          [
                            { key: "general.site_name", label: "Site Name", required: true },
                            { key: "general.tagline", label: "Tagline", required: false },
                            { key: "general.site_url", label: "Site URL", required: true },
                            { key: "general.admin_email", label: "Administrator Email", required: true },
                          ],
                          (field, __index) => (
                            <div
                              key={field.key}
                              className="grid grid-cols-[minmax(150px,0.55fr)_minmax(0,1fr)] items-center gap-3"
                            >
                              <label htmlFor={field.key} className="text-[13px] font-semibold text-[#17172b]">
                                {field.label} {field.required ? <span className="text-red-600">*</span> : null}
                              </label>
                              <div>
                                <Input
                                  id={field.key}
                                  type={
                                    field.key === "general.site_url"
                                      ? "url"
                                      : field.key === "general.admin_email"
                                        ? "email"
                                        : "text"
                                  }
                                  modelValue={valueFor(field.key)}
                                  disabled={!canUpdateSettings || !!settingMap[field.key]?.read_only}
                                  className="h-[37px] rounded-[9px] border-0 bg-[var(--admin-control-fill)] px-3 text-[13px] shadow-none hover:bg-[var(--admin-control-fill-hover)] focus-visible:ring-violet-300"
                                  onUpdateModelValue={($event: any) => {
                                    setValue(field.key, String($event));
                                  }}
                                />
                                <InputError message={errors[field.key]} />
                              </div>
                            </div>
                          ),
                        )}
                      </div>
                    </article>
                    <article className="settings-surface rounded-[14px] bg-white p-4">
                      <header className="mb-4 flex items-center gap-3">
                        <span className="flex size-10 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-violet-700">
                          <Globe2 className="size-6" />
                        </span>
                        <div>
                          <h2 className="text-[18px] font-extrabold leading-5 tracking-tight text-[#141427]">
                            Localization
                          </h2>
                          <p className="mt-0.5 text-[13px] leading-4 text-[#25243b]">
                            {" Configure your site's language, timezone and date/time formats. "}
                          </p>
                        </div>
                      </header>
                      <div className="space-y-2">
                        {each(
                          [
                            { key: "general.locale", label: "Language", options: localeOptions, fallback: "en" },
                            {
                              key: "general.timezone",
                              label: "Timezone",
                              options: timezoneOptions,
                              fallback: "UTC",
                            },
                            {
                              key: "general.date_format",
                              label: "Date Format",
                              options: dateFormatOptions,
                              fallback: "Y-m-d",
                            },
                            {
                              key: "general.time_format",
                              label: "Time Format",
                              options: timeFormatOptions,
                              fallback: "H:i",
                            },
                            {
                              key: "general.week_starts_on",
                              label: "Week Starts On",
                              options: weekOptions,
                              fallback: "Monday",
                            },
                          ],
                          (field, __index) => (
                            <div
                              key={field.key}
                              className="grid grid-cols-[minmax(150px,0.55fr)_minmax(0,1fr)] items-center gap-3"
                            >
                              <label
                                htmlFor={field.key === "general.week_starts_on" ? "week-start" : field.key}
                                className="text-[13px] font-semibold"
                              >
                                {field.label}
                              </label>
                              <div className={"min-w-0 [&>div]:flex [&>div]:w-full"}>
                                <SettingsSelect
                                  id={field.key === "general.week_starts_on" ? "week-start" : field.key}
                                  modelValue={valueFor(field.key, field.fallback)}
                                  options={selectOptions(field.key, field.options, field.fallback)}
                                  disabled={!canUpdateSettings || !!settingMap[field.key]?.read_only}
                                  label={field.label}
                                  onUpdateModelValue={($event: any) => {
                                    setValue(field.key, $event);
                                  }}
                                />
                                <InputError message={errors[field.key]} />
                              </div>
                            </div>
                          ),
                        )}
                      </div>
                    </article>
                  </section>
                  <aside className="space-y-3.5">
                    <section className="settings-surface rounded-[14px] bg-white p-4">
                      <header className="mb-3 flex items-center gap-3">
                        <span className="flex size-10 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-violet-700">
                          <ImageIcon className="size-6" />
                        </span>
                        <div>
                          <h2 className="text-[18px] font-extrabold leading-5 tracking-tight text-[#141427]">
                            Site Identity
                          </h2>
                          <p className="mt-0.5 text-[13px] text-[#25243b]">Upload your site logo and favicon.</p>
                        </div>
                      </header>
                      <div className="space-y-3.5">
                        <div>
                          <h3 className="mb-1.5 text-[14px] font-bold">Site Logo</h3>
                          <div className="flex min-h-[92px] items-center gap-3 rounded-[11px] bg-[#f7f6fb] p-2.5">
                            {logoId ? (
                              <img
                                src={mediaFileUrl(logoId)}
                                alt={mediaMeta["branding.logo_media_id"]?.title ?? "Site logo"}
                                className="size-[70px] shrink-0 rounded-[11px] bg-[#f6f0ff] object-contain"
                              />
                            ) : (
                              <span className="flex size-[70px] shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-[40px] font-bold text-white">
                                B
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[13px] font-bold">
                                {mediaMeta["branding.logo_media_id"]?.title ?? "logo.png"}
                              </div>
                              <p className="mt-0.5 text-[11px] text-[#4c4961]">512 × 512 px • PNG, SVG, WebP</p>
                              <div className="mt-2 flex gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="h-8 rounded-[8px] px-3 text-[12px]"
                                  disabled={!canUpdateSettings}
                                  onClick={($event: any) => {
                                    bindings.logoPickerOpen.value = true;
                                  }}
                                >
                                  <Upload className="size-3.5" />
                                  Change Logo
                                </Button>
                                {logoId ? (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    className="size-8 rounded-[8px]"
                                    aria-label="Remove logo"
                                    disabled={!canUpdateSettings}
                                    onClick={($event: any) => {
                                      removeMedia("branding.logo_media_id");
                                    }}
                                  >
                                    <Trash2 className="size-4" />
                                  </Button>
                                ) : (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    className="size-8 rounded-[8px]"
                                    aria-label="Clear logo"
                                    disabled
                                  >
                                    <Trash2 className="size-4" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          </div>
                          <InputError message={errors["branding.logo_media_id"]} />
                        </div>
                        <div>
                          <h3 className="mb-1.5 text-[14px] font-bold">Favicon</h3>
                          <div className="flex min-h-[86px] items-center gap-3 rounded-[11px] bg-[#f7f6fb] p-2.5">
                            {faviconId ? (
                              <img
                                src={mediaFileUrl(faviconId)}
                                alt={mediaMeta["branding.favicon_media_id"]?.title ?? "Favicon"}
                                className="size-[54px] shrink-0 rounded-[10px] bg-[#f6f0ff] object-contain"
                              />
                            ) : (
                              <span className="flex size-[54px] shrink-0 items-center justify-center rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-[31px] font-bold text-white">
                                B
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[13px] font-bold">
                                {mediaMeta["branding.favicon_media_id"]?.title ?? "favicon.png"}
                              </div>
                              <p className="mt-0.5 text-[11px] text-[#4c4961]">32 × 32 px • ICO, PNG, SVG</p>
                              <div className="mt-1.5 flex gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="h-8 rounded-[8px] px-3 text-[12px]"
                                  disabled={!canUpdateSettings}
                                  onClick={($event: any) => {
                                    bindings.faviconPickerOpen.value = true;
                                  }}
                                >
                                  <Upload className="size-3.5" />
                                  Change Favicon
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon"
                                  className="size-8 rounded-[8px]"
                                  aria-label="Remove favicon"
                                  disabled={!canUpdateSettings || !faviconId}
                                  onClick={($event: any) => {
                                    removeMedia("branding.favicon_media_id");
                                  }}
                                >
                                  <Trash2 className="size-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                          <InputError message={errors["branding.favicon_media_id"]} />
                        </div>
                      </div>
                    </section>
                    <section className="settings-surface rounded-[14px] bg-white p-4">
                      <header className="mb-3 flex items-center gap-3">
                        <span className="flex size-10 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-violet-700">
                          <Info className="size-6" />
                        </span>
                        <h2 className="text-[18px] font-extrabold leading-5 tracking-tight text-[#141427]">
                          Quick Info
                        </h2>
                      </header>
                      <dl className="space-y-3 text-[13px]">
                        <div className="grid grid-cols-[minmax(115px,0.7fr)_minmax(0,1fr)] items-center gap-2">
                          <dt>Site URL</dt>
                          <dd className="flex min-w-0 items-center gap-1.5 font-semibold text-[#6d16d2]">
                            <a
                              href={valueFor("general.site_url", siteUrl)}
                              target="_blank"
                              rel="noreferrer"
                              className="truncate"
                            >
                              {valueFor("general.site_url", siteUrl)}
                            </a>
                            <ExternalLink className="size-3.5 shrink-0" />
                          </dd>
                        </div>
                        <div className="grid grid-cols-[minmax(115px,0.7fr)_minmax(0,1fr)] items-center gap-2">
                          <dt>CMS Version</dt>
                          <dd className="flex items-center gap-2 font-semibold">
                            {" v"}
                            {cmsVersion}{" "}
                            <span className="rounded-full bg-[#daf5e4] px-2.5 py-1 text-[11px] text-[#19713a]">
                              Up to date
                            </span>
                          </dd>
                        </div>
                        <div className="grid grid-cols-[minmax(115px,0.7fr)_minmax(0,1fr)] items-center gap-2">
                          <dt>Active Runtime</dt>
                          <dd>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f0e5ff] px-2.5 py-1 font-semibold text-[#6822bd]">
                              <span className="size-2 rounded-full bg-[#20b94f]" />
                              {runtimeName}
                            </span>
                          </dd>
                        </div>
                        <div className="grid grid-cols-[minmax(115px,0.7fr)_minmax(0,1fr)] items-center gap-2">
                          <dt>Environment</dt>
                          <dd className="font-medium">{environmentLabel}</dd>
                        </div>
                      </dl>
                    </section>
                  </aside>
                </div>
              )}
              {error ? (
                <div className="mt-4 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</div>
              ) : null}
              {flash ? (
                <div className="mt-3 rounded-lg bg-violet-50 px-4 py-2.5 text-sm text-violet-800">{flash}</div>
              ) : null}
            </main>
            {!loading && !forbidden ? (
              <footer className="bg-white px-5 py-3 md:px-7">
                <div className="mx-auto flex max-w-[1700px] flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-[42px] rounded-[10px] border-0 bg-[#f0eef7] px-4 text-[13px] font-semibold hover:bg-[#e7e3f3]"
                    disabled={!canManageSettings || resetting}
                    onClick={requestReset}
                  >
                    <RotateCcw className="size-4" />
                    Reset to Defaults
                  </Button>
                  {isDirty ? (
                    <span className="hidden text-xs text-slate-500 sm:inline">Unsaved changes</span>
                  ) : null}
                  <div className="ml-auto flex flex-wrap gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-[42px] rounded-[10px] border-0 bg-[#f0eef7] px-5 text-[13px] font-semibold hover:bg-[#e7e3f3]"
                      disabled={!isDirty || saving}
                      onClick={discard}
                    >
                      Discard Changes
                    </Button>
                    <Button
                      type="button"
                      className="h-[42px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-6 text-[13px] font-semibold text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                      disabled={!canUpdateSettings || saving || !isDirty}
                      onClick={save}
                    >
                      <Save className="size-4" />
                      {saving ? "Saving…" : "Save Changes"}
                    </Button>
                  </div>
                </div>
              </footer>
            ) : null}
            <MediaPicker
              open={logoPickerOpen}
              multiple={false}
              initialCategory="image"
              selected={selectedMedia(logoId)}
              onUpdateOpen={($event: any) => {
                bindings.logoPickerOpen.value = $event;
              }}
              onConfirm={($event: any) => {
                onMediaConfirm("branding.logo_media_id", $event);
              }}
            />
            <MediaPicker
              open={faviconPickerOpen}
              multiple={false}
              initialCategory="image"
              selected={selectedMedia(faviconId)}
              onUpdateOpen={($event: any) => {
                bindings.faviconPickerOpen.value = $event;
              }}
              onConfirm={($event: any) => {
                onMediaConfirm("branding.favicon_media_id", $event);
              }}
            />
            <ConfirmDialog
              open={resetConfirmOpen}
              onUpdateOpen={($value: any) => {
                bindings.resetConfirmOpen.value = $value;
              }}
              title="Reset to defaults"
              description="Reset general and site identity settings to their default values?"
              confirmLabel="Reset to Defaults"
              loading={resetting}
              onConfirm={resetDefaults}
            />
          </div>
        </AppLayout>
      </>
    );
  };
});
export default General;
