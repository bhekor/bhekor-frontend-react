import { screen, viewValues, each } from "@/model";
import InputError from "@/components/InputError";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import { ConfirmDialog } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Select, type SelectOption } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { Textarea } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import {
  createFieldDefinition,
  deleteFieldDefinition,
  getContentType,
  listFieldDefinitions,
  updateFieldDefinition,
} from "@/lib/content-api";
import type { BreadcrumbItem } from "@/types";
import type { FieldDataType, FieldDefinition } from "@/types/content";
import { Head, Link } from "@inertiajs/react";

import { derived, mount, field } from "@/model";

const Fields = screen(function FieldsController(ctx) {
  const props = ctx.inputs<{
    typeKey: string;
  }>();
  const { canManageContentFields, canViewContent } = useCmsPermissions();
  const breadcrumbs = derived<BreadcrumbItem[]>(() => [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Content types", href: adminUrl("/content-types") },
    { title: typeName.value || props.typeKey, href: adminUrl(`/content-types/${props.typeKey}`) },
    { title: "Custom fields", href: adminUrl(`/content-types/${props.typeKey}/fields`) },
  ]);
  const typeName = field("");
  const fields = field<FieldDefinition[]>([]);
  const loading = field(true);
  const saving = field(false);
  const error = field<string | null>(null);
  const fieldErrors = field<Record<string, string>>({});
  const forbidden = field(false);
  const confirmOpen = field(false);
  const pendingDelete = field<FieldDefinition | null>(null);
  const deleting = field(false);
  const form = field({
    key: "",
    label: "",
    group: "",
    help_text: "",
    data_type: "text" as FieldDataType,
    required: false,
    choices: "",
  });
  const types: { value: FieldDataType; label: string }[] = [
    { value: "text", label: "Text" },
    { value: "long_text", label: "Textarea" },
    { value: "integer", label: "Integer" },
    { value: "decimal", label: "Number" },
    { value: "email", label: "Email" },
    { value: "url", label: "URL" },
    { value: "boolean", label: "Boolean" },
    { value: "date", label: "Date" },
    { value: "select", label: "Select" },
    { value: "media", label: "Media" },
    { value: "json", label: "JSON" },
  ];
  const typeSelectOptions = derived<SelectOption[]>(() =>
    types.map((type) => ({ value: type.value, label: type.label })),
  );
  async function load() {
    if (!canViewContent.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      const type = await getContentType(props.typeKey);
      typeName.value = type.name;
      fields.value = await listFieldDefinitions(props.typeKey);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load fields.";
      }
    } finally {
      loading.value = false;
    }
  }
  async function onCreate() {
    if (!canManageContentFields.value) {
      return;
    }
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    try {
      const settings =
        form.value.data_type === "select"
          ? {
              choices: form.value.choices
                .split("\n")
                .map((line) => line.trim())
                .filter(Boolean),
            }
          : {};
      await createFieldDefinition(props.typeKey, {
        key: form.value.key,
        label: form.value.label,
        group: form.value.group || null,
        help_text: form.value.help_text || null,
        data_type: form.value.data_type,
        required: form.value.required,
        settings,
      });
      form.value = {
        key: "",
        label: "",
        group: "",
        help_text: "",
        data_type: "text",
        required: false,
        choices: "",
      };
      await load();
    } catch (err) {
      fieldErrors.value = apiFieldErrorsToMap(err);
      error.value = err instanceof ApiClientError ? err.message : "Unable to create field.";
    } finally {
      saving.value = false;
    }
  }
  async function onToggleRequired(field: FieldDefinition) {
    if (!canManageContentFields.value) {
      return;
    }
    await updateFieldDefinition(props.typeKey, field.id, { required: !field.required });
    await load();
  }
  function onDelete(field: FieldDefinition) {
    if (!canManageContentFields.value) {
      return;
    }
    pendingDelete.value = field;
    confirmOpen.value = true;
  }
  async function runDelete() {
    if (!pendingDelete.value || !canManageContentFields.value) {
      confirmOpen.value = false;
      return;
    }
    deleting.value = true;
    error.value = null;
    try {
      await deleteFieldDefinition(props.typeKey, pendingDelete.value.id);
      confirmOpen.value = false;
      pendingDelete.value = null;
      await load();
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to delete field.";
      confirmOpen.value = false;
    } finally {
      deleting.value = false;
    }
  }
  mount(load);
  const bindings = {
    props,
    canManageContentFields,
    canViewContent,
    breadcrumbs,
    typeName,
    fields,
    loading,
    saving,
    error,
    fieldErrors,
    forbidden,
    confirmOpen,
    pendingDelete,
    deleting,
    form,
    types,
    typeSelectOptions,
  };
  return ($slots) => {
    const {
      props,
      canManageContentFields,
      canViewContent,
      breadcrumbs,
      typeName,
      fields,
      loading,
      saving,
      error,
      fieldErrors,
      forbidden,
      confirmOpen,
      pendingDelete,
      deleting,
      form,
      types,
      typeSelectOptions,
    } = viewValues(bindings);
    const { typeKey } = props;
    return (
      <>
        <Head title={`Fields: ${typeName || typeKey}`} />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 md:p-6">
            <div>
              <p className="text-sm text-muted-foreground">
                <Link href={adminUrl(`/content?type=${typeKey}`)} className="hover:underline">
                  ← Content
                </Link>
              </p>
              <h1 className="mt-2 text-[22px] font-semibold tracking-tight">Custom fields</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {" Manage field definitions for "}
                <strong>{typeName || typeKey}</strong>
                {". Keys are stable and cannot be renamed. "}
              </p>
            </div>
            {forbidden ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100">
                {" You do not have permission to manage custom fields. "}
              </div>
            ) : loading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            ) : (
              <>
                {error ? <p className="text-sm text-destructive">{error}</p> : null}
                <section className="space-y-3 rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border">
                  <h2 className="text-sm font-semibold">Existing fields</h2>
                  {fields.length ? (
                    <ul className="divide-y">
                      {each(fields, (field, __index) => (
                        <li
                          key={field.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                        >
                          <div>
                            <p className="font-medium">
                              {field.label} <code className="text-xs text-muted-foreground">{field.key}</code>
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {field.data_type}{" "}
                              {field.group ? (
                                <span>
                                  {" · "}
                                  {field.group}
                                </span>
                              ) : null}
                              {field.required ? <span>{" · required"}</span> : null}
                            </p>
                          </div>
                          {canManageContentFields ? (
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={($event: any) => {
                                  onToggleRequired(field);
                                }}
                              >
                                {field.required ? "Make optional" : "Make required"}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                onClick={($event: any) => {
                                  onDelete(field);
                                }}
                              >
                                Delete
                              </Button>
                            </div>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">No custom fields yet.</p>
                  )}
                </section>
                {canManageContentFields ? (
                  <section className="space-y-4 rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border">
                    <h2 className="text-sm font-semibold">Add field</h2>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="grid gap-2">
                        <Label htmlFor="field-key">Key</Label>
                        <Input
                          id="field-key"
                          modelValue={form.key}
                          onUpdateModelValue={($value: any) => {
                            form.key = $value;
                          }}
                          placeholder="summary"
                        />
                        <InputError message={fieldErrors.key} />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="field-label">Label</Label>
                        <Input
                          id="field-label"
                          modelValue={form.label}
                          onUpdateModelValue={($value: any) => {
                            form.label = $value;
                          }}
                          placeholder="Summary"
                        />
                        <InputError message={fieldErrors.label} />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="field-type">Type</Label>
                        <Select
                          id="field-type"
                          modelValue={form.data_type}
                          onUpdateModelValue={($value: any) => {
                            form.data_type = $value;
                          }}
                          options={typeSelectOptions}
                          aria-label="Field type"
                          className="w-full"
                          onChange={(value: any) => (form.data_type = value as FieldDataType)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="field-group">Group</Label>
                        <Input
                          id="field-group"
                          modelValue={form.group}
                          onUpdateModelValue={($value: any) => {
                            form.group = $value;
                          }}
                          placeholder="SEO"
                        />
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="field-help">Help text</Label>
                      <Textarea
                        id="field-help"
                        modelValue={form.help_text}
                        onUpdateModelValue={($value: any) => {
                          form.help_text = $value;
                        }}
                        rows={2}
                      />
                    </div>
                    {form.data_type === "select" ? (
                      <div className="grid gap-2">
                        <Label htmlFor="field-choices">Choices (one per line)</Label>
                        <Textarea
                          id="field-choices"
                          modelValue={form.choices}
                          onUpdateModelValue={($value: any) => {
                            form.choices = $value;
                          }}
                          rows={4}
                        />
                      </div>
                    ) : null}
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="field-required"
                        checked={form.required}
                        onUpdateChecked={($event: any) => {
                          form.required = Boolean($event);
                        }}
                      />
                      <Label htmlFor="field-required" className="font-normal">
                        Required
                      </Label>
                    </div>
                    <Button type="button" disabled={saving} onClick={onCreate}>
                      {saving ? "Saving…" : "Create field"}
                    </Button>
                  </section>
                ) : null}
              </>
            )}
          </div>
          <ConfirmDialog
            open={confirmOpen}
            onUpdateOpen={($value: any) => {
              bindings.confirmOpen.value = $value;
            }}
            title="Delete field?"
            description={`Delete field “${pendingDelete?.label ?? ""}” and its stored values?`}
            confirmLabel="Delete"
            variant="destructive"
            loading={deleting}
            onConfirm={runDelete}
            onCancel={($event: any) => {
              bindings.pendingDelete.value = null;
            }}
          />
        </AppLayout>
      </>
    );
  };
});
export default Fields;
