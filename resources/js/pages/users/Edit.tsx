import { screen, viewValues } from "@/model";
import { Button } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import { getUser, updateUser } from "@/lib/users-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BreadcrumbItem } from "@/types";
import type { DirectoryUser } from "@/types/identity";
import { Head, Link, router } from "@inertiajs/react";

import { derived, cleanupEffect, mount, field, observe } from "@/model";

const Edit = screen(function EditController(ctx) {
  const props = ctx.inputs<{ userId: string }>();
  const { canUpdateUsers, canViewUsers } = useCmsPermissions();
  const user = field<DirectoryUser | null>(null);
  const name = field("");
  const email = field("");
  const password = field("");
  const passwordConfirmation = field("");
  const loading = field(true);
  const saving = field(false);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const fieldErrors = field<Record<string, string>>({});
  const dirty = field(false);
  const breadcrumbs = derived<BreadcrumbItem[]>(() => [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Users", href: adminUrl("/users") },
    { title: user.value?.name ?? "User", href: adminUrl(`/users/${props.userId}`) },
    { title: "Edit", href: adminUrl(`/users/${props.userId}/edit`) },
  ]);
  async function load() {
    if (!canUpdateUsers.value && !canViewUsers.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    if (!canUpdateUsers.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    try {
      user.value = await getUser(props.userId);
      name.value = user.value.name;
      email.value = user.value.email;
      dirty.value = false;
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
  observe([name, email, password, passwordConfirmation], () => {
    if (!loading.value) {
      dirty.value = true;
    }
  });
  function onBeforeUnload(event: BeforeUnloadEvent) {
    if (dirty.value) {
      event.preventDefault();
      event.returnValue = "";
    }
  }
  mount(() => {
    window.addEventListener("beforeunload", onBeforeUnload);
    void load();
  });
  cleanupEffect(() => {
    window.removeEventListener("beforeunload", onBeforeUnload);
  });
  async function submit() {
    if (!canUpdateUsers.value) return;
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    try {
      const payload: {
        name: string;
        email: string;
        password?: string;
        password_confirmation?: string;
      } = {
        name: name.value,
        email: email.value,
      };
      if (password.value) {
        payload.password = password.value;
        payload.password_confirmation = passwordConfirmation.value;
      }
      const updated = await updateUser(props.userId, payload);
      dirty.value = false;
      toast.success("User updated.");
      router.visit(adminUrl(`/users/${updated.id}`));
    } catch (err) {
      fieldErrors.value = apiFieldErrorsToMap(err);
      error.value = err instanceof ApiClientError ? err.message : "Unable to update user.";
      notifyApiError(err, { fallback: "Unable to update user.", dedupeKey: "user-update" });
    } finally {
      saving.value = false;
    }
  }
  const bindings = {
    props,
    canUpdateUsers,
    canViewUsers,
    user,
    name,
    email,
    password,
    passwordConfirmation,
    loading,
    saving,
    forbidden,
    error,
    fieldErrors,
    dirty,
    breadcrumbs,
  };
  return ($slots) => {
    const {
      props,
      canUpdateUsers,
      canViewUsers,
      user,
      name,
      email,
      password,
      passwordConfirmation,
      loading,
      saving,
      forbidden,
      error,
      fieldErrors,
      dirty,
      breadcrumbs,
    } = viewValues(bindings);
    const { userId } = props;
    return (
      <>
        <Head title="Edit user" />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="mx-auto flex w-full max-w-xl flex-col gap-6 p-4 md:p-6">
            <div>
              <p className="text-sm text-muted-foreground">
                <Link href={adminUrl(`/users/${userId}`)} className="hover:underline">
                  ← User
                </Link>
              </p>
              <h1 className="mt-2 text-[22px] font-semibold tracking-tight">Edit user</h1>
            </div>
            {forbidden ? (
              <p className="text-sm text-destructive">You do not have permission to edit this user.</p>
            ) : loading ? (
              <div>
                <Skeleton className="h-48 w-full" />
              </div>
            ) : (
              <form
                className="space-y-4"
                onSubmit={($event: any) => {
                  $event.preventDefault();
                  (submit as Function)($event);
                }}
              >
                <div className="space-y-2">
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    modelValue={name}
                    onUpdateModelValue={($value: any) => {
                      bindings.name.value = $value;
                    }}
                    required
                  />
                  {fieldErrors.name ? <p className="text-xs text-destructive">{fieldErrors.name}</p> : null}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    modelValue={email}
                    onUpdateModelValue={($value: any) => {
                      bindings.email.value = $value;
                    }}
                    type="email"
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    Changing email clears email verification until re-verified.
                  </p>
                  {fieldErrors.email ? <p className="text-xs text-destructive">{fieldErrors.email}</p> : null}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">New password (optional)</Label>
                  <Input
                    id="password"
                    modelValue={password}
                    onUpdateModelValue={($value: any) => {
                      bindings.password.value = $value;
                    }}
                    type="password"
                    autoComplete="new-password"
                  />
                  {fieldErrors.password ? (
                    <p className="text-xs text-destructive">{fieldErrors.password}</p>
                  ) : null}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password_confirmation">Confirm new password</Label>
                  <Input
                    id="password_confirmation"
                    modelValue={passwordConfirmation}
                    onUpdateModelValue={($value: any) => {
                      bindings.passwordConfirmation.value = $value;
                    }}
                    type="password"
                    autoComplete="new-password"
                  />
                </div>
                {error ? <p className="text-sm text-destructive">{error}</p> : null}
                <div className="flex gap-2">
                  <Button type="submit" disabled={saving}>
                    {saving ? "Saving…" : "Save changes"}
                  </Button>
                  <Button asChild type="button" variant="outline">
                    <Link href={adminUrl(`/users/${userId}`)}>Cancel</Link>
                  </Button>
                </div>
              </form>
            )}
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Edit;
