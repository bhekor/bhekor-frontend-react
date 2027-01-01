import { screen, viewValues, each } from "@/model";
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
import { listThemeTemplateParts, resetThemeTemplatePart, updateThemeTemplatePartSettings } from "@/lib/themes-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BreadcrumbItemType } from "@/types";
import type { ThemeTemplatePart } from "@/types/themes";
import { Head, Link } from "@inertiajs/react";

import { ArrowLeft, ExternalLink, RotateCcw, Save } from "lucide-react";
import { derived, mount, store, field } from "@/model";

const TemplateParts = screen(function TemplatePartsController(ctx) {
  const developerMode = useDeveloperMode();
  const props = ctx.inputs<{ themeId: string }>();
  const { canManageThemeParts } = useCmsPermissions();
  const themeName = field("");
  const isActive = field(false);
  const parts = field<ThemeTemplatePart[]>([]);
  const loading = field(true);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const flash = field<string | null>(null);
  const busyKey = field<string | null>(null);
  const drafts = store<Record<string, Record<string, unknown>>>({});
  const fieldErrors = store<Record<string, Record<string, string>>>({});
  const breadcrumbs = derived<BreadcrumbItemType[]>(() => [
    { title: "Themes", href: adminUrl("/themes") },
    { title: themeName.value || "Theme", href: adminUrl(`/themes/${props.themeId}`) },
    { title: "Template Parts", href: adminUrl(`/themes/${props.themeId}/template-parts`) },
  ]);
  function settingFields(part: ThemeTemplatePart) {
    return part.settings_schema ?? [];
  }
  function savedValue(part: ThemeTemplatePart, key: string): unknown {
    const field = settingFields(part).find((item) => item.key === key);
    return part.settings_values[key] ?? field?.default ?? (field?.type === "boolean" ? false : "");
  }
  function initDraft(part: ThemeTemplatePart) {
    const values: Record<string, unknown> = {};
    for (const field of settingFields(part)) {
      values[field.key] = savedValue(part, field.key);
    }
    drafts[part.key] = values;
    fieldErrors[part.key] = {};
  }
  function applyPart(next: ThemeTemplatePart) {
    parts.value = parts.value.map((part) => (part.key === next.key ? next : part));
    initDraft(next);
  }
  function messageFrom(err: unknown, fallback: string): string {
    return err instanceof ApiClientError ? err.message : fallback;
  }
  function isDirty(part: ThemeTemplatePart): boolean {
    const draft = drafts[part.key];
    if (!draft) return false;
    return settingFields(part).some((field) => draft[field.key] !== savedValue(part, field.key));
  }
  function statusLabel(part: ThemeTemplatePart): string {
    if (part.type === "builder") return part.is_overridden ? "Override active" : "Using packaged default";
    return part.is_overridden ? "Settings customized" : "Default settings";
  }
  async function load() {
    loading.value = true;
    error.value = null;
    try {
      const payload = await listThemeTemplateParts(props.themeId);
      themeName.value = payload.theme_name;
      isActive.value = payload.is_active;
      parts.value = payload.template_parts;
      parts.value.forEach(initDraft);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = messageFrom(err, "Unable to load template parts.");
      }
    } finally {
      loading.value = false;
    }
  }
  async function savePart(part: ThemeTemplatePart) {
    const draft = drafts[part.key];
    if (!draft || busyKey.value) return;
    busyKey.value = part.key;
    error.value = null;
    flash.value = null;
    fieldErrors[part.key] = {};
    try {
      applyPart(await updateThemeTemplatePartSettings(props.themeId, part.key, { ...draft }));
      flash.value = `${part.name} saved.`;
      toast.success(flash.value);
    } catch (err) {
      fieldErrors[part.key] = apiFieldErrorsToMap(err);
      error.value = messageFrom(err, "Unable to save template part.");
      notifyApiError(err, {
        fallback: "Unable to save template part.",
        dedupeKey: `template-part-save:${part.key}`,
      });
    } finally {
      busyKey.value = null;
    }
  }
  async function resetPart(part: ThemeTemplatePart) {
    if (busyKey.value || !window.confirm(`Reset "${part.name}" to the theme original?`)) return;
    busyKey.value = part.key;
    error.value = null;
    flash.value = null;
    try {
      applyPart(await resetThemeTemplatePart(props.themeId, part.key));
      flash.value = `${part.name} reset.`;
      toast.success(flash.value);
    } catch (err) {
      error.value = messageFrom(err, "Unable to reset template part.");
      notifyApiError(err, {
        fallback: "Unable to reset template part.",
        dedupeKey: `template-part-reset:${part.key}`,
      });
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
    canManageThemeParts,
    themeName,
    isActive,
    parts,
    loading,
    forbidden,
    error,
    flash,
    busyKey,
    drafts,
    fieldErrors,
    breadcrumbs,
  };
  return ($slots) => {
    const {
      developerMode,
      props,
      canManageThemeParts,
      themeName,
      isActive,
      parts,
      loading,
      forbidden,
      error,
      flash,
      busyKey,
      drafts,
      fieldErrors,
      breadcrumbs,
    } = viewValues(bindings);
    const { themeId } = props;
    return (
      <>
        <Head title={`Template Parts${themeName ? ` · ${themeName}` : ""}`} />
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
                <h1 className="text-[22px] font-extrabold tracking-[-.03em]">Template Parts</h1>
                <p className="mt-1 text-[13.5px] text-[#4b4663]">
                  {" Reusable header, footer, and layout parts declared by "}
                  <b>{themeName || "this theme"}</b>
                  {". "}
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
                      message="You do not have permission to manage template parts."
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
                  <Skeleton className="h-32 w-full rounded-[14px]" />
                  <Skeleton className="h-32 w-full rounded-[14px]" />
                </div>
              ) : !forbidden && !parts.length ? (
                <p className="rounded-[14px] border border-dashed border-[#d9d5e7] bg-white p-8 text-center text-[13.5px] text-[#5c5872]">
                  {" This theme does not declare any template parts. "}
                </p>
              ) : (
                <div className="space-y-4">
                  {each(parts, (part, __index) => (
                    <section
                      key={part.key}
                      className="rounded-[14px] border border-[#e4e1ed] bg-white p-5 shadow-[0_1px_3px_rgba(22,18,42,0.03)]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-[16px] font-bold">{part.name}</h2>
                            <span className="rounded-full bg-[#f1eff7] px-2.5 py-0.5 text-[11px] font-semibold text-[#4b4663]">
                              {part.type === "framework" ? "Framework" : "Builder"}
                            </span>
                            <span
                              className={cx(
                                "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                                cx(
                                  part.is_overridden
                                    ? "bg-[#fff3d6] text-[#9a6700]"
                                    : "bg-[#f1eff7] text-[#66637a]",
                                ),
                              )}
                            >
                              {statusLabel(part)}
                            </span>
                            {part.area ? (
                              <span className="text-[11.5px] text-[#8a859f]">
                                {"Area: "}
                                {part.area}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 font-mono text-[11.5px] text-[#8a859f]">
                            {part.key}
                            {part.component ? (
                              <>
                                {" · "}
                                {part.component}
                              </>
                            ) : null}
                          </p>
                          {part.description ? (
                            <p className="mt-1 text-[13px] text-[#4b4663]">{part.description}</p>
                          ) : null}
                        </div>
                        {canManageThemeParts && part.is_overridden ? (
                          <Button
                            type="button"
                            variant="outline"
                            className="h-9 rounded-lg border-[#dcd8e8] bg-white px-3 text-[12.5px]"
                            disabled={busyKey !== null}
                            onClick={($event: any) => {
                              resetPart(part);
                            }}
                          >
                            <RotateCcw className="mr-1.5 size-3.5" />
                            {"Reset "}
                          </Button>
                        ) : null}
                      </div>
                      {part.type === "framework" ? (
                        <>
                          {settingFields(part).length && drafts[part.key] ? (
                            <form
                              className="mt-4 space-y-4 border-t border-[#efedf3] pt-4"
                              onSubmit={($event: any) => {
                                $event.preventDefault();
                                savePart(part);
                              }}
                            >
                              <div className="grid gap-4 md:grid-cols-2">
                                {each(settingFields(part), (field, __index) => (
                                  <ThemeFieldControl
                                    key={field.key}
                                    modelValue={drafts[part.key][field.key]}
                                    onUpdateModelValue={($value: any) => {
                                      drafts[part.key][field.key] = $value;
                                    }}
                                    field={field}
                                    disabled={!canManageThemeParts}
                                    error={fieldErrors[part.key]?.[field.key]}
                                    className={cx(
                                      field.type === "textarea" || field.type === "richtext"
                                        ? "md:col-span-2"
                                        : "",
                                    )}
                                  />
                                ))}
                              </div>
                              {canManageThemeParts ? (
                                <div className="flex justify-end">
                                  <Button
                                    type="submit"
                                    className="h-9 rounded-lg bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px]"
                                    disabled={busyKey !== null || !isDirty(part)}
                                  >
                                    <Save className="mr-1.5 size-4" />
                                    {busyKey === part.key ? "Saving…" : "Save settings"}
                                  </Button>
                                </div>
                              ) : null}
                            </form>
                          ) : (
                            <p className="mt-4 border-t border-[#efedf3] pt-4 text-[13px] text-[#5c5872]">
                              {" This part is rendered by the theme and exposes no settings. "}
                            </p>
                          )}
                        </>
                      ) : (
                        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#efedf3] pt-4">
                          {developerMode && part.document_id ? (
                            <Link
                              href={adminUrl(`/builder/${part.document_id}/edit`)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px] font-semibold text-white"
                            >
                              <ExternalLink className="size-4" />
                              {"Edit in Theme Builder "}
                            </Link>
                          ) : !part.document_id ? (
                            <span className="text-[13px] text-[#5c5872]">
                              No Builder document is available for this part yet.
                            </span>
                          ) : null}
                          {part.source_path ? (
                            <span className="font-mono text-[11.5px] text-[#8a859f]">{part.source_path}</span>
                          ) : null}
                        </div>
                      )}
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
export default TemplateParts;
