import { Checkbox } from "@/components/ui/checkbox/Checkbox";
import { screen, viewValues, each, toggleValue, checkedValue } from "@/model";
import { cn as cx } from "@/lib/utils";
import { useDeveloperMode } from "@/composables/useDeveloperMode";
import ThemeAlertBanner from "@/components/themes/ThemeAlertBanner";
import ThemeFieldControl from "@/components/themes/ThemeFieldControl";
import { Button } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import { listThemeContentAreas, resetThemeContentArea, updateThemeContentArea } from "@/lib/themes-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BreadcrumbItemType } from "@/types";
import type { ThemeContentArea } from "@/types/themes";
import { Head, Link } from "@inertiajs/react";

import { ArrowLeft, ExternalLink, Eye, RotateCcw, Save } from "lucide-react";
import { derived, mount, store, field } from "@/model";

const ContentAreas = screen(function ContentAreasController(ctx) {
  const developerMode = useDeveloperMode();
  const props = ctx.inputs<{ themeId: string }>();
  const { canManageThemeAreas } = useCmsPermissions();
  const themeName = field("");
  const isActive = field(false);
  const areas = field<ThemeContentArea[]>([]);
  const loading = field(true);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const flash = field<string | null>(null);
  const busyKey = field<string | null>(null);
  const drafts = store<Record<string, { values: Record<string, unknown>; enabled: boolean }>>({});
  const fieldErrors = store<Record<string, Record<string, string>>>({});
  const bindInputs = store<Record<string, string>>({});
  const breadcrumbs = derived<BreadcrumbItemType[]>(() => [
    { title: "Themes", href: adminUrl("/themes") },
    { title: themeName.value || "Theme", href: adminUrl(`/themes/${props.themeId}`) },
    { title: "Content Areas", href: adminUrl(`/themes/${props.themeId}/content-areas`) },
  ]);
  function initDraft(area: ThemeContentArea) {
    const values: Record<string, unknown> = {};
    for (const field of area.field_schema ?? []) {
      values[field.key] =
        area.field_values?.[field.key] ?? field.default ?? (field.type === "boolean" ? false : "");
    }
    drafts[area.key] = { values, enabled: area.is_enabled };
    fieldErrors[area.key] = {};
    bindInputs[area.key] = bindInputs[area.key] ?? "";
  }
  function applyArea(next: ThemeContentArea) {
    areas.value = areas.value.map((area) => (area.key === next.key ? next : area));
    initDraft(next);
  }
  function messageFrom(err: unknown, fallback: string): string {
    return err instanceof ApiClientError ? err.message : fallback;
  }
  async function load() {
    loading.value = true;
    error.value = null;
    try {
      const payload = await listThemeContentAreas(props.themeId);
      themeName.value = payload.theme_name;
      isActive.value = payload.is_active;
      areas.value = payload.content_areas;
      areas.value.forEach(initDraft);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = messageFrom(err, "Unable to load content areas.");
      }
    } finally {
      loading.value = false;
    }
  }
  function isDirty(area: ThemeContentArea): boolean {
    const draft = drafts[area.key];
    if (!draft) return false;
    if (draft.enabled !== area.is_enabled) return true;
    if (area.mode !== "fields") return false;
    return (area.field_schema ?? []).some((field) => {
      const saved = area.field_values?.[field.key] ?? field.default ?? (field.type === "boolean" ? false : "");
      return draft.values[field.key] !== saved;
    });
  }
  async function saveArea(area: ThemeContentArea) {
    const draft = drafts[area.key];
    if (!draft || busyKey.value) return;
    busyKey.value = area.key;
    error.value = null;
    flash.value = null;
    fieldErrors[area.key] = {};
    try {
      if (area.mode === "fields") {
        applyArea(
          await updateThemeContentArea(props.themeId, area.key, {
            fields: { ...draft.values },
            is_enabled: draft.enabled,
          }),
        );
      } else {
        applyArea(
          await updateThemeContentArea(props.themeId, area.key, {
            is_enabled: draft.enabled,
          }),
        );
      }
      flash.value = `${area.name} saved.`;
      toast.success(flash.value);
    } catch (err) {
      fieldErrors[area.key] = apiFieldErrorsToMap(err);
      error.value = messageFrom(err, "Unable to save content area.");
      notifyApiError(err, {
        fallback: "Unable to save content area.",
        dedupeKey: `content-area-save:${area.key}`,
      });
    } finally {
      busyKey.value = null;
    }
  }
  async function resetArea(area: ThemeContentArea) {
    if (busyKey.value || !window.confirm(`Reset "${area.name}" to the theme defaults?`)) return;
    busyKey.value = area.key;
    error.value = null;
    flash.value = null;
    try {
      applyArea(await resetThemeContentArea(props.themeId, area.key));
      flash.value = `${area.name} reset to defaults.`;
      toast.success(flash.value);
    } catch (err) {
      error.value = messageFrom(err, "Unable to reset content area.");
      notifyApiError(err, {
        fallback: "Unable to reset content area.",
        dedupeKey: `content-area-reset:${area.key}`,
      });
    } finally {
      busyKey.value = null;
    }
  }
  async function bindDocument(area: ThemeContentArea) {
    const documentId = (bindInputs[area.key] ?? "").trim();
    if (!documentId || busyKey.value) return;
    busyKey.value = area.key;
    error.value = null;
    flash.value = null;
    try {
      applyArea(await updateThemeContentArea(props.themeId, area.key, { document_id: documentId }));
      bindInputs[area.key] = "";
      flash.value = `Document bound to ${area.name}.`;
      toast.success(flash.value);
    } catch (err) {
      error.value = messageFrom(err, "Unable to bind document.");
      notifyApiError(err, { fallback: "Unable to bind document.", dedupeKey: `content-area-bind:${area.key}` });
    } finally {
      busyKey.value = null;
    }
  }
  mount(() => {
    void load();
  });
  const bindings = {
    developerMode,
    props,
    canManageThemeAreas,
    themeName,
    isActive,
    areas,
    loading,
    forbidden,
    error,
    flash,
    busyKey,
    drafts,
    fieldErrors,
    bindInputs,
    breadcrumbs,
  };
  return ($slots) => {
    const {
      developerMode,
      props,
      canManageThemeAreas,
      themeName,
      isActive,
      areas,
      loading,
      forbidden,
      error,
      flash,
      busyKey,
      drafts,
      fieldErrors,
      bindInputs,
      breadcrumbs,
    } = viewValues(bindings);
    const { themeId } = props;
    return (
      <>
        <Head title={`Content Areas${themeName ? ` · ${themeName}` : ""}`} />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="min-h-full bg-[#f8f7fb] p-4 text-[#17152b] md:p-6">
            <div className="mx-auto max-w-[980px]">
              <Link
                href={adminUrl(`/themes/${themeId}`)}
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5b5674] hover:text-violet-700"
              >
                <ArrowLeft className="size-4" />
                {"Back to theme "}
              </Link>
              <header className="mb-5 mt-3">
                <h1 className="text-[22px] font-extrabold tracking-[-.03em]">Content Areas</h1>
                <p className="mt-1 text-[13.5px] text-[#4b4663]">
                  {" Editable regions declared by "}
                  <b>{themeName || "this theme"}</b>
                  {". Fields areas use simple controls; Builder areas open in the visual editor. "}
                  {themeName && !isActive ? (
                    <span className="text-[#9a6700]">This theme is not active.</span>
                  ) : null}
                </p>
              </header>
              {forbidden || flash || error ? (
                <div className="mb-4 space-y-2">
                  {forbidden ? (
                    <ThemeAlertBanner
                      variant="error"
                      title="Permission required"
                      message="You do not have permission to manage content areas."
                      dismissible={false}
                    />
                  ) : error ? (
                    <ThemeAlertBanner
                      variant="error"
                      message={error}
                      onDismiss={($event: any) => {
                        bindings.error.value = null;
                      }}
                    />
                  ) : null}
                  {flash ? (
                    <ThemeAlertBanner
                      variant="success"
                      message={flash}
                      onDismiss={($event: any) => {
                        bindings.flash.value = null;
                      }}
                    />
                  ) : null}
                </div>
              ) : null}
              {loading ? (
                <div className="space-y-4">
                  <Skeleton className="h-40 w-full rounded-[14px]" />
                  <Skeleton className="h-40 w-full rounded-[14px]" />
                </div>
              ) : !forbidden && !areas.length ? (
                <p className="rounded-[14px] border border-dashed border-[#d9d5e7] bg-white p-8 text-center text-[13.5px] text-[#5c5872]">
                  {" This theme does not declare any content areas. "}
                </p>
              ) : (
                <div className="space-y-4">
                  {each(areas, (area, __index) => (
                    <section
                      key={area.key}
                      className="rounded-[14px] border border-[#e4e1ed] bg-white p-5 shadow-[0_1px_3px_rgba(22,18,42,0.03)]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-[16px] font-bold">{area.name}</h2>
                            <span className="rounded-full bg-[#f1eff7] px-2.5 py-0.5 text-[11px] font-semibold text-[#4b4663]">
                              {area.mode === "fields" ? "Configurable Fields" : "Builder Composition"}
                            </span>
                            <span
                              className={cx(
                                "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                                cx(
                                  area.is_customized
                                    ? "bg-[#fff3d6] text-[#9a6700]"
                                    : "bg-[#f1eff7] text-[#66637a]",
                                ),
                              )}
                            >
                              {area.is_customized ? "Customized" : "Default"}
                            </span>
                            {!area.is_enabled ? (
                              <span className="rounded-full bg-[#ffe8e8] px-2.5 py-0.5 text-[11px] font-semibold text-[#b42318]">
                                {" Disabled "}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 font-mono text-[11.5px] text-[#8a859f]">{area.key}</p>
                          {area.description ? (
                            <p className="mt-1 text-[13px] text-[#4b4663]">{area.description}</p>
                          ) : null}
                        </div>
                        {canManageThemeAreas && !area.meta?.declaration_removed ? (
                          <Button
                            type="button"
                            variant="outline"
                            className="h-9 rounded-lg border-[#dcd8e8] bg-white px-3 text-[12.5px]"
                            disabled={busyKey !== null}
                            onClick={($event: any) => {
                              resetArea(area);
                            }}
                          >
                            <RotateCcw className="mr-1.5 size-3.5" />
                            {"Restore defaults "}
                          </Button>
                        ) : null}
                      </div>
                      {area.mode === "fields" && drafts[area.key] ? (
                        <form
                          className="mt-4 space-y-4 border-t border-[#efedf3] pt-4"
                          onSubmit={($event: any) => {
                            $event.preventDefault();
                            saveArea(area);
                          }}
                        >
                          <label className="flex items-center gap-2.5 text-[13px] font-semibold">
                            <Checkbox
                              checked={checkedValue(drafts[area.key].enabled, "on")}
                              onChange={($event: any) => {
                                drafts[area.key].enabled = toggleValue(
                                  drafts[area.key].enabled,
                                  "on",
                                  $event.target.checked,
                                );
                              }}
                              disabled={!canManageThemeAreas || busyKey !== null}
                            />
                            {" Area enabled "}
                          </label>
                          <div className="grid gap-4 md:grid-cols-2">
                            {each(area.field_schema, (field, __index) => (
                              <ThemeFieldControl
                                key={field.key}
                                modelValue={drafts[area.key].values[field.key]}
                                onUpdateModelValue={($value: any) => {
                                  drafts[area.key].values[field.key] = $value;
                                }}
                                field={field}
                                disabled={!canManageThemeAreas || busyKey !== null}
                                error={fieldErrors[area.key]?.[field.key]}
                                className={cx(
                                  field.type === "textarea" || field.type === "richtext" ? "md:col-span-2" : "",
                                )}
                              />
                            ))}
                          </div>
                          {!(area.field_schema ?? []).length ? (
                            <p className="text-[13px] text-[#5c5872]">No fields declared.</p>
                          ) : null}
                          {canManageThemeAreas ? (
                            <div className="flex justify-end">
                              <Button
                                type="submit"
                                className="h-9 rounded-lg bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px]"
                                disabled={busyKey !== null || !isDirty(area)}
                              >
                                <Save className="mr-1.5 size-4" />
                                {busyKey === area.key ? "Saving…" : "Save changes"}
                              </Button>
                            </div>
                          ) : null}
                        </form>
                      ) : area.mode === "builder" && drafts[area.key] ? (
                        <div className="mt-4 space-y-4 border-t border-[#efedf3] pt-4">
                          <p className="text-[13px] text-[#4b4663]">
                            {
                              " This area uses a Universal Builder Document. Open the visual editor to change the composition. Enable or disable the slot without editing the document. "
                            }
                          </p>
                          <label className="flex items-center gap-2.5 text-[13px] font-semibold">
                            <Checkbox
                              checked={checkedValue(drafts[area.key].enabled, "on")}
                              onChange={($event: any) => {
                                drafts[area.key].enabled = toggleValue(
                                  drafts[area.key].enabled,
                                  "on",
                                  $event.target.checked,
                                );
                              }}
                              disabled={!canManageThemeAreas}
                            />
                            {" Area enabled "}
                          </label>
                          <div className="flex flex-wrap items-center gap-3">
                            {developerMode && area.document_id && canManageThemeAreas ? (
                              <Link
                                href={adminUrl(`/builder/${area.document_id}/edit`)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px] font-semibold text-white"
                              >
                                <ExternalLink className="size-4" />
                                {"Open in Builder "}
                              </Link>
                            ) : !area.document_id ? (
                              <span className="text-[13px] text-[#5c5872]">No Builder document is bound yet.</span>
                            ) : null}
                            {isActive && area.is_enabled && area.document_id ? (
                              <a
                                href="/"
                                target="_blank"
                                rel="noopener"
                                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#dcd8e8] bg-white px-3 text-[12.5px] font-semibold text-[#4b4663] hover:border-[#bdb6d4]"
                              >
                                <Eye className="size-3.5" />
                                {"Preview site "}
                              </a>
                            ) : null}
                            {area.document_id ? (
                              <span className="font-mono text-[11.5px] text-[#8a859f]">{area.document_id}</span>
                            ) : null}
                          </div>
                          {canManageThemeAreas ? (
                            <form
                              className="flex flex-wrap items-center gap-2"
                              onSubmit={($event: any) => {
                                $event.preventDefault();
                                bindDocument(area);
                              }}
                            >
                              <input
                                value={bindInputs[area.key] ?? ""}
                                onChange={($event: any) => {
                                  bindInputs[area.key] = $event.target.value;
                                }}
                                type="text"
                                placeholder="Builder document ID (UUID)"
                                className="h-9 min-w-[260px] flex-1 rounded-lg border border-[#dcd8e8] bg-white px-3 text-[13px] outline-none focus:border-[#8b5cf6]"
                              />
                              <Button
                                type="submit"
                                variant="outline"
                                className="h-9 rounded-lg border-[#dcd8e8] bg-white px-3 text-[12.5px]"
                                disabled={busyKey !== null || !(bindInputs[area.key] ?? "").trim()}
                              >
                                {area.document_id ? "Replace document" : "Bind document"}
                              </Button>
                            </form>
                          ) : null}
                          {canManageThemeAreas ? (
                            <div className="flex justify-end">
                              <Button
                                type="button"
                                className="h-9 rounded-lg bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px]"
                                disabled={busyKey !== null || !isDirty(area)}
                                onClick={($event: any) => {
                                  saveArea(area);
                                }}
                              >
                                <Save className="mr-1.5 size-4" />
                                {busyKey === area.key ? "Saving…" : "Save enabled state"}
                              </Button>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </section>
                  ))}
                </div>
              )}
            </div>
          </div>
        </AppLayout>
      </>
    );
  };
});
export default ContentAreas;
