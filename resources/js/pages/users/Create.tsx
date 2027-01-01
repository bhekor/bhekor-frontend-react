import { Checkbox } from "@/components/ui/checkbox/Checkbox";
import { screen, viewValues, each, toggleValue, checkedValue } from "@/model";
import { Button } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import { listRoles } from "@/lib/identity-api";
import { createUser } from "@/lib/users-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BreadcrumbItem } from "@/types";
import type { RoleItem } from "@/types/identity";
import { Head, Link, router } from "@inertiajs/react";

import { mount, field } from "@/model";

const Create = screen(function CreateController(ctx) {
  const { canCreateUsers } = useCmsPermissions();
  const breadcrumbs: BreadcrumbItem[] = [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Users", href: adminUrl("/users") },
    { title: "Create", href: adminUrl("/users/create") },
  ];
  const roles = field<RoleItem[]>([]);
  const name = field("");
  const email = field("");
  const password = field("");
  const passwordConfirmation = field("");
  const role = field("");
  const isActive = field(true);
  const saving = field(false);
  const error = field<string | null>(null);
  const fieldErrors = field<Record<string, string>>({});
  mount(async () => {
    try {
      const result = await listRoles({ per_page: 100, sort: "name" });
      roles.value = result.items;
    } catch {
      // Role list may be forbidden; creation can still proceed without an initial role.
    }
  });
  async function submit() {
    if (!canCreateUsers.value) {
      return;
    }
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    try {
      const user = await createUser({
        name: name.value,
        email: email.value,
        password: password.value,
        password_confirmation: passwordConfirmation.value,
        role: role.value || null,
        is_active: isActive.value,
      });
      toast.success("User created.");
      router.visit(adminUrl(`/users/${user.id}`));
    } catch (err) {
      fieldErrors.value = apiFieldErrorsToMap(err);
      error.value = err instanceof ApiClientError ? err.message : "Unable to create user.";
      notifyApiError(err, { fallback: "Unable to create user.", dedupeKey: "user-create" });
    } finally {
      saving.value = false;
    }
  }
  const bindings = {
    canCreateUsers,
    breadcrumbs,
    roles,
    name,
    email,
    password,
    passwordConfirmation,
    role,
    isActive,
    saving,
    error,
    fieldErrors,
  };
  return ($slots) => {
    const {
      canCreateUsers,
      breadcrumbs,
      roles,
      name,
      email,
      password,
      passwordConfirmation,
      role,
      isActive,
      saving,
      error,
      fieldErrors,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Create user" />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="mx-auto flex w-full max-w-xl flex-col gap-6 p-4 md:p-6">
            <div>
              <p className="text-sm text-foreground">
                <Link href={adminUrl("/users")} className="hover:underline">
                  ← Users
                </Link>
              </p>
              <h1 className="mt-2 text-[22px] font-semibold tracking-tight">Create user</h1>
              <p className="mt-1 text-sm text-foreground">
                {" Sets an initial password. Invitation email delivery is not configured in this milestone. "}
              </p>
            </div>
            {!canCreateUsers ? (
              <p className="text-sm text-destructive">You do not have permission to create users.</p>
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
                  {fieldErrors.email ? <p className="text-xs text-destructive">{fieldErrors.email}</p> : null}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    modelValue={password}
                    onUpdateModelValue={($value: any) => {
                      bindings.password.value = $value;
                    }}
                    type="password"
                    required
                    autoComplete="new-password"
                  />
                  {fieldErrors.password ? (
                    <p className="text-xs text-destructive">{fieldErrors.password}</p>
                  ) : null}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password_confirmation">Confirm password</Label>
                  <Input
                    id="password_confirmation"
                    modelValue={passwordConfirmation}
                    onUpdateModelValue={($value: any) => {
                      bindings.passwordConfirmation.value = $value;
                    }}
                    type="password"
                    required
                    autoComplete="new-password"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role">Initial role</Label>
                  <select
                    id="role"
                    value={role ?? ""}
                    onChange={($event: any) => {
                      bindings.role.value = $event.target.value;
                    }}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">None</option>
                    {each(roles, (item, __index) => (
                      <option key={item.key} value={item.key}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.role ? <p className="text-xs text-destructive">{fieldErrors.role}</p> : null}
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={checkedValue(isActive, "on")}
                    onChange={($event: any) => {
                      bindings.isActive.value = toggleValue(isActive, "on", $event.target.checked);
                    }}
                  />
                  {" Account is active "}
                </label>
                {error ? <p className="text-sm text-destructive">{error}</p> : null}
                <Button type="submit" disabled={saving}>
                  {saving ? "Creating…" : "Create user"}
                </Button>
              </form>
            )}
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Create;
