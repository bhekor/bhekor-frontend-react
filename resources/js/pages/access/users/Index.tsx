import { screen, viewValues, each } from "@/model";
import AccessSummary from "@/components/access/AccessSummary";
import DirectPermissionAssignment from "@/components/access/DirectPermissionAssignment";
import UserRoleAssignment from "@/components/access/UserRoleAssignment";
import { Button } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import {
  getUserAccess,
  listPermissionGroups,
  listRoles,
  syncUserDirectPermissions,
  syncUserRoles,
} from "@/lib/identity-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BreadcrumbItem, SharedData } from "@/types";
import type { PermissionGroupItem, RoleItem, UserAccess } from "@/types/identity";
import { Head, Link } from "@inertiajs/react";
import { pageData } from "@/model";

import { mount, field, observe } from "@/model";

const Index = screen(function IndexController(ctx) {
  const props = ctx.inputs<{
    initialUserId?: string | null;
  }>();
  const page = pageData<SharedData>();
  const {
    canViewUsers,
    canManageUserRoles,
    canManageUserPermissions,
    canViewRoles,
    permissions: actorPermissions,
  } = useCmsPermissions();
  const breadcrumbs: BreadcrumbItem[] = [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Users", href: adminUrl("/users") },
    { title: "User Access", href: adminUrl("/access/users") },
  ];
  const lookupId = field(props.initialUserId || "");
  const access = field<UserAccess | null>(null);
  const roles = field<RoleItem[]>([]);
  const groups = field<PermissionGroupItem[]>([]);
  const loadingLookup = field(false);
  const loadingCatalog = field(false);
  const savingRoles = field(false);
  const savingPermissions = field(false);
  const error = field<string | null>(null);
  const flash = field<string | null>(null);
  const forbidden = field(false);
  async function loadCatalog() {
    if (!canViewRoles.value && !canManageUserRoles.value && !canManageUserPermissions.value) {
      return;
    }

    loadingCatalog.value = true;
    try {
      const tasks: Promise<unknown>[] = [];
      if (canManageUserRoles.value || canViewRoles.value) {
        tasks.push(
          listRoles({ per_page: 100, sort: "name" }).then((result) => {
            roles.value = result.items;
          }),
        );
      }
      if (canManageUserPermissions.value || canViewRoles.value) {
        tasks.push(
          listPermissionGroups().then((result) => {
            groups.value = result;
          }),
        );
      }
      await Promise.all(tasks);
    } catch (err) {
      // Catalog failures should not block viewing access summaries.
      if (!(err instanceof ApiClientError && err.status === 403)) {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load role/permission catalogues.";
      }
    } finally {
      loadingCatalog.value = false;
    }
  }
  async function loadAccess(userId: string) {
    if (!canViewUsers.value) {
      forbidden.value = true;
      return;
    }

    loadingLookup.value = true;
    error.value = null;
    flash.value = null;
    forbidden.value = false;

    try {
      access.value = await getUserAccess(userId);
      lookupId.value = access.value.id;
      if (typeof window !== "undefined" && window.history.replaceState) {
        window.history.replaceState({}, "", adminUrl(`/access/users/${access.value.id}`));
      }
    } catch (err) {
      access.value = null;
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else if (err instanceof ApiClientError && err.status === 404) {
        error.value = "User not found for that public ID.";
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load user access.";
      }
    } finally {
      loadingLookup.value = false;
    }
  }
  function onLookup() {
    const id = lookupId.value.trim();
    if (!id) {
      error.value = "Enter a user public UUID.";
      return;
    }
    void loadAccess(id);
  }
  function loadSelf() {
    const id = page.props.auth.user?.public_id;
    if (!id) {
      error.value = "Your account public ID is not available in the shared session props.";
      return;
    }
    lookupId.value = id;
    void loadAccess(id);
  }
  async function saveRoles(roleKeys: string[]) {
    if (!access.value || !canManageUserRoles.value) {
      return;
    }
    if (!window.confirm("Replace this user’s roles with the selected set?")) {
      return;
    }

    savingRoles.value = true;
    error.value = null;
    flash.value = null;

    try {
      access.value = await syncUserRoles(access.value.id, roleKeys);
      flash.value = "User roles updated.";
      toast.success(flash.value);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to update user roles.";
      notifyApiError(err, { fallback: "Unable to update user roles.", dedupeKey: "access-user-roles" });
    } finally {
      savingRoles.value = false;
    }
  }
  async function saveDirectPermissions(permissions: string[]) {
    if (!access.value || !canManageUserPermissions.value) {
      return;
    }
    if (!window.confirm("Replace this user’s direct permission grants with the selected set?")) {
      return;
    }

    savingPermissions.value = true;
    error.value = null;
    flash.value = null;

    try {
      access.value = await syncUserDirectPermissions(access.value.id, permissions);
      flash.value = "Direct permissions updated.";
      toast.success(flash.value);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to update direct permissions.";
      notifyApiError(err, {
        fallback: "Unable to update direct permissions.",
        dedupeKey: "access-user-permissions",
      });
    } finally {
      savingPermissions.value = false;
    }
  }
  observe(
    () => props.initialUserId,
    (value) => {
      if (value) {
        lookupId.value = value;
        void loadAccess(value);
      }
    },
  );
  mount(async () => {
    if (!canViewUsers.value) {
      forbidden.value = true;
      return;
    }
    await loadCatalog();
    if (props.initialUserId) {
      await loadAccess(props.initialUserId);
    }
  });
  const bindings = {
    props,
    page,
    canViewUsers,
    canManageUserRoles,
    canManageUserPermissions,
    canViewRoles,
    actorPermissions,
    breadcrumbs,
    lookupId,
    access,
    roles,
    groups,
    loadingLookup,
    loadingCatalog,
    savingRoles,
    savingPermissions,
    error,
    flash,
    forbidden,
  };
  return ($slots) => {
    const {
      props,
      page,
      canViewUsers,
      canManageUserRoles,
      canManageUserPermissions,
      canViewRoles,
      actorPermissions,
      breadcrumbs,
      lookupId,
      access,
      roles,
      groups,
      loadingLookup,
      loadingCatalog,
      savingRoles,
      savingPermissions,
      error,
      flash,
      forbidden,
    } = viewValues(bindings);
    const { initialUserId } = props;
    return (
      <>
        <Head title="User Access" />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">User Access</h1>
              <p className="text-sm text-muted-foreground">
                {" Manage roles and direct permissions for a user. Prefer opening access from the "}
                <Link href={adminUrl("/users")} className="underline">
                  user directory
                </Link>
                {", or look up a public UUID below. "}
              </p>
            </div>
            {forbidden ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100">
                {" You do not have permission to view user access. "}
              </div>
            ) : (
              <>
                <section className="space-y-3 rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border">
                  <Label htmlFor="user-id">User public UUID</Label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      id="user-id"
                      modelValue={lookupId}
                      onUpdateModelValue={($value: any) => {
                        bindings.lookupId.value = $value;
                      }}
                      className="flex-1 font-mono text-sm"
                      placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    />
                    <Button type="button" disabled={loadingLookup} onClick={onLookup}>
                      {loadingLookup ? "Loading…" : "Load access"}
                    </Button>
                    <Button type="button" variant="outline" disabled={loadingLookup} onClick={loadSelf}>
                      Load my access
                    </Button>
                  </div>
                </section>
                {error ? <p className="text-sm text-destructive">{error}</p> : null}
                {flash ? <p className="text-sm text-emerald-600 dark:text-emerald-400">{flash}</p> : null}
                {loadingLookup ? (
                  <div className="space-y-3">
                    <Skeleton className="h-32 w-full" />
                  </div>
                ) : access ? (
                  <>
                    <AccessSummary access={access} />
                    <p className="text-sm">
                      <Link href={adminUrl(`/users/${access.id}`)} className="underline">
                        Open user profile
                      </Link>
                      {" · "}
                      <Link href={adminUrl(`/users/${access.id}/edit`)} className="underline">
                        Edit profile
                      </Link>
                    </p>
                    {loadingCatalog ? (
                      <div className="text-sm text-muted-foreground">Loading catalogues…</div>
                    ) : null}
                    {canManageUserRoles || (access.roles && access.roles.length) ? (
                      <UserRoleAssignment
                        roles={roles}
                        assigned={access.roles ?? []}
                        disabled={!canManageUserRoles}
                        saving={savingRoles}
                        onSave={saveRoles}
                      />
                    ) : !canManageUserRoles ? (
                      <p className="text-sm text-muted-foreground">
                        {" You need "}
                        <code className="text-xs">identity.manage_user_roles</code>
                        {" to change roles. "}
                      </p>
                    ) : null}
                    {canManageUserPermissions ? (
                      <DirectPermissionAssignment
                        groups={groups}
                        assigned={access.direct_permissions ?? []}
                        grantableKeys={actorPermissions}
                        saving={savingPermissions}
                        onSave={saveDirectPermissions}
                      />
                    ) : (
                      <section className="space-y-2">
                        <h3 className="text-sm font-medium">Direct permission grants</h3>
                        {access.direct_permissions?.length ? (
                          <ul className="rounded-xl border border-sidebar-border/70 p-3 text-sm dark:border-sidebar-border">
                            {each(access.direct_permissions, (key, __index) => (
                              <li key={key}>
                                <code className="text-xs">{key}</code>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-muted-foreground">No direct grants.</p>
                        )}
                        <p className="text-sm text-muted-foreground">
                          {" You need "}
                          <code className="text-xs">identity.manage_user_permissions</code>
                          {" to change direct grants. "}
                        </p>
                      </section>
                    )}
                  </>
                ) : null}
              </>
            )}
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Index;
