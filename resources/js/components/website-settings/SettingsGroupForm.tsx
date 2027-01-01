import { screen, viewValues, each } from "@/model";
import InputError from "@/components/InputError";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Textarea } from "@/components/controls";
import SettingMediaField from "@/components/website-settings/SettingMediaField";
import SettingsSelect from "@/components/website-settings/SettingsSelect";
import SettingsSkeleton from "@/components/website-settings/SettingsSkeleton";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import { useUnsavedChanges } from "@/composables/useUnsavedChanges";
import { setAdminPath } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import { getSettingsGroup, resetSetting, updateSettingsGroup } from "@/lib/settings-api";
import { listTerms } from "@/lib/taxonomy-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { SettingDefinition, SettingMediaSummary, SettingsGroup } from "@/types/settings";
import type { TermItem } from "@/types/taxonomy";
import { derived, mount, field, observe } from "@/model";

const SettingsGroupForm = screen(function SettingsGroupFormController(ctx) {
  const props = ctx.inputs<{
    group: string;
    intro?: string;
    /** Extra confirm copy when saving (e.g. security admin path). */
    confirmOnSave?: string;
    confirmOnReset?: string;
  }>();
  const { canViewSettings, canUpdateSettings, canManageSettings } = useCmsPermissions();
  const loading = field(true);
  const saving = field(false);
  const resettingKey = field<string | null>(null);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const flash = field<string | null>(null);
  const fieldErrors = field<Record<string, string>>({});
  const groupData = field<SettingsGroup | null>(null);
  const values = field<Record<string, unknown>>({});
  const mediaMeta = field<Record<string, SettingMediaSummary | null>>({});
  const termOptions = field<TermItem[]>([]);
  const snapshot = field("");
  const isDirty = derived(() => snapshot.value !== "" && JSON.stringify(values.value) !== snapshot.value);
  useUnsavedChanges(isDirty);
  const canEdit = derived(() => canUpdateSettings.value && !saving.value && !resettingKey.value);
  function valueFor(setting: SettingDefinition): unknown {
    return values.value[setting.key];
  }
  function setValue(key: string, value: unknown) {
    values.value = { ...values.value, [key]: value };
    delete fieldErrors.value[key];
    error.value = null;
    flash.value = null;
  }
  function discard() {
    if (!groupData.value || saving.value || resettingKey.value) return;
    applyGroup(groupData.value);
    fieldErrors.value = {};
    error.value = null;
    flash.value = null;
  }
  function applyGroup(group: SettingsGroup) {
    groupData.value = group;
    const next: Record<string, unknown> = {};
    const nextMedia: Record<string, SettingMediaSummary | null> = {};
    for (const setting of group.settings) {
      next[setting.key] = setting.value ?? null;
      if (setting.type === "media_uuid") {
        nextMedia[setting.key] = setting.media ?? null;
      }
    }
    values.value = next;
    mediaMeta.value = nextMedia;
    snapshot.value = JSON.stringify(next);
  }
  async function load() {
    if (!canViewSettings.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }

    loading.value = true;
    error.value = null;
    forbidden.value = false;

    try {
      const group = await getSettingsGroup(props.group);
      applyGroup(group);

      const termSetting = group.settings.find((s) => s.type === "term_uuid");
      const taxonomy = termSetting?.ui?.taxonomy;
      if (taxonomy) {
        try {
          const result = await listTerms(taxonomy, { per_page: 100, sort: "name" });
          termOptions.value = result.items;
        } catch {
          termOptions.value = [];
        }
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load settings.";
      }
    } finally {
      loading.value = false;
    }
  }
  function handleAdminPathMeta(meta: {
    admin_path_changed?: boolean;
    admin_path?: string;
    admin_redirect_url?: string;
  }): boolean {
    if (meta?.admin_path_changed !== true) {
      return false;
    }

    const redirectUrl = typeof meta.admin_redirect_url === "string" ? meta.admin_redirect_url : null;
    const newPath = typeof meta.admin_path === "string" ? meta.admin_path : null;
    if (newPath) {
      setAdminPath(newPath);
    }

    if (redirectUrl) {
      window.location.assign(redirectUrl);
      return true;
    }

    return false;
  }
  async function save() {
    if (!canEdit.value || !groupData.value) {
      return;
    }

    if (props.confirmOnSave && !window.confirm(props.confirmOnSave)) {
      return;
    }

    saving.value = true;
    error.value = null;
    flash.value = null;
    fieldErrors.value = {};

    try {
      const result = await updateSettingsGroup(props.group, values.value);
      if (result.meta?.admin_path_changed) snapshot.value = JSON.stringify(values.value);
      if (handleAdminPathMeta(result.meta)) {
        return;
      }
      applyGroup(result.group);
      flash.value = "Settings saved.";
      toast.success(flash.value);
    } catch (err) {
      if (err instanceof ApiClientError) {
        fieldErrors.value = apiFieldErrorsToMap(err);
        error.value = err.message;
      } else {
        error.value = "Unable to save settings.";
      }
      notifyApiError(err, {
        fallback: "Unable to save settings.",
        dedupeKey: `settings-group-save:${props.group}`,
      });
    } finally {
      saving.value = false;
    }
  }
  async function resetOne(key: string) {
    if (!canManageSettings.value || saving.value || resettingKey.value) {
      return;
    }
    if (!window.confirm(props.confirmOnReset ?? "Reset this setting to its default value?")) {
      return;
    }

    resettingKey.value = key;
    fieldErrors.value = {};
    error.value = null;
    flash.value = null;

    try {
      const result = await resetSetting(key);
      if (result.meta?.admin_path_changed) snapshot.value = JSON.stringify(values.value);
      if (handleAdminPathMeta(result.meta)) {
        return;
      }
      await load();
      flash.value = "Setting reset to default.";
      toast.success(flash.value);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to reset setting.";
      notifyApiError(err, { fallback: "Unable to reset setting.", dedupeKey: `setting-reset:${key}` });
    } finally {
      resettingKey.value = null;
    }
  }
  observe(
    () => props.group,
    () => {
      void load();
    },
  );
  mount(() => {
    void load();
  });
  const bindings = {
    props,
    canViewSettings,
    canUpdateSettings,
    canManageSettings,
    loading,
    saving,
    resettingKey,
    forbidden,
    error,
    flash,
    fieldErrors,
    groupData,
    values,
    mediaMeta,
    termOptions,
    snapshot,
    isDirty,
    canEdit,
  };
  return ($slots) => {
    const {
      props,
      canViewSettings,
      canUpdateSettings,
      canManageSettings,
      loading,
      saving,
      resettingKey,
      forbidden,
      error,
      flash,
      fieldErrors,
      groupData,
      values,
      mediaMeta,
      termOptions,
      snapshot,
      isDirty,
      canEdit,
    } = viewValues(bindings);
    const { group, intro, confirmOnSave, confirmOnReset } = props;
    return (
      <>
        {$slots.editor ? (
          $slots.editor?.({
            name: "editor",
            groupData: groupData,
            values: values,
            setValue: setValue,
            loading: loading,
            forbidden: forbidden,
            saving: saving,
            resetting: !!resettingKey,
            canEdit: canEdit,
            canManage: canManageSettings,
            dirty: isDirty,
            error: error,
            fieldErrors: fieldErrors,
            load: load,
            save: save,
            discard: discard,
            reset: resetOne,
          })
        ) : (
          <div className="space-y-6">
            {intro ? <p className="text-sm text-muted-foreground">{intro}</p> : null}
            {forbidden ? (
              <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                {" You do not have permission to view website settings. "}
              </div>
            ) : loading ? (
              <SettingsSkeleton layout="form" />
            ) : groupData ? (
              <>
                {error ? <p className="text-sm text-destructive">{error}</p> : null}
                {flash ? <p className="text-sm text-emerald-700 dark:text-emerald-400">{flash}</p> : null}
                <form
                  className="space-y-6"
                  onSubmit={($event: any) => {
                    $event.preventDefault();
                    (save as Function)($event);
                  }}
                >
                  {each(groupData.settings, (setting, __index) => (
                    <div key={setting.key} className="space-y-2">
                      {setting.type === "media_uuid" ? (
                        <>
                          <SettingMediaField
                            label={setting.label}
                            description={setting.description}
                            modelValue={(valueFor(setting) as string | null) ?? null}
                            media={mediaMeta[setting.key] ?? null}
                            disabled={!canEdit || setting.read_only}
                            onUpdateModelValue={($event: any) => {
                              setValue(setting.key, $event);
                            }}
                            onUpdateMedia={($event: any) => {
                              mediaMeta[setting.key] = $event;
                            }}
                          />
                        </>
                      ) : setting.type === "boolean" ? (
                        <>
                          <div className="flex items-start gap-3">
                            <Checkbox
                              checked={Boolean(valueFor(setting))}
                              disabled={!canEdit || setting.read_only}
                              onUpdateChecked={(value: boolean) => setValue(setting.key, value === true)}
                            />
                            <div>
                              <Label>{setting.label}</Label>
                              {setting.description ? (
                                <p className="text-sm text-muted-foreground">{setting.description}</p>
                              ) : null}
                            </div>
                          </div>
                        </>
                      ) : setting.type === "text" ? (
                        <>
                          <Label htmlFor={setting.key}>{setting.label}</Label>
                          {setting.description ? (
                            <p className="text-sm text-muted-foreground">{setting.description}</p>
                          ) : null}
                          <Textarea
                            id={setting.key}
                            modelValue={String(valueFor(setting) ?? "")}
                            rows={setting.ui.rows ?? 3}
                            disabled={!canEdit || setting.read_only}
                            onUpdateModelValue={($event: any) => {
                              setValue(setting.key, $event);
                            }}
                          />
                        </>
                      ) : setting.type === "enum" || setting.ui.component === "select" ? (
                        <>
                          <Label htmlFor={setting.key}>{setting.label}</Label>
                          {setting.description ? (
                            <p className="text-sm text-muted-foreground">{setting.description}</p>
                          ) : null}
                          <SettingsSelect
                            id={setting.key}
                            label={setting.label}
                            modelValue={String(valueFor(setting) ?? "")}
                            options={setting.ui.options ?? []}
                            disabled={!canEdit || setting.read_only}
                            onUpdateModelValue={($event: any) => {
                              setValue(setting.key, $event);
                            }}
                          />
                        </>
                      ) : setting.type === "term_uuid" ? (
                        <>
                          <Label htmlFor={setting.key}>{setting.label}</Label>
                          {setting.description ? (
                            <p className="text-sm text-muted-foreground">{setting.description}</p>
                          ) : null}
                          <SettingsSelect
                            id={setting.key}
                            label={setting.label}
                            modelValue={String(valueFor(setting) ?? "")}
                            options={[
                              { label: "None", value: "" },
                              ...termOptions.map((term) => ({ label: term.name, value: term.id })),
                            ]}
                            disabled={!canEdit || setting.read_only}
                            onUpdateModelValue={($event: any) => {
                              setValue(setting.key, $event || null);
                            }}
                          />
                        </>
                      ) : setting.ui.component === "admin_path" ? (
                        <>
                          <Label htmlFor={setting.key}>{setting.label}</Label>
                          {setting.description ? (
                            <p className="text-sm text-muted-foreground">{setting.description}</p>
                          ) : null}
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-muted-foreground">{setting.ui.prefix ?? "/"}</span>
                            <Input
                              id={setting.key}
                              className="max-w-xs"
                              type="text"
                              modelValue={valueFor(setting) == null ? "" : String(valueFor(setting))}
                              placeholder={setting.ui.placeholder}
                              disabled={!canEdit || setting.read_only}
                              autoComplete="off"
                              spellCheck="false"
                              onUpdateModelValue={($event: any) => {
                                setValue(setting.key, $event);
                              }}
                            />
                            <span className="text-sm text-muted-foreground">
                              {setting.ui.suffix ?? "/dashboard"}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {" Preview: "}
                            <code className="rounded bg-muted px-1 py-0.5">
                              /{String(valueFor(setting) || setting.default || "console")}
                              /dashboard
                            </code>
                          </p>
                        </>
                      ) : (
                        <>
                          <Label htmlFor={setting.key}>{setting.label}</Label>
                          {setting.description ? (
                            <p className="text-sm text-muted-foreground">{setting.description}</p>
                          ) : null}
                          <Input
                            id={setting.key}
                            type={
                              setting.type === "integer"
                                ? "number"
                                : setting.type === "email"
                                  ? "email"
                                  : setting.type === "url"
                                    ? "url"
                                    : "text"
                            }
                            modelValue={valueFor(setting) == null ? "" : String(valueFor(setting))}
                            placeholder={setting.ui.placeholder}
                            min={setting.ui.min}
                            max={setting.ui.max}
                            disabled={!canEdit || setting.read_only}
                            onUpdateModelValue={($event: any) => {
                              setValue(setting.key, setting.type === "integer" ? Number($event) : $event);
                            }}
                          />
                        </>
                      )}
                      <InputError message={fieldErrors[setting.key]} />
                      {canManageSettings && setting.is_set && !setting.read_only ? (
                        <div className="pt-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={resettingKey === setting.key}
                            onClick={($event: any) => {
                              resetOne(setting.key);
                            }}
                          >
                            {" Reset to default "}
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                  <div className="flex items-center gap-3">
                    <Button type="submit" disabled={!canEdit || saving || !isDirty}>
                      {saving ? "Saving…" : "Save changes"}
                    </Button>
                    {isDirty ? <span className="text-xs text-muted-foreground">Unsaved changes</span> : null}
                  </div>
                </form>
              </>
            ) : null}
          </div>
        )}
      </>
    );
  };
});
export default SettingsGroupForm;
