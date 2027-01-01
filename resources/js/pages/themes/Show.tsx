import { screen, viewValues, scopeRef, each, cssStyle, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { useDeveloperMode } from "@/composables/useDeveloperMode";
import { fontLinks } from "@/lib/google-fonts";
import ThemeAlertBanner from "@/components/themes/ThemeAlertBanner";
import { Button } from "@/components/controls";
import { Input } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import {
  activateTheme,
  compareThemeResource,
  createChildTheme,
  deactivateTheme,
  executeStarterImport,
  exportChildThemeUrl,
  getTheme,
  getThemeDiagnostics,
  inspectThemeDemo,
  previewThemeTemplate,
  resetThemeResource,
  uninstallTheme,
  updateTheme,
} from "@/lib/themes-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type {
  StarterImportOperation,
  ThemeCompatibilityReport,
  ThemeDiagnosticsReport,
  ThemePackage,
  ThemePreviewResult,
} from "@/types/themes";
import { Head, Link, router } from "@inertiajs/react";

import {
  Activity,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Download,
  Eye,
  FileCode2,
  Folder,
  GitBranch,
  Image as ImagePlaceholder,
  Layers3,
  Lightbulb,
  LayoutGrid,
  Monitor,
  PanelTop,
  Palette,
  Pencil,
  Power,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Upload,
} from "lucide-react";
import { derived, mount, field } from "@/model";

const Show = screen(function ShowController(ctx) {
  const developerMode = useDeveloperMode();
  const props = ctx.inputs<{ themeId: string }>();
  const {
    canViewThemes,
    canActivateThemes,
    canDevelopThemes,
    canUpdateThemes,
    canDeleteThemes,
    canCreateChildThemes,
    canManageThemeOverrides,
    canExportThemes,
    canImportStarterSites,
    canManageThemeAreas,
    canManageThemeParts,
  } = useCmsPermissions();
  const theme = field<ThemePackage | null>(null);
  const loading = field(true);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const flash = field<string | null>(null);
  const flashTitle = field("");
  const flashVariant = field<"success" | "info" | "warning">("success");
  const acting = field(false);
  const updateReport = field<Record<string, unknown> | null>(null);
  const compatibility = field<ThemeCompatibilityReport | null>(null);
  const diagnostics = field<ThemeDiagnosticsReport | null>(null);
  const preview = field<ThemePreviewResult | null>(null);
  const previewViewport = field<"desktop" | "tablet" | "mobile">("desktop");
  const sitePreviewOpen = field(false);
  const sitePreviewRoute = field("/");
  const sitePreviewKey = field(0);
  const sitePreviewViewport = field<"desktop" | "tablet" | "mobile">("desktop");
  const demoImportActing = field(false);
  const demoImportResult = field<StarterImportOperation | null>(null);
  const fileInput = field<HTMLInputElement | null>(null);
  const childName = field("");
  const compareResult = field<Record<string, unknown> | null>(null);
  const resourceFilter = field<"all" | "templates" | "customized">("all");
  const isChildTheme = derived(() => theme.value?.theme_type === "child");
  const canCreateChild = derived(() =>
    Boolean(canCreateChildThemes.value && theme.value && theme.value.theme_type !== "child"),
  );
  const customizedCount = derived(
    () => theme.value?.resources?.filter((row) => row.is_customized).length ?? theme.value?.customized_count ?? 0,
  );
  const resourceCount = derived(() => theme.value?.resources?.length ?? 0);
  const templateCount = derived(
    () =>
      theme.value?.resources?.filter((row) => row.resource_type === "template").length ??
      theme.value?.template_count ??
      0,
  );
  const templateResources = derived(
    () => theme.value?.resources?.filter((row) => row.resource_type === "template") ?? [],
  );
  const filteredResources = derived(() => {
    const rows = theme.value?.resources ?? [];
    if (resourceFilter.value === "templates") {
      return rows.filter((row) => row.resource_type === "template");
    }
    if (resourceFilter.value === "customized") {
      return rows.filter((row) => row.is_customized || row.override_source === "child_override");
    }
    return rows;
  });
  const themeTypeLabel = derived(() => {
    if (isChildTheme.value) return "Child Theme";
    if (theme.value?.theme_type === "parent") return "Parent Theme";
    return "Standalone Theme";
  });
  const previewSrcdoc = derived(() => {
    if (!preview.value) {
      return "";
    }
    const css = preview.value.css ?? "";
    const html = preview.value.html ?? "";
    return `<!DOCTYPE html><html><head><meta charset="utf-8">${fontLinks(css)}<style>${css}</style></head><body>${html}</body></html>`;
  });
  const previewFrameWidth = derived(() => {
    if (previewViewport.value === "mobile") return "390px";
    if (previewViewport.value === "tablet") return "768px";
    return "100%";
  });
  const sitePreviewSrc = derived(() => {
    const base = theme.value?.site_preview_path || (theme.value ? `/theme-preview/${theme.value.id}` : "");
    if (!base) {
      return "";
    }
    const normalized = base.endsWith("/") ? base : `${base}/`;
    return sitePreviewRoute.value === "/"
      ? normalized
      : `${normalized.replace(/\/$/, "")}${sitePreviewRoute.value}`;
  });
  const sitePreviewFrameWidth = derived(() => {
    if (sitePreviewViewport.value === "mobile") return "390px";
    if (sitePreviewViewport.value === "tablet") return "768px";
    return "100%";
  });
  async function load() {
    if (!canViewThemes.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      theme.value = await getTheme(props.themeId);
      compatibility.value = theme.value.compatibility ?? null;
      try {
        diagnostics.value = await getThemeDiagnostics(props.themeId);
      } catch {
        diagnostics.value = null;
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load theme.";
      }
    } finally {
      loading.value = false;
    }
  }
  function showFlash(message: string, title = "Success", variant: "success" | "info" | "warning" = "success") {
    flash.value = message;
    flashTitle.value = title;
    flashVariant.value = variant;
    error.value = null;
    toast[variant](message, { title });
  }
  async function activate() {
    if (!theme.value || !canActivateThemes.value) {
      return;
    }
    if (compatibility.value && !compatibility.value.compatible) {
      error.value = "Resolve compatibility errors before activating this theme.";
      return;
    }
    if (
      compatibility.value?.warnings?.length &&
      !confirm("This theme has compatibility warnings. Activate anyway?")
    ) {
      return;
    }
    acting.value = true;
    error.value = null;
    flash.value = null;
    try {
      theme.value = await activateTheme(theme.value.id);
      compatibility.value = theme.value.compatibility ?? compatibility.value;
      showFlash(`“${theme.value.name}” is now the active theme.`, "Theme activated");
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Activation failed.";
      notifyApiError(err, { fallback: "Activation failed.", dedupeKey: "theme-activate" });
    } finally {
      acting.value = false;
    }
  }
  async function deactivate() {
    if (!theme.value || !canActivateThemes.value || !theme.value.is_active) {
      return;
    }
    if (
      !confirm(
        `Deactivate “${theme.value.name}”? The public site will fall back to CMS defaults (templates and design tokens) until another theme is activated.`,
      )
    ) {
      return;
    }
    acting.value = true;
    error.value = null;
    flash.value = null;
    try {
      theme.value = await deactivateTheme(theme.value.id);
      compatibility.value = theme.value.compatibility ?? compatibility.value;
      showFlash(`“${theme.value.name}” was deactivated.`, "Theme deactivated");
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Deactivation failed.";
      notifyApiError(err, { fallback: "Deactivation failed.", dedupeKey: "theme-deactivate" });
    } finally {
      acting.value = false;
    }
  }
  async function onUpdate(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !theme.value || !canUpdateThemes.value) {
      return;
    }
    acting.value = true;
    error.value = null;
    flash.value = null;
    updateReport.value = null;
    try {
      const result = await updateTheme(theme.value.id, file);
      theme.value = result.theme;
      updateReport.value = result.report;
      compatibility.value = result.compatibility ?? theme.value.compatibility ?? null;
      showFlash("Package updated. Customizations were preserved where marked.", "Theme updated");
    } catch (err) {
      error.value =
        err instanceof ApiClientError
          ? err.message
          : (err as { error?: { message?: string } })?.error?.message || "Update failed.";
      notifyApiError(err, { fallback: "Update failed.", dedupeKey: "theme-update" });
    } finally {
      acting.value = false;
      input.value = "";
    }
  }
  async function resetResource(resourceId: string, label: string) {
    if (!theme.value || !(canUpdateThemes.value || canManageThemeOverrides.value)) {
      return;
    }
    const toParent = isChildTheme.value;
    const message = toParent
      ? `Reset "${label}" to Parent? This removes the Child Theme Override and restores inheritance.`
      : `Reset "${label}" to the package version? Other customizations will be kept.`;
    if (!confirm(message)) {
      return;
    }
    acting.value = true;
    error.value = null;
    flash.value = null;
    try {
      const result = await resetThemeResource(theme.value.id, resourceId);
      theme.value = result.theme;
      showFlash(
        toParent ? `“${label}” was reset to Parent.` : `“${label}” was restored to the package version.`,
        toParent ? "Reset to Parent" : "Resource reset",
      );
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Reset failed.";
      notifyApiError(err, { fallback: "Reset failed.", dedupeKey: "theme-reset" });
    } finally {
      acting.value = false;
    }
  }
  async function createChild() {
    if (!theme.value || !canCreateChild.value) {
      return;
    }
    const name = childName.value.trim() || `${theme.value.name} Child`;
    acting.value = true;
    error.value = null;
    flash.value = null;
    try {
      const result = await createChildTheme(theme.value.id, { name, activate: false });
      showFlash(`Child Theme “${result.theme.name}” created.`, "Create Child Theme");
      router.visit(adminUrl(`/themes/${result.theme.id}`));
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to create Child Theme.";
      notifyApiError(err, { fallback: "Unable to create Child Theme.", dedupeKey: "theme-child" });
      acting.value = false;
    }
  }
  async function compareOverride(resourceId: string) {
    if (!theme.value) {
      return;
    }
    acting.value = true;
    error.value = null;
    try {
      compareResult.value = await compareThemeResource(theme.value.id, resourceId);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Compare failed.";
      compareResult.value = null;
    } finally {
      acting.value = false;
    }
  }
  function exportChild() {
    if (!theme.value || !canExportThemes.value) {
      return;
    }
    window.location.href = exportChildThemeUrl(theme.value.id);
  }
  async function runPreview(templateId: string) {
    if (!theme.value) {
      return;
    }
    acting.value = true;
    error.value = null;
    try {
      preview.value = await previewThemeTemplate(theme.value.id, templateId, previewViewport.value);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Preview failed.";
      preview.value = null;
    } finally {
      acting.value = false;
    }
  }
  function openSitePreview() {
    sitePreviewOpen.value = true;
    sitePreviewRoute.value = "/";
    sitePreviewKey.value += 1;
  }
  function refreshSitePreview() {
    sitePreviewKey.value += 1;
  }
  function setSitePreviewViewport(id: string) {
    if (id === "desktop" || id === "tablet" || id === "mobile") {
      sitePreviewViewport.value = id;
    }
  }
  async function importDemoContent() {
    if (!theme.value || !canImportStarterSites.value || !theme.value.has_demo_package) {
      return;
    }
    const confirmed = confirm(
      "Import Demo Content will add demonstration articles, pages, categories, tags, navigation menus, and related resources to this CMS installation.\n\nExisting administrator content is preserved (conflicts are skipped by default). Installation and activation do not import demo content automatically.",
    );
    if (!confirmed) {
      return;
    }
    demoImportActing.value = true;
    error.value = null;
    flash.value = null;
    try {
      const inspected = await inspectThemeDemo(theme.value.id);
      const result = await executeStarterImport(inspected.id, "skip");
      demoImportResult.value = result;
      const outcome = (result.result ?? {}) as Record<string, unknown>;
      const counts = (outcome.counts ?? {}) as Record<string, number>;
      const createdContents = counts.contents_created ?? 0;
      const createdTerms = counts.terms_created ?? 0;
      const createdMenus = counts.menus_created ?? 0;
      const menuItems = counts.menu_items_created ?? 0;
      const skipped = counts.skipped ?? 0;
      const failed = counts.failed ?? 0;
      const unresolved = counts.unresolved_references ?? 0;
      const partial = outcome.partial === true || failed > 0 || unresolved > 0;
      flashTitle.value = partial ? "Demo import finished with warnings" : "Demo content imported";
      flash.value = [
        `Created content: ${createdContents}, terms: ${createdTerms}, menus: ${createdMenus}, menu items: ${menuItems}.`,
        skipped > 0 ? `Skipped: ${skipped}.` : null,
        unresolved > 0 ? `Unresolved menu references: ${unresolved}.` : null,
        failed > 0 ? `Failed: ${failed}.` : null,
        "Open Content, Taxonomy, and Navigation to review. Installation/activation never imports demo content automatically.",
      ]
        .filter(Boolean)
        .join(" ");
      (partial ? toast.warning : toast.success)(flash.value, { title: flashTitle.value ?? undefined });
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Demo import failed.";
      notifyApiError(err, { fallback: "Demo import failed.", dedupeKey: "theme-demo-import" });
    } finally {
      demoImportActing.value = false;
    }
  }
  async function uninstall() {
    if (!theme.value || !canDeleteThemes.value) {
      return;
    }
    if (theme.value.is_active) {
      error.value = "Deactivate this theme before uninstalling it.";
      return;
    }
    if (
      !confirm(
        "Uninstall this theme? Package files, templates, content areas, settings, and related records will be permanently removed. Site pages, posts, and menus are not deleted.",
      )
    ) {
      return;
    }
    acting.value = true;
    error.value = null;
    flash.value = null;
    try {
      await uninstallTheme(theme.value.id);
      router.visit(adminUrl("/themes"));
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Uninstall failed.";
      acting.value = false;
    }
  }
  function resourceStatusLabel(row: { is_customized: boolean; override_source?: string | null }) {
    if (row.override_source === "child_override") return "Child Override";
    if (row.override_source === "child_only") return "Child-only";
    if (row.is_customized) return "Customized";
    return isChildTheme.value ? "Inherited" : "Package";
  }
  function resourceStatusClass(row: { is_customized: boolean; override_source?: string | null }) {
    if (row.override_source === "child_override" || row.is_customized) {
      return "bg-[#fff3d6] text-[#9a6700]";
    }
    if (row.override_source === "child_only") {
      return "bg-[#e8f1ff] text-[#1d4ed8]";
    }
    return "bg-[#f1eff7] text-[#66637a]";
  }
  function setResourceFilter(id: string) {
    if (id === "all" || id === "templates" || id === "customized") {
      resourceFilter.value = id;
    }
  }
  function setPreviewViewport(id: string) {
    if (id === "desktop" || id === "tablet" || id === "mobile") {
      previewViewport.value = id;
    }
  }
  mount(() => {
    void load();
  });
  const bindings = {
    developerMode,
    props,
    canViewThemes,
    canActivateThemes,
    canDevelopThemes,
    canUpdateThemes,
    canDeleteThemes,
    canCreateChildThemes,
    canManageThemeOverrides,
    canExportThemes,
    canImportStarterSites,
    canManageThemeAreas,
    canManageThemeParts,
    theme,
    loading,
    forbidden,
    error,
    flash,
    flashTitle,
    flashVariant,
    acting,
    updateReport,
    compatibility,
    diagnostics,
    preview,
    previewViewport,
    sitePreviewOpen,
    sitePreviewRoute,
    sitePreviewKey,
    sitePreviewViewport,
    demoImportActing,
    demoImportResult,
    fileInput,
    childName,
    compareResult,
    resourceFilter,
    isChildTheme,
    canCreateChild,
    customizedCount,
    resourceCount,
    templateCount,
    templateResources,
    filteredResources,
    themeTypeLabel,
    previewSrcdoc,
    previewFrameWidth,
    sitePreviewSrc,
    sitePreviewFrameWidth,
  };
  return ($slots) => {
    const {
      developerMode,
      props,
      canViewThemes,
      canActivateThemes,
      canDevelopThemes,
      canUpdateThemes,
      canDeleteThemes,
      canCreateChildThemes,
      canManageThemeOverrides,
      canExportThemes,
      canImportStarterSites,
      canManageThemeAreas,
      canManageThemeParts,
      theme,
      loading,
      forbidden,
      error,
      flash,
      flashTitle,
      flashVariant,
      acting,
      updateReport,
      compatibility,
      diagnostics,
      preview,
      previewViewport,
      sitePreviewOpen,
      sitePreviewRoute,
      sitePreviewKey,
      sitePreviewViewport,
      demoImportActing,
      demoImportResult,
      fileInput,
      childName,
      compareResult,
      resourceFilter,
      isChildTheme,
      canCreateChild,
      customizedCount,
      resourceCount,
      templateCount,
      templateResources,
      filteredResources,
      themeTypeLabel,
      previewSrcdoc,
      previewFrameWidth,
      sitePreviewSrc,
      sitePreviewFrameWidth,
    } = viewValues(bindings);
    const { themeId } = props;
    return (
      <>
        <Head title={theme?.name ?? "Theme"} />
        <AppLayout>
          <div className="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main className="mx-auto min-h-[calc(100vh-62px)] max-w-[1700px] bg-[#f8f7fb] p-4 text-[#17152b] md:p-6 xl:p-7">
              <div className="mb-5">
                <Link
                  href={adminUrl("/themes")}
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5b5674] hover:text-violet-700"
                >
                  <ArrowLeft className="size-4" />
                  {" Back to Themes "}
                </Link>
              </div>
              <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-4">
                  <div className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#efe6ff] text-violet-700">
                    <Palette className="size-[22px]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-[22px] font-extrabold leading-tight tracking-[-.03em]">
                        {theme?.name ?? "Theme details"}
                      </h1>
                      {theme?.is_active ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#d8fbe3] px-3 py-1 text-[11px] font-bold text-[#087536]">
                          <Check className="size-3.5" />
                          {"Active "}
                        </span>
                      ) : null}
                      {theme ? (
                        <span className="rounded-full bg-[#f1eff7] px-3 py-1 text-[11px] font-bold text-[#4b4663]">
                          {themeTypeLabel}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-[14px] font-medium text-[#4b4663]">
                      {theme ? (
                        <>
                          {theme.package_id}
                          {" · v"}
                          {theme.version}{" "}
                          {theme.author?.name ? (
                            <span>
                              {" · "}
                              {theme.author.name}
                            </span>
                          ) : null}
                        </>
                      ) : (
                        <>Inspect package details, resources, and activation status.</>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {canActivateThemes && theme && !theme.is_active ? (
                    <Button
                      className="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                      disabled={acting}
                      onClick={activate}
                    >
                      <CheckCircle2 className="mr-2 size-[17px]" />
                      {"Activate Theme "}
                    </Button>
                  ) : null}
                  {canActivateThemes && theme?.is_active ? (
                    <Button
                      variant="outline"
                      className="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                      disabled={acting}
                      onClick={deactivate}
                    >
                      <Power className="mr-2 size-[17px]" />
                      {"Deactivate "}
                    </Button>
                  ) : null}
                  {theme ? (
                    <Button
                      variant="outline"
                      className="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                      onClick={openSitePreview}
                    >
                      <Eye className="mr-2 size-[17px]" />
                      {"Site Preview "}
                    </Button>
                  ) : null}
                  {theme?.has_demo_package && canImportStarterSites ? (
                    <Button
                      variant="outline"
                      className="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                      disabled={demoImportActing || acting}
                      onClick={importDemoContent}
                    >
                      <Sparkles className="mr-2 size-[17px]" />
                      {"Import Demo Content "}
                    </Button>
                  ) : null}
                  {canUpdateThemes ? (
                    <Button
                      variant="outline"
                      className="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                      disabled={acting}
                      onClick={($event: any) => {
                        fileInput?.click();
                      }}
                    >
                      <Upload className="mr-2 size-[17px]" />{" "}
                      {isChildTheme ? "Update Child Theme" : "Update Package"}
                    </Button>
                  ) : null}
                  {canExportThemes && isChildTheme ? (
                    <Button
                      variant="outline"
                      className="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                      disabled={acting}
                      onClick={exportChild}
                    >
                      <Download className="mr-2 size-[17px]" />
                      {"Export "}
                    </Button>
                  ) : null}
                  {canDeleteThemes && theme ? (
                    <Button
                      variant="outline"
                      className="h-11 rounded-[10px] border-red-200 bg-white px-4 text-[13px] text-red-600 hover:bg-red-50"
                      disabled={acting || theme.is_active}
                      title={theme.is_active ? "Deactivate this theme before uninstalling it." : undefined}
                      onClick={uninstall}
                    >
                      <Trash2 className="mr-2 size-[17px]" />
                      {"Uninstall "}
                    </Button>
                  ) : null}
                  <input
                    ref={scopeRef(bindings.fileInput)}
                    type="file"
                    accept=".zip,application/zip"
                    className="hidden"
                    onChange={(event: any) => onUpdate(event.nativeEvent)}
                  />
                </div>
              </header>
              {forbidden || flash || error ? (
                <div className="mb-4 space-y-2">
                  {forbidden ? (
                    <ThemeAlertBanner
                      variant="error"
                      title="Permission required"
                      message="You do not have permission to view this theme."
                      dismissible={false}
                    />
                  ) : error ? (
                    <ThemeAlertBanner
                      variant="error"
                      title="Something went wrong"
                      message={error}
                      onDismiss={($event: any) => {
                        bindings.error.value = null;
                      }}
                    />
                  ) : null}
                  {flash ? (
                    <ThemeAlertBanner
                      variant={flashVariant}
                      title={flashTitle || undefined}
                      message={flash}
                      onDismiss={($event: any) => {
                        bindings.flash.value = null;
                      }}
                    />
                  ) : null}
                </div>
              ) : null}
              {loading ? (
                <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                  <Skeleton className="h-[420px] w-full rounded-[15px]" />
                  <div className="space-y-4">
                    <Skeleton className="h-48 w-full rounded-[15px]" />
                    <Skeleton className="h-40 w-full rounded-[15px]" />
                  </div>
                </div>
              ) : theme && !forbidden ? (
                <>
                  <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                    <div className="min-w-0 space-y-4">
                      <section className="overflow-hidden rounded-[15px] border border-[#e5e1ed] bg-white shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <div className="relative grid min-h-[220px] place-items-center overflow-hidden bg-gradient-to-br from-[#f3ecff] via-[#e8e9ff] to-[#fbe8f0] p-6 md:min-h-[280px]">
                          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_35%,rgba(154,104,255,.2),transparent_40%),linear-gradient(135deg,transparent_55%,rgba(126,81,210,.14))]" />
                          <div className="relative grid size-[88px] place-items-center rounded-[22px] border border-white/80 bg-white/75 text-violet-500 shadow-sm">
                            <ImagePlaceholder className="size-10" />
                          </div>
                          <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-[#302d45] shadow-sm">
                              {" Format "}
                              {theme.format_version}
                            </span>
                            <span className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-[#302d45] shadow-sm">
                              {" Requires Branble "}
                              {theme.required_bhekor_version || "—"}
                            </span>
                          </div>
                        </div>
                        <div className="grid gap-4 border-t border-[#efedf3] p-5 sm:grid-cols-4">
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">
                              Resources
                            </p>
                            <p className="mt-1 text-[22px] font-extrabold tracking-tight">{resourceCount}</p>
                          </div>
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">
                              Templates
                            </p>
                            <p className="mt-1 text-[22px] font-extrabold tracking-tight">{templateCount}</p>
                          </div>
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">
                              Customized
                            </p>
                            <p className="mt-1 text-[22px] font-extrabold tracking-tight">{customizedCount}</p>
                          </div>
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">Status</p>
                            <p className="mt-1 text-[16px] font-extrabold tracking-tight">
                              {theme.is_active ? "Active" : "Installed"}
                            </p>
                          </div>
                        </div>
                      </section>
                      <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <h2 className="text-[16px] font-extrabold">About this theme</h2>
                        <p className="mt-2 text-[14px] leading-6 text-[#302d45]">
                          {theme.description || "No description provided for this theme package."}
                        </p>
                        <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                          <div className="rounded-[12px] border border-[#efedf3] bg-[#faf9fd] px-4 py-3">
                            <dt className="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">
                              Package ID
                            </dt>
                            <dd className="mt-1 truncate text-[13px] font-semibold">{theme.package_id}</dd>
                          </div>
                          <div className="rounded-[12px] border border-[#efedf3] bg-[#faf9fd] px-4 py-3">
                            <dt className="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">
                              Version
                            </dt>
                            <dd className="mt-1 text-[13px] font-semibold">v{theme.version}</dd>
                          </div>
                          <div className="rounded-[12px] border border-[#efedf3] bg-[#faf9fd] px-4 py-3">
                            <dt className="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">
                              Author
                            </dt>
                            <dd className="mt-1 text-[13px] font-semibold">{theme.author?.name || "—"}</dd>
                          </div>
                          <div className="rounded-[12px] border border-[#efedf3] bg-[#faf9fd] px-4 py-3">
                            <dt className="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">
                              Installed
                            </dt>
                            <dd className="mt-1 text-[13px] font-semibold">
                              {theme.installed_at ? new Date(theme.installed_at).toLocaleString() : "—"}
                            </dd>
                          </div>
                        </dl>
                        {isChildTheme && theme.parent ? (
                          <p className="mt-4 rounded-[12px] border border-[#e8e1f7] bg-[#fbf8ff] px-4 py-3 text-[13px]">
                            <span className="font-semibold text-violet-800">Parent Theme:</span>
                            <Link
                              href={adminUrl(`/themes/${theme.parent.id}`)}
                              className="ml-1 font-semibold text-violet-700 hover:underline"
                            >
                              {theme.parent.name}
                              {" ("}
                              {theme.parent.package_id}
                              {" · v"}
                              {theme.parent.version}
                              {") "}
                            </Link>
                          </p>
                        ) : null}
                        {isChildTheme ? (
                          <p className="mt-3 text-[13px] text-[#5b5674]">
                            {" Inherited templates: "}
                            <b>{theme.inherited_count ?? theme.inheritance?.inherited?.length ?? 0}</b>
                            {" · Child Theme Overrides: "}
                            <b>{theme.override_count ?? theme.inheritance?.overridden?.length ?? 0}</b>
                          </p>
                        ) : null}
                      </section>
                      <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                          <div>
                            <h2 className="flex items-center gap-2 text-[16px] font-extrabold">
                              <Folder className="size-5 text-violet-700" />
                              {" Resources "}
                            </h2>
                            <p className="mt-1 text-[13px] text-[#5b5674]">
                              {" Templates, design tokens, and other package files registered for this theme. "}
                            </p>
                          </div>
                          <div className="inline-flex rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] p-1">
                            {each(
                              [
                                { id: "all", label: "All" },
                                { id: "templates", label: "Templates" },
                                { id: "customized", label: "Customized" },
                              ],
                              (entry, __index) => (
                                <button
                                  key={entry.id}
                                  className={cx(
                                    "rounded-[8px] px-3 py-1.5 text-[12px] font-semibold transition",
                                    cx(
                                      resourceFilter === entry.id
                                        ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white shadow-sm"
                                        : "text-[#302d45] hover:bg-white",
                                    ),
                                  )}
                                  onClick={($event: any) => {
                                    setResourceFilter(entry.id);
                                  }}
                                >
                                  {entry.label}
                                </button>
                              ),
                            )}
                          </div>
                        </div>
                        {filteredResources.length ? (
                          <ul className="divide-y divide-[#efedf3] overflow-hidden rounded-[12px] border border-[#efedf3]">
                            {each(filteredResources, (row, __index) => (
                              <li
                                key={row.id}
                                className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3.5"
                              >
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#efe6ff] px-2.5 py-1 text-[11px] font-bold text-violet-800">
                                      <FileCode2 className="size-3.5" /> {row.resource_type}
                                    </span>
                                    <span
                                      className={cx(
                                        "rounded-full px-2.5 py-1 text-[11px] font-bold",
                                        cx(resourceStatusClass(row)),
                                      )}
                                    >
                                      {resourceStatusLabel(row)}
                                    </span>
                                  </div>
                                  <p className="mt-1.5 truncate text-[13px] font-semibold text-[#211c3a]">
                                    {row.package_path}
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  {row.resource_type === "template" && row.local_document_id ? (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="h-9 rounded-[8px] border-[#ded9eb] bg-white text-[12px]"
                                      disabled={acting}
                                      onClick={($event: any) => {
                                        runPreview(row.local_document_id!);
                                      }}
                                    >
                                      <Eye className="mr-1.5 size-3.5" />
                                      {"Preview "}
                                    </Button>
                                  ) : null}
                                  {developerMode && row.local_document_id ? (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="h-9 rounded-[8px] border-[#ded9eb] bg-white text-[12px]"
                                      asChild
                                    >
                                      <Link href={adminUrl(`/builder/${row.local_document_id}/edit`)}>
                                        <Pencil className="mr-1.5 size-3.5" />
                                        {"Edit "}
                                      </Link>
                                    </Button>
                                  ) : null}
                                  {isChildTheme && row.override_source === "child_override" ? (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="h-9 rounded-[8px] border-[#ded9eb] bg-white text-[12px]"
                                      disabled={acting}
                                      onClick={($event: any) => {
                                        compareOverride(row.id);
                                      }}
                                    >
                                      {" Compare Parent "}
                                    </Button>
                                  ) : null}
                                  {(canUpdateThemes || canManageThemeOverrides) &&
                                  (row.is_customized || row.override_source === "child_override") &&
                                  (row.resource_type === "template" || row.resource_type === "design_tokens") ? (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="h-9 rounded-[8px] border-[#ded9eb] bg-white text-[12px]"
                                      disabled={acting}
                                      onClick={($event: any) => {
                                        resetResource(row.id, row.package_path);
                                      }}
                                    >
                                      {isChildTheme && row.override_source === "child_override"
                                        ? "Reset to Parent"
                                        : "Reset"}
                                    </Button>
                                  ) : null}
                                </div>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="rounded-[12px] border border-dashed border-[#dfdbea] bg-[#faf9fd] px-4 py-8 text-center text-[13px] text-[#66637a]">
                            {theme.resources?.length
                              ? "No resources match this filter."
                              : "No resources registered for this theme."}
                          </p>
                        )}
                        {!templateResources.length ? (
                          <p className="mt-3 text-[12px] text-[#8a859f]">
                            {
                              " Installed-theme preview is available for template resources. Previewing uninstalled ZIP packages is not supported. "
                            }
                          </p>
                        ) : null}
                      </section>
                      {sitePreviewOpen && theme ? (
                        <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h2 className="text-[16px] font-extrabold">Site preview</h2>
                              <p className="mt-1 text-[12px] text-[#8a859f]">
                                {" Full-site preview of this theme "}
                                {theme.has_demo_package ? (
                                  <>{" using isolated demonstration content "}</>
                                ) : (
                                  <>{" using your current CMS content "}</>
                                )}
                                {" . Does not activate the theme or write demo content. "}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="inline-flex rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] p-1">
                                {each(
                                  [
                                    { id: "desktop", icon: Monitor, label: "Desktop" },
                                    { id: "tablet", icon: Tablet, label: "Tablet" },
                                    { id: "mobile", icon: Smartphone, label: "Mobile" },
                                  ],
                                  (entry, __index) => (
                                    <button
                                      key={entry.id}
                                      className={cx(
                                        "inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[12px] font-semibold transition",
                                        cx(
                                          sitePreviewViewport === entry.id
                                            ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white shadow-sm"
                                            : "text-[#302d45] hover:bg-white",
                                        ),
                                      )}
                                      aria-label={entry.label}
                                      onClick={($event: any) => {
                                        setSitePreviewViewport(entry.id);
                                      }}
                                    >
                                      <Dynamic as={entry.icon} className="size-3.5" />
                                      <span className="hidden sm:inline">{entry.label}</span>
                                    </button>
                                  ),
                                )}
                              </div>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-9 rounded-[8px] border-[#ded9eb]"
                                onClick={refreshSitePreview}
                              >
                                <RefreshCw className="mr-1.5 size-3.5" />
                                {"Refresh "}
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-9 rounded-[8px] border-[#ded9eb]"
                                onClick={($event: any) => {
                                  bindings.sitePreviewOpen.value = false;
                                }}
                              >
                                {" Close "}
                              </Button>
                            </div>
                          </div>
                          <div className="overflow-auto rounded-[12px] border border-[#efedf3] bg-[#f3f1f8] p-3">
                            <iframe
                              key={sitePreviewKey}
                              title="Theme site preview"
                              className="mx-auto min-h-[520px] overflow-hidden rounded-[10px] border border-[#e5e1ed] bg-white transition-[width]"
                              style={cssStyle({ width: sitePreviewFrameWidth, height: "70vh" })}
                              src={sitePreviewSrc}
                            />
                          </div>
                        </section>
                      ) : null}
                      {preview ? (
                        <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h2 className="text-[16px] font-extrabold">Template preview</h2>
                              <p className="mt-1 text-[12px] text-[#8a859f]">
                                {" Preview does not activate the theme or change published content. "}
                              </p>
                            </div>
                            <div className="inline-flex rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] p-1">
                              {each(
                                [
                                  { id: "desktop", icon: Monitor, label: "Desktop" },
                                  { id: "tablet", icon: Tablet, label: "Tablet" },
                                  { id: "mobile", icon: Smartphone, label: "Mobile" },
                                ],
                                (entry, __index) => (
                                  <button
                                    key={entry.id}
                                    className={cx(
                                      "inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[12px] font-semibold transition",
                                      cx(
                                        previewViewport === entry.id
                                          ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white shadow-sm"
                                          : "text-[#302d45] hover:bg-white",
                                      ),
                                    )}
                                    aria-label={entry.label}
                                    onClick={($event: any) => {
                                      setPreviewViewport(entry.id);
                                    }}
                                  >
                                    <Dynamic as={entry.icon} className="size-3.5" />
                                    <span className="hidden sm:inline">{entry.label}</span>
                                  </button>
                                ),
                              )}
                            </div>
                          </div>
                          <div className="overflow-auto rounded-[12px] border border-[#efedf3] bg-[#f3f1f8] p-3">
                            <iframe
                              title="Theme template preview"
                              className="mx-auto min-h-[360px] overflow-hidden rounded-[10px] border border-[#e5e1ed] bg-white transition-[width]"
                              sandbox=""
                              style={cssStyle({ width: previewFrameWidth })}
                              srcDoc={previewSrcdoc}
                            />
                          </div>
                        </section>
                      ) : null}
                      {compareResult ? (
                        <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <h2 className="text-[16px] font-extrabold">Compare Parent and Child</h2>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-9 rounded-[8px] border-[#ded9eb]"
                              onClick={($event: any) => {
                                bindings.compareResult.value = null;
                              }}
                            >
                              {" Clear "}
                            </Button>
                          </div>
                          <pre className="overflow-x-auto rounded-[12px] bg-[#f8f7fc] p-4 text-xs text-[#302d45]">
                            {JSON.stringify(compareResult, null, 2)}
                          </pre>
                        </section>
                      ) : null}
                      {updateReport ? (
                        <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <h2 className="text-[16px] font-extrabold">Last update report</h2>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-9 rounded-[8px] border-[#ded9eb]"
                              onClick={($event: any) => {
                                bindings.updateReport.value = null;
                              }}
                            >
                              {" Clear "}
                            </Button>
                          </div>
                          <pre className="overflow-x-auto rounded-[12px] bg-[#f8f7fc] p-4 text-xs text-[#302d45]">
                            {JSON.stringify(updateReport, null, 2)}
                          </pre>
                        </section>
                      ) : null}
                    </div>
                    <aside className="space-y-4 xl:sticky xl:top-[78px]">
                      <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <div className="flex gap-4">
                          <div className="grid h-[112px] w-[96px] shrink-0 place-items-center rounded-[10px] bg-gradient-to-br from-[#f3ecff] to-[#e6e7ff] text-violet-500">
                            <ImagePlaceholder className="size-8" />
                          </div>
                          <div className="min-w-0">
                            <h2 className="text-[17px] font-extrabold leading-tight">{theme.name}</h2>
                            {theme.is_active ? (
                              <span className="mt-2 inline-block rounded-full bg-[#d8fbe3] px-3 py-1 text-[11px] font-bold text-green-800">
                                {" Active Theme "}
                              </span>
                            ) : null}
                            <p className="mt-2 text-[12px]">
                              {" Version: "}
                              <b>v{theme.version}</b>
                            </p>
                            <p className="mt-1 text-[12px]">
                              {" Type: "}
                              <b>{themeTypeLabel}</b>
                            </p>
                            <p className="mt-1 text-[12px]">
                              {" By: "}
                              <b className="text-violet-800">{theme.author?.name || "Unknown"}</b>
                            </p>
                          </div>
                        </div>
                        <div className="mt-4 divide-y divide-[#efedf3]">
                          {canActivateThemes && !theme.is_active ? (
                            <button
                              className="flex h-10 w-full items-center gap-3 text-left text-[13px] font-semibold hover:text-violet-700"
                              disabled={acting}
                              onClick={activate}
                            >
                              <CheckCircle2 className="size-[18px]" />
                              {"Activate Theme "}
                              <ChevronRight className="ml-auto size-4" />
                            </button>
                          ) : null}
                          {canActivateThemes && theme.is_active ? (
                            <button
                              className="flex h-10 w-full items-center gap-3 text-left text-[13px] font-semibold hover:text-violet-700"
                              disabled={acting}
                              onClick={deactivate}
                            >
                              <Power className="size-[18px]" />
                              {"Deactivate "}
                              <ChevronRight className="ml-auto size-4" />
                            </button>
                          ) : null}
                          {canUpdateThemes ? (
                            <button
                              className="flex h-10 w-full items-center gap-3 text-left text-[13px] font-semibold hover:text-violet-700"
                              disabled={acting}
                              onClick={($event: any) => {
                                fileInput?.click();
                              }}
                            >
                              <RefreshCw className="size-[18px]" />
                              {"Update Package "}
                              <ChevronRight className="ml-auto size-4" />
                            </button>
                          ) : null}
                          {developerMode && canDevelopThemes ? (
                            <Link
                              href={adminUrl("/themes/develop")}
                              className="flex h-10 w-full items-center gap-3 text-left text-[13px] font-semibold hover:text-violet-700"
                            >
                              <Layers3 className="size-[18px]" />
                              {"Theme Development "}
                              <ChevronRight className="ml-auto size-4" />
                            </Link>
                          ) : null}
                          {canManageThemeAreas ? (
                            <Link
                              href={adminUrl(`/themes/${theme.id}/content-areas`)}
                              className="flex h-10 w-full items-center gap-3 text-left text-[13px] font-semibold hover:text-violet-700"
                            >
                              <LayoutGrid className="size-[18px]" />
                              {"Content Areas "}
                              <ChevronRight className="ml-auto size-4" />
                            </Link>
                          ) : null}
                          {canManageThemeParts ? (
                            <Link
                              href={adminUrl(`/themes/${theme.id}/template-parts`)}
                              className="flex h-10 w-full items-center gap-3 text-left text-[13px] font-semibold hover:text-violet-700"
                            >
                              <PanelTop className="size-[18px]" />
                              {"Template Parts "}
                              <ChevronRight className="ml-auto size-4" />
                            </Link>
                          ) : null}
                        </div>
                      </section>
                      {diagnostics ? (
                        <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <h2 className="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                            <Activity className="size-5 text-violet-700" />
                            {" Runtime diagnostics "}
                          </h2>
                          <div
                            className={cx(
                              "rounded-[12px] px-3 py-2.5 text-[13px] font-semibold",
                              cx(
                                diagnostics.healthy
                                  ? "bg-[#d8fbe3] text-[#087536]"
                                  : "bg-[#ffe8e8] text-[#b42318]",
                              ),
                            )}
                          >
                            {diagnostics.runtime.message}
                          </div>
                          <dl className="mt-3 grid gap-2 text-[12px] text-[#4b4663]">
                            <div className="flex justify-between gap-3">
                              <dt className="text-[#8a859f]">Framework</dt>
                              <dd className="font-semibold">{diagnostics.frontend.framework || "—"}</dd>
                            </div>
                            <div className="flex justify-between gap-3">
                              <dt className="text-[#8a859f]">Entry</dt>
                              <dd
                                className="max-w-[60%] truncate font-mono text-[11px]"
                                title={diagnostics.frontend.entry || ""}
                              >
                                {diagnostics.frontend.entry || "—"}{" "}
                                {diagnostics.frontend.entry ? (
                                  <span>
                                    {" ("}
                                    {diagnostics.frontend.entry_exists ? "found" : "missing"}
                                    {") "}
                                  </span>
                                ) : null}
                              </dd>
                            </div>
                            <div className="flex justify-between gap-3">
                              <dt className="text-[#8a859f]">Executable frontend</dt>
                              <dd className="font-semibold">
                                {diagnostics.executable_frontend.approved ? "approved" : "not approved"}
                              </dd>
                            </div>
                            <div className="flex justify-between gap-3">
                              <dt className="text-[#8a859f]">Site frontend</dt>
                              <dd className="font-semibold">{diagnostics.site_frontend}</dd>
                            </div>
                            <div className="flex justify-between gap-3">
                              <dt className="text-[#8a859f]">Status</dt>
                              <dd className="font-mono text-[11px]">{diagnostics.runtime.status}</dd>
                            </div>
                          </dl>
                          {diagnostics.corrective_actions?.length ? (
                            <ul className="mt-3 list-decimal space-y-1.5 pl-4 text-[12px] text-[#5b5674]">
                              {each(diagnostics.corrective_actions, (action, index) => (
                                <li key={`d-${index}`}>{action}</li>
                              ))}
                            </ul>
                          ) : null}
                        </section>
                      ) : null}
                      {compatibility ? (
                        <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <h2 className="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                            <ShieldCheck className="size-5 text-violet-700" />
                            {" Compatibility "}
                          </h2>
                          <div
                            className={cx(
                              "rounded-[12px] px-3 py-2.5 text-[13px] font-semibold",
                              cx(
                                compatibility.compatible
                                  ? "bg-[#d8fbe3] text-[#087536]"
                                  : "bg-[#ffe8e8] text-[#b42318]",
                              ),
                            )}
                          >
                            {compatibility.compatible
                              ? "Compatible with this Branble runtime."
                              : "Compatibility errors block activation."}
                          </div>
                          <p className="mt-2 text-[11px] leading-4 text-[#8a859f]">
                            {" Package signatures are not verified. Cryptographic trust is not claimed. "}
                          </p>
                          {compatibility.errors.length ? (
                            <ul className="mt-3 space-y-1.5 text-[12px] text-[#b42318]">
                              {each(compatibility.errors, (issue, index) => (
                                <li key={`e-${index}`}>{issue.message}</li>
                              ))}
                            </ul>
                          ) : null}
                          {compatibility.warnings.length ? (
                            <ul className="mt-3 space-y-1.5 text-[12px] text-[#9a6700]">
                              {each(compatibility.warnings, (issue, index) => (
                                <li key={`w-${index}`}>{issue.message}</li>
                              ))}
                            </ul>
                          ) : null}
                        </section>
                      ) : null}
                      {canCreateChild ? (
                        <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <h2 className="mb-2 flex items-center gap-2 text-[16px] font-extrabold">
                            <GitBranch className="size-5 text-violet-700" />
                            {" Create Child Theme "}
                          </h2>
                          <p className="text-[12px] leading-[18px] text-[#5b5674]">
                            {
                              " Inherit this parent and keep customizations in a child package so the parent stays updateable. "
                            }
                          </p>
                          <label
                            className="mt-3 block text-[12px] font-semibold text-[#4b4663]"
                            htmlFor="child-theme-name"
                          >
                            {" Child Theme name "}
                          </label>
                          <Input
                            id="child-theme-name"
                            modelValue={childName}
                            onUpdateModelValue={($value: any) => {
                              bindings.childName.value = $value;
                            }}
                            className="mt-1.5 h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                            placeholder={`${theme.name} Child`}
                          />
                          <Button
                            className="mt-3 h-10 w-full rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-[13px]"
                            disabled={acting}
                            onClick={createChild}
                          >
                            {" Create Child Theme "}
                          </Button>
                        </section>
                      ) : null}
                      {theme.child_themes?.length ? (
                        <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <h2 className="mb-3 text-[16px] font-extrabold">Child Themes</h2>
                          <ul className="divide-y divide-[#efedf3] overflow-hidden rounded-[12px] border border-[#efedf3]">
                            {each(theme.child_themes, (child, __index) => (
                              <li
                                key={child.id}
                                className="flex items-center justify-between gap-2 px-3 py-2.5 text-[13px]"
                              >
                                <Link
                                  href={adminUrl(`/themes/${child.id}`)}
                                  className="min-w-0 truncate font-semibold hover:text-violet-700"
                                >
                                  {child.name}{" "}
                                  <span className="block text-[11px] font-medium text-[#8a859f]">
                                    {child.package_id}
                                    {" · v"}
                                    {child.version}
                                  </span>
                                </Link>
                                {child.is_active ? (
                                  <span className="shrink-0 rounded-full bg-[#d8fbe3] px-2 py-0.5 text-[10px] font-bold text-green-800">
                                    {" Active "}
                                  </span>
                                ) : null}
                              </li>
                            ))}
                          </ul>
                        </section>
                      ) : null}
                      <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <h2 className="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                          <Lightbulb className="size-5 text-violet-700" />
                          {"Theme Tips "}
                        </h2>
                        <ul className="space-y-2.5 text-[12px] leading-[18px]">
                          <li className="flex gap-2.5">
                            <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                            {" Theme updates won’t overwrite your content or marked customizations. "}
                          </li>
                          <li className="flex gap-2.5">
                            <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                            {" Preview your theme here without activating it. "}
                          </li>
                          <li className="flex gap-2.5">
                            <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                            {" Use a Child Theme when you need lasting customizations on an updatable parent. "}
                          </li>
                        </ul>
                      </section>
                    </aside>
                  </div>
                </>
              ) : null}
            </main>
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Show;
