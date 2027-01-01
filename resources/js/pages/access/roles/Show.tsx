import { screen, viewValues } from "@/model";
import PermissionSelector from "@/components/access/PermissionSelector";
import RoleForm from "@/components/access/RoleForm";
import { Button } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import { deleteRole, getRole, listPermissionGroups, syncRolePermissions, updateRole } from "@/lib/identity-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BreadcrumbItem, SharedData } from "@/types";
import type { PermissionGroupItem, RoleItem } from "@/types/identity";
import { Head, Link, router } from "@inertiajs/react";
import { pageData } from "@/model";

import { derived, mount, field } from "@/model";

const Show = screen(function ShowController(ctx) {
  const props = ctx.inputs<{
    roleId: string;
  }>();
  const page = pageData<SharedData>();
  const {
    canViewRoles,
    canUpdateRoles,
    canDeleteRoles,
    canManageRolePermissions,
    permissions: actorPermissions,
  } = useCmsPermissions();
  const role = field<RoleItem | null>(null);
  const groups = field<PermissionGroupItem[]>([]);
  const selectedPermissions = field<string[]>([]);
  const loading = field(true);
  const savingMeta = field(false);
  const savingPermissions = field(false);
  const editingMeta = field(false);
  const error = field<string | null>(null);
  const flash = field<string | null>(null);
  const forbidden = field(false);
  const notFound = field(false);
  const fieldErrors = field<Record<string, string>>({});
  const breadcrumbs = derived<BreadcrumbItem[]>(() => [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Roles", href: adminUrl("/access/roles") },
    { title: role.value?.name || "Role", href: adminUrl(`/access/roles/${props.roleId}`) },
  ]);
  const permissionsDirty = derived(() => {
    const current = [...(role.value?.permissions ?? [])].sort().join(",");
    const next = [...selectedPermissions.value].sort().join(",");
    return current !== next;
  });
  async function load() {
    if (!canViewRoles.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }

    loading.value = true;
    error.value = null;
    forbidden.value = false;
    notFound.value = false;

    try {
      const [roleData, groupData] = await Promise.all([getRole(props.roleId), listPermissionGroups()]);
      role.value = roleData;
      groups.value = groupData;
      selectedPermissions.value = [...(roleData.permissions ?? [])];
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else if (err instanceof ApiClientError && err.status === 404) {
        notFound.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load role.";
      }
    } finally {
      loading.value = false;
    }
  }
  async function saveMeta(payload: { key: string; name: string; description: string | null }) {
    if (!role.value || !canUpdateRoles.value) {
      return;
    }

    savingMeta.value = true;
    error.value = null;
    fieldErrors.value = {};
    flash.value = null;

    try {
      role.value = await updateRole(role.value.id, {
        name: payload.name,
        description: payload.description,
      });
      editingMeta.value = false;
      flash.value = "Role details updated.";
      toast.success(flash.value);
    } catch (err) {
      if (err instanceof ApiClientError) {
        fieldErrors.value = apiFieldErrorsToMap(err);
        error.value = err.message;
      } else {
        error.value = "Unable to update role.";
      }
      notifyApiError(err, { fallback: "Unable to update role.", dedupeKey: "role-update" });
    } finally {
      savingMeta.value = false;
    }
  }
  async function savePermissions() {
    if (!role.value || !canManageRolePermissions.value) {
      return;
    }
    if (!window.confirm("Replace this role’s permissions with the selected set?")) {
      return;
    }

    savingPermissions.value = true;
    error.value = null;
    flash.value = null;

    try {
      role.value = await syncRolePermissions(role.value.id, selectedPermissions.value);
      selectedPermissions.value = [...(role.value.permissions ?? [])];
      flash.value = "Role permissions updated.";
      toast.success(flash.value);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to update permissions.";
      notifyApiError(err, { fallback: "Unable to update permissions.", dedupeKey: "role-permissions" });
    } finally {
      savingPermissions.value = false;
    }
  }
  async function onDelete() {
    if (!role.value || !canDeleteRoles.value || role.value.is_system) {
      return;
    }
    if (!window.confirm(`Delete role “${role.value.name}”?`)) {
      return;
    }

    try {
      await deleteRole(role.value.id);
      toast.success("Role deleted.");
      router.visit(adminUrl("/access/roles"));
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to delete role.";
      notifyApiError(err, { fallback: "Unable to delete role.", dedupeKey: "role-delete" });
    }
  }
  mount(load);
  const bindings = {
    props,
    page,
    canViewRoles,
    canUpdateRoles,
    canDeleteRoles,
    canManageRolePermissions,
    actorPermissions,
    role,
    groups,
    selectedPermissions,
    loading,
    savingMeta,
    savingPermissions,
    editingMeta,
    error,
    flash,
    forbidden,
    notFound,
    fieldErrors,
    breadcrumbs,
    permissionsDirty,
  };
  return ($slots) => {
    const {
      props,
      page,
      canViewRoles,
      canUpdateRoles,
      canDeleteRoles,
      canManageRolePermissions,
      actorPermissions,
      role,
      groups,
      selectedPermissions,
      loading,
      savingMeta,
      savingPermissions,
      editingMeta,
      error,
      flash,
      forbidden,
      notFound,
      fieldErrors,
      breadcrumbs,
      permissionsDirty,
    } = viewValues(bindings);
    const { roleId } = props;
    return (
      <>
        <Head title={role?.name ? `Role: ${role.name}` : "Role"} />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-xl font-semibold tracking-tight">{role?.name || "Role"}</h1>
                <p className="text-sm text-muted-foreground">
                  {role ? (
                    <span>
                      <code className="text-xs">{role.key}</code>
                      {" · "}
                      {role.is_system ? <span>System-managed</span> : <span>Custom role</span>}
                    </span>
                  ) : null}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline">
                  <Link href={adminUrl("/access/roles")}>Back</Link>
                </Button>
                {canUpdateRoles && role ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={($event: any) => {
                      bindings.editingMeta.value = !editingMeta;
                    }}
                  >
                    {editingMeta ? "Close editor" : "Edit details"}
                  </Button>
                ) : null}
                {canDeleteRoles && role && !role.is_system ? (
                  <Button type="button" variant="ghost" onClick={onDelete}>
                    {" Delete "}
                  </Button>
                ) : null}
              </div>
            </div>
            {forbidden ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100">
                {" You do not have permission to view this role. "}
              </div>
            ) : notFound ? (
              <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
                Role not found.
              </div>
            ) : loading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-64 w-full" />
              </div>
            ) : role ? (
              <>
                {error ? <p className="text-sm text-destructive">{error}</p> : null}
                {flash ? <p className="text-sm text-emerald-600 dark:text-emerald-400">{flash}</p> : null}
                {role.is_system ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100">
                    {
                      " This is a system-managed role. It cannot be deleted, and its key cannot be renamed. The Administrator role always receives every registered permission after sync. "
                    }
                  </div>
                ) : null}
                {editingMeta ? (
                  <section className="rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border">
                    <h2 className="mb-4 text-sm font-medium">Role details</h2>
                    <RoleForm
                      mode="edit"
                      initial={{ key: role.key, name: role.name, description: role.description }}
                      systemLocked={role.is_system}
                      saving={savingMeta}
                      errors={fieldErrors}
                      onSubmit={saveMeta}
                      onCancel={($event: any) => {
                        bindings.editingMeta.value = false;
                      }}
                    />
                  </section>
                ) : (
                  <section className="rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border">
                    <h2 className="text-sm font-medium">Role details</h2>
                    <dl className="mt-3 grid gap-3 text-sm md:grid-cols-2">
                      <div>
                        <dt className="text-muted-foreground">Name</dt>
                        <dd>{role.name}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Key</dt>
                        <dd>
                          <code>{role.key}</code>
                        </dd>
                      </div>
                      <div className="md:col-span-2">
                        <dt className="text-muted-foreground">Description</dt>
                        <dd>{role.description || "—"}</dd>
                      </div>
                    </dl>
                  </section>
                )}
                <section className="space-y-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-sm font-medium">Permissions</h2>
                      <p className="text-sm text-muted-foreground">
                        {
                          " Assigned permissions are loaded from the registry. Changes are saved only when you confirm. "
                        }
                      </p>
                    </div>
                    {canManageRolePermissions ? (
                      <Button
                        type="button"
                        disabled={savingPermissions || !permissionsDirty}
                        onClick={savePermissions}
                      >
                        {savingPermissions ? "Saving…" : "Save permissions"}
                      </Button>
                    ) : null}
                  </div>
                  {!canManageRolePermissions ? (
                    <p className="text-sm text-muted-foreground">
                      {" You need "}
                      <code className="text-xs">identity.manage_role_permissions</code>
                      {" to change role permissions. "}
                    </p>
                  ) : null}
                  <PermissionSelector
                    modelValue={selectedPermissions}
                    onUpdateModelValue={($value: any) => {
                      bindings.selectedPermissions.value = $value;
                    }}
                    groups={groups}
                    disabled={!canManageRolePermissions || savingPermissions}
                    grantableKeys={canManageRolePermissions ? actorPermissions : null}
                  />
                </section>
                <p className="text-xs text-muted-foreground">
                  {" Signed in as "}
                  {page.props.auth.user?.email}
                  {". The backend rejects grants for permissions you do not hold. "}
                </p>
              </>
            ) : null}
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Show;
