import { screen, viewValues } from "@/model";
import { Button } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import { activateUser, deactivateUser, getUser } from "@/lib/users-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BreadcrumbItem } from "@/types";
import type { DirectoryUser } from "@/types/identity";
import { Head, Link } from "@inertiajs/react";

import { derived, mount, field } from "@/model";

const Show = screen(function ShowController(ctx) {
  const props = ctx.inputs<{ userId: string }>();
  const { canViewUsers, canUpdateUsers, canActivateUsers, canDeactivateUsers, canManageUserRoles } =
    useCmsPermissions();
  const user = field<DirectoryUser | null>(null);
  const loading = field(true);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const acting = field(false);
  const breadcrumbs = derived<BreadcrumbItem[]>(() => [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Users", href: adminUrl("/users") },
    { title: user.value?.name ?? "User", href: adminUrl(`/users/${props.userId}`) },
  ]);
  async function load() {
    if (!canViewUsers.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      user.value = await getUser(props.userId);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load user.";
      }
    } finally {
      loading.value = false;
    }
  }
  async function deactivate() {
    if (!user.value || !canDeactivateUsers.value) return;
    if (!confirm("Deactivate this account?")) return;
    acting.value = true;
    try {
      user.value = await deactivateUser(user.value.id);
      toast.success("User deactivated.");
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Deactivation failed.";
      notifyApiError(err, { fallback: "Deactivation failed.", dedupeKey: "user-deactivate" });
    } finally {
      acting.value = false;
    }
  }
  async function activate() {
    if (!user.value || !canActivateUsers.value) return;
    acting.value = true;
    try {
      user.value = await activateUser(user.value.id);
      toast.success("User activated.");
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Activation failed.";
      notifyApiError(err, { fallback: "Activation failed.", dedupeKey: "user-activate" });
    } finally {
      acting.value = false;
    }
  }
  mount(() => {
    void load();
  });
  const bindings = {
    props,
    canViewUsers,
    canUpdateUsers,
    canActivateUsers,
    canDeactivateUsers,
    canManageUserRoles,
    user,
    loading,
    forbidden,
    error,
    acting,
    breadcrumbs,
  };
  return ($slots) => {
    const {
      props,
      canViewUsers,
      canUpdateUsers,
      canActivateUsers,
      canDeactivateUsers,
      canManageUserRoles,
      user,
      loading,
      forbidden,
      error,
      acting,
      breadcrumbs,
    } = viewValues(bindings);
    const { userId } = props;
    return (
      <>
        <Head title={user?.name ?? "User"} />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="flex flex-col gap-6 p-4 md:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">
                  <Link href={adminUrl("/users")} className="hover:underline">
                    ← Users
                  </Link>
                </p>
                <h1 className="mt-2 text-[22px] font-semibold tracking-tight">{user?.name ?? "User"}</h1>
                {user ? <p className="mt-1 text-sm text-muted-foreground">{user.email}</p> : null}
              </div>
              <div className="flex flex-wrap gap-2">
                {canUpdateUsers ? (
                  <Button asChild variant="secondary">
                    <Link href={adminUrl(`/users/${userId}/edit`)}>Edit profile</Link>
                  </Button>
                ) : null}
                {canManageUserRoles || canViewUsers ? (
                  <Button asChild variant="outline">
                    <Link href={adminUrl(`/users/${userId}/access`)}>Manage access</Link>
                  </Button>
                ) : null}
                {canDeactivateUsers && user?.is_active ? (
                  <Button variant="destructive" disabled={acting} onClick={deactivate}>
                    {" Deactivate "}
                  </Button>
                ) : null}
                {canActivateUsers && user && !user.is_active ? (
                  <Button disabled={acting} onClick={activate}>
                    Activate
                  </Button>
                ) : null}
              </div>
            </div>
            {forbidden ? (
              <p className="text-sm text-destructive">You do not have permission to view this user.</p>
            ) : error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : null}
            {loading ? (
              <div>
                <Skeleton className="h-40 w-full" />
              </div>
            ) : user && !forbidden ? (
              <>
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Status</dt>
                    <dd>{user.is_active ? "Active" : "Inactive"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Email verified</dt>
                    <dd>{user.email_verified_at ? "Yes" : "No"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Roles</dt>
                    <dd>{user.roles?.map((r) => r.name).join(", ") || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Created</dt>
                    <dd>{user.created_at || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Updated</dt>
                    <dd>{user.updated_at || "—"}</dd>
                  </div>
                </dl>
              </>
            ) : null}
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Show;
