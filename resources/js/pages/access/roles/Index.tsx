import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import RoleForm from "@/components/access/RoleForm";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import { ConfirmDialog } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import {
  createRole,
  deleteRole,
  getRole,
  listPermissionGroups,
  listRoles,
  syncRolePermissions,
  updateRole,
} from "@/lib/identity-api";
import { listUsers } from "@/lib/users-api";
import type { DirectoryUser, PermissionItem, RoleItem } from "@/types/identity";
import { Head, Link } from "@inertiajs/react";

import {
  ArrowUpFromLine,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Copy,
  Crown,
  FileText,
  Layers3,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  User,
  UserPlus,
  UsersRound,
  Zap,
} from "lucide-react";
import { derived, mount, field, observe } from "@/model";

const Index = screen(function IndexController(ctx) {
  type PermissionRow = [string, string, string];
  type ConfirmAction = {
    kind: "delete" | "save-permissions" | "revoke-all" | "duplicate";
    title: string;
    description: string;
    variant: "default" | "destructive";
    confirmLabel: string;
  };
  const { canViewRoles, canCreateRoles, canUpdateRoles, canDeleteRoles, canManageRolePermissions, canViewUsers } =
    useCmsPermissions();
  const usersTotal = field(0);
  const roles = field<RoleItem[]>([]);
  const loading = field(true);
  const saving = field(false);
  const savingPermissions = field(false);
  const loadingRoleDetail = field(false);
  const error = field<string | null>(null);
  const flash = field<string | null>(null);
  const forbidden = field(false);
  const fieldErrors = field<Record<string, string>>({});
  const roleSearch = field("");
  const activeRoleId = field("");
  const showForm = field(false);
  const editing = field<RoleItem | null>(null);
  const roleTab = field<"Permissions" | "Users" | "Role Settings">("Permissions");
  const permissionSearch = field("");
  const rolePermissionPage = field(1);
  const rolePermissionSelected = field<string[]>([]);
  const catalogPermissions = field<PermissionRow[]>([]);
  const roleUsers = field<DirectoryUser[]>([]);
  const loadingRoleUsers = field(false);
  const confirmOpen = field(false);
  const confirmAction = field<ConfirmAction | null>(null);
  const filteredRoles = derived(() =>
    roles.value.filter((role) =>
      `${role.name} ${role.key}`.toLowerCase().includes(roleSearch.value.toLowerCase()),
    ),
  );
  const activeRole = derived(
    () =>
      filteredRoles.value.find((role) => role.id === activeRoleId.value) ??
      filteredRoles.value[0] ??
      roles.value[0] ??
      null,
  );
  const filteredRolePermissions = derived(() =>
    catalogPermissions.value.filter((item) => {
      const query = permissionSearch.value.trim().toLowerCase();
      if (!query) return true;
      return (
        item[0].toLowerCase().includes(query) ||
        item[1].toLowerCase().includes(query) ||
        item[2].toLowerCase().includes(query)
      );
    }),
  );
  const visibleRolePermissions = derived(() =>
    filteredRolePermissions.value.slice((rolePermissionPage.value - 1) * 10, rolePermissionPage.value * 10),
  );
  const rolePermissionPageCount = derived(() => Math.max(1, Math.ceil(filteredRolePermissions.value.length / 10)));
  const rolePermissionPageItems = derived<(number | string)[]>(() => {
    const total = rolePermissionPageCount.value;
    if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
    const window = Array.from({ length: 5 }, (_, i) => i + 1);
    if (total > 5) return [...window, "…", total];
    return window;
  });
  const allVisibleRolePermissionsSelected = derived(() => {
    if (!visibleRolePermissions.value.length || !rolePermissionSelected.value.length) return false;
    if (visibleRolePermissions.value.every((item) => rolePermissionSelected.value.includes(item[0]))) return true;
    if (visibleRolePermissions.value.some((item) => rolePermissionSelected.value.includes(item[0])))
      return "indeterminate" as const;
    return false;
  });
  const permissionsDirty = derived(() => {
    const current = [...(activeRole.value?.permissions ?? [])].sort().join(",");
    const next = [...rolePermissionSelected.value].sort().join(",");
    return current !== next;
  });
  function roleIcon(key: string) {
    if (key === "administrator") return Crown;
    if (key === "shop_manager") return Layers3;
    if (key === "author") return User;
    if (key === "contributor") return Pencil;
    if (key === "subscriber") return UsersRound;
    return FileText;
  }
  function formatDateTime(value: string | null | undefined): string {
    if (!value) return "—";
    return new Intl.DateTimeFormat("en", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(value));
  }
  function toggleRolePermission(key: string, checked: boolean | "indeterminate") {
    if (!canManageRolePermissions.value) return;
    rolePermissionSelected.value =
      checked === true
        ? [...new Set([...rolePermissionSelected.value, key])]
        : rolePermissionSelected.value.filter((item) => item !== key);
  }
  function toggleVisibleRolePermissions(checked: boolean | "indeterminate") {
    if (!canManageRolePermissions.value) return;
    const keys = visibleRolePermissions.value.map((item) => item[0]);
    rolePermissionSelected.value =
      checked === true
        ? [...new Set([...rolePermissionSelected.value, ...keys])]
        : rolePermissionSelected.value.filter((key) => !keys.includes(key));
  }
  async function load() {
    if (!canViewRoles.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }

    loading.value = true;
    error.value = null;
    forbidden.value = false;

    try {
      const [rolesResult, groups] = await Promise.all([
        listRoles({ per_page: 100, sort: "name" }),
        listPermissionGroups().catch(() => []),
      ]);
      roles.value = rolesResult.items;
      catalogPermissions.value = groups.flatMap((group) =>
        (group.permissions ?? []).map(
          (permission: PermissionItem): PermissionRow => [
            permission.key,
            permission.description || permission.name,
            group.name,
          ],
        ),
      );
      if (!activeRoleId.value && roles.value[0]) activeRoleId.value = roles.value[0].id;
      else if (activeRoleId.value && !roles.value.some((role) => role.id === activeRoleId.value)) {
        activeRoleId.value = roles.value[0]?.id ?? "";
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) forbidden.value = true;
      else error.value = err instanceof ApiClientError ? err.message : "Unable to load roles.";
      roles.value = [];
    } finally {
      loading.value = false;
    }
  }
  async function loadUsersTotal() {
    if (!canViewUsers.value) return;
    try {
      const result = await listUsers({ per_page: 1 });
      usersTotal.value = result.meta.total;
    } catch {
      usersTotal.value = 0;
    }
  }
  let detailRequest = 0;
  async function loadActiveRoleDetail() {
    const request = ++detailRequest;
    loadingRoleDetail.value = false;
    const role = activeRole.value;
    if (!role) {
      rolePermissionSelected.value = [];
      roleUsers.value = [];
      return;
    }

    loadingRoleDetail.value = true;
    try {
      const detail = await getRole(role.id);
      if (request !== detailRequest || activeRole.value?.id !== role.id) return;
      roles.value = roles.value.map((item) => (item.id === detail.id ? { ...item, ...detail } : item));
      rolePermissionSelected.value = [...(detail.permissions ?? [])];
    } catch (err) {
      if (request !== detailRequest || activeRole.value?.id !== role.id) return;
      error.value = err instanceof ApiClientError ? err.message : "Unable to load role details.";
    } finally {
      if (request === detailRequest) loadingRoleDetail.value = false;
    }
  }
  async function loadRoleUsers() {
    const role = activeRole.value;
    if (!role || !canViewUsers.value) {
      roleUsers.value = [];
      return;
    }
    loadingRoleUsers.value = true;
    try {
      const result = await listUsers({ role: role.key, per_page: 50, sort: "name" });
      roleUsers.value = result.items;
      roles.value = roles.value.map((item) =>
        item.id === role.id ? { ...item, users_count: result.meta.total } : item,
      );
    } catch {
      roleUsers.value = [];
    } finally {
      loadingRoleUsers.value = false;
    }
  }
  function openCreate() {
    editing.value = null;
    showForm.value = true;
    fieldErrors.value = {};
    flash.value = null;
  }
  function openEdit(role: RoleItem) {
    editing.value = role;
    showForm.value = false;
    activeRoleId.value = role.id;
    roleTab.value = "Role Settings";
    fieldErrors.value = {};
    flash.value = null;
  }
  async function onSubmit(payload: { key: string; name: string; description: string | null }) {
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    flash.value = null;

    try {
      const target = editing.value ?? (showForm.value ? null : activeRole.value);
      if (target) {
        const updated = await updateRole(target.id, {
          name: payload.name,
          description: payload.description,
        });
        roles.value = roles.value.map((role) => (role.id === updated.id ? { ...role, ...updated } : role));
        flash.value = "Role updated.";
      } else {
        const created = await createRole(payload);
        flash.value = "Role created.";
        await load();
        activeRoleId.value = created.id;
      }
      showForm.value = false;
      editing.value = null;
    } catch (err) {
      if (err instanceof ApiClientError) {
        fieldErrors.value = apiFieldErrorsToMap(err);
        error.value = err.message;
      } else {
        error.value = "Unable to save role.";
      }
    } finally {
      saving.value = false;
    }
  }
  function requestRemove(role: RoleItem) {
    if (!canDeleteRoles.value || role.is_system) return;
    confirmAction.value = {
      kind: "delete",
      title: `Delete role “${role.name}”?`,
      description: "This cannot be undone. Users currently assigned this role will lose it.",
      variant: "destructive",
      confirmLabel: "Delete role",
    };
    confirmOpen.value = true;
  }
  function requestSavePermissions() {
    if (!activeRole.value || !canManageRolePermissions.value || !permissionsDirty.value) return;
    confirmAction.value = {
      kind: "save-permissions",
      title: "Save role permissions?",
      description: `Replace permissions for “${activeRole.value.name}” with the selected set.`,
      variant: "default",
      confirmLabel: "Save permissions",
    };
    confirmOpen.value = true;
  }
  function requestRevokeAll() {
    if (!activeRole.value || !canManageRolePermissions.value) return;
    confirmAction.value = {
      kind: "revoke-all",
      title: "Revoke all permissions?",
      description: `Remove every permission from “${activeRole.value.name}”.`,
      variant: "destructive",
      confirmLabel: "Revoke all",
    };
    confirmOpen.value = true;
  }
  function requestDuplicate() {
    if (!activeRole.value || !canCreateRoles.value) return;
    confirmAction.value = {
      kind: "duplicate",
      title: "Duplicate role?",
      description: `Create a custom copy of “${activeRole.value.name}” with the same permissions.`,
      variant: "default",
      confirmLabel: "Duplicate",
    };
    confirmOpen.value = true;
  }
  async function runConfirmedAction() {
    if (!confirmAction.value || !activeRole.value) return;
    const role = activeRole.value;
    error.value = null;
    flash.value = null;

    try {
      if (confirmAction.value.kind === "delete") {
        await deleteRole(role.id);
        flash.value = "Role deleted.";
        confirmOpen.value = false;
        confirmAction.value = null;
        roles.value = roles.value.filter((item) => item.id !== role.id);
        await load();
        return;
      }

      if (confirmAction.value.kind === "duplicate") {
        saving.value = true;
        const keyBase = `${role.key}_copy`.slice(0, 48);
        const created = await createRole({
          key: keyBase,
          name: `${role.name} Copy`,
          description: role.description,
          permissions: [...(role.permissions ?? rolePermissionSelected.value)],
        });
        flash.value = "Role duplicated.";
        confirmOpen.value = false;
        confirmAction.value = null;
        await load();
        activeRoleId.value = created.id;
        return;
      }

      savingPermissions.value = true;
      const nextPermissions = confirmAction.value.kind === "revoke-all" ? [] : rolePermissionSelected.value;
      const updated = await syncRolePermissions(role.id, nextPermissions);
      roles.value = roles.value.map((item) => (item.id === updated.id ? { ...item, ...updated } : item));
      if (activeRole.value?.id === updated.id) rolePermissionSelected.value = [...(updated.permissions ?? nextPermissions)];
      flash.value =
        confirmAction.value.kind === "revoke-all" ? "All permissions revoked." : "Role permissions updated.";
      confirmOpen.value = false;
      confirmAction.value = null;
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to complete that action.";
    } finally {
      saving.value = false;
      savingPermissions.value = false;
    }
  }
  function exportRoles() {
    const rows = roles.value.map(
      (role) =>
        `${JSON.stringify(role.name)},${JSON.stringify(role.key)},${role.is_system ? "System" : "Custom"},${role.users_count ?? 0},${JSON.stringify(role.description ?? "")}`,
    );
    const csv = ["Name,Key,Type,Users,Description", ...rows].join("\n");
    const href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = "branble-roles.csv";
    anchor.click();
    URL.revokeObjectURL(href);
  }
  function copyRoleKey() {
    if (!activeRole.value?.key) return;
    void navigator.clipboard?.writeText(activeRole.value.key);
    flash.value = "Role key copied.";
    window.setTimeout(() => {
      if (flash.value === "Role key copied.") flash.value = null;
    }, 2000);
  }
  observe(permissionSearch, () => {
    rolePermissionPage.value = 1;
  });
  observe(() => activeRole.value?.id, () => {
    if (!editing.value) roleTab.value = "Permissions";
    rolePermissionPage.value = 1;
    showForm.value = false;
    void loadActiveRoleDetail();
    if (roleTab.value === "Users") void loadRoleUsers();
  });
  observe(roleTab, (tab) => {
    if (tab === "Users") void loadRoleUsers();
  });
  mount(async () => {
    await Promise.all([load(), loadUsersTotal()]);

  });
  const bindings = {
    canViewRoles,
    canCreateRoles,
    canUpdateRoles,
    canDeleteRoles,
    canManageRolePermissions,
    canViewUsers,
    usersTotal,
    roles,
    loading,
    saving,
    savingPermissions,
    loadingRoleDetail,
    error,
    flash,
    forbidden,
    fieldErrors,
    roleSearch,
    activeRoleId,
    showForm,
    editing,
    roleTab,
    permissionSearch,
    rolePermissionPage,
    rolePermissionSelected,
    catalogPermissions,
    roleUsers,
    loadingRoleUsers,
    confirmOpen,
    confirmAction,
    filteredRoles,
    activeRole,
    filteredRolePermissions,
    visibleRolePermissions,
    rolePermissionPageCount,
    rolePermissionPageItems,
    allVisibleRolePermissionsSelected,
    permissionsDirty,
  };
  return ($slots) => {
    const {
      canViewRoles,
      canCreateRoles,
      canUpdateRoles,
      canDeleteRoles,
      canManageRolePermissions,
      canViewUsers,
      usersTotal,
      roles,
      loading,
      saving,
      savingPermissions,
      loadingRoleDetail,
      error,
      flash,
      forbidden,
      fieldErrors,
      roleSearch,
      activeRoleId,
      showForm,
      editing,
      roleTab,
      permissionSearch,
      rolePermissionPage,
      rolePermissionSelected,
      catalogPermissions,
      roleUsers,
      loadingRoleUsers,
      confirmOpen,
      confirmAction,
      filteredRoles,
      activeRole,
      filteredRolePermissions,
      visibleRolePermissions,
      rolePermissionPageCount,
      rolePermissionPageItems,
      allVisibleRolePermissionsSelected,
      permissionsDirty,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Roles" />
        <AppLayout>
          <div className="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main className="space-y-4 p-4 md:p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Link
                    href={adminUrl("/users")}
                    className="flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-[#ded9ec] bg-white"
                  >
                    <ChevronLeft className="size-5" />
                  </Link>
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#eee5ff] text-violet-700">
                    <UsersRound className="size-[22px]" />
                  </span>
                  <div>
                    <h1 className="text-[22px] font-extrabold tracking-tight">Roles</h1>
                    <p className="text-[14px]">
                      Create and manage roles, and assign permissions to control access across the system.
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="h-11 rounded-[10px] border-[#dad5e9] bg-white"
                    onClick={exportRoles}
                  >
                    <ArrowUpFromLine className="size-4" />
                    Export Roles
                  </Button>
                  {canCreateRoles ? (
                    <Button
                      type="button"
                      className="h-11 rounded-[10px] border border-[#5716cf] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px] font-semibold text-white shadow-none transition-colors hover:from-[#9748f5] hover:to-[#7125e4] active:from-[#7426dc] active:to-[#5714c7] focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
                      onClick={openCreate}
                    >
                      <Plus className="size-[18px]" />
                      Add Role
                    </Button>
                  ) : null}
                </div>
              </div>
              <nav className="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-[13px] border border-[#e3dfec]/80 bg-white/80 p-1">
                <Link
                  href={adminUrl("/users")}
                  className="flex h-[38px] items-center gap-2 rounded-[10px] px-4 text-[14px] font-semibold"
                >
                  Users
                  <span className="rounded-full bg-[#f0eef5] px-2 py-0.5 text-[11px]">{usersTotal}</span>
                </Link>
                <Link
                  href={adminUrl("/access/roles")}
                  className="flex h-[38px] items-center gap-2 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[14px] font-semibold text-white"
                >
                  Roles
                  <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px]">{roles.length}</span>
                </Link>
                <Link
                  href={adminUrl("/access/permissions")}
                  className="flex h-[38px] items-center rounded-[10px] px-4 text-[14px] font-semibold"
                >
                  Permissions
                </Link>
                <Link
                  href={adminUrl("/users?tab=logs")}
                  className="flex h-[38px] items-center rounded-[10px] px-4 text-[14px] font-semibold"
                >
                  Access Logs
                </Link>
              </nav>
              {error || forbidden ? (
                <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                  {error || "You do not have permission to view roles."}
                </p>
              ) : null}
              {flash ? <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{flash}</p> : null}
              {showForm && !editing ? (
                <section className="rounded-[12px] border border-[#e2dfeb] bg-white p-4">
                  <h2 className="mb-3 font-bold">Create role</h2>
                  <RoleForm
                    mode="create"
                    saving={saving}
                    errors={fieldErrors}
                    onSubmit={onSubmit}
                    onCancel={($event: any) => {
                      bindings.showForm.value = false;
                      bindings.editing.value = null;
                    }}
                  />
                </section>
              ) : null}
              {loading ? (
                <div className="grid gap-4 xl:grid-cols-[330px_minmax(480px,1fr)_320px]">
                  {each(3, (i, __index) => (
                    <div key={i} className="h-[620px] animate-pulse rounded-[13px] bg-white" />
                  ))}
                </div>
              ) : !forbidden ? (
                <div className="grid items-stretch gap-3 xl:grid-cols-[330px_minmax(480px,1fr)_320px]">
                  <section className="sticky top-[74px] h-[calc(100vh-90px)] overflow-y-auto rounded-[13px] border border-[#e2dff0] bg-white p-3">
                    <h2 className="mb-3 text-[17px] font-extrabold">Roles ({roles.length})</h2>
                    <div className="relative mb-3">
                      <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#323047]" />
                      <input
                        value={roleSearch ?? ""}
                        onChange={($event: any) => {
                          bindings.roleSearch.value = $event.target.value;
                        }}
                        className="h-[38px] w-full rounded-[9px] border border-[#d8d4e8] bg-white pl-9 pr-3 text-[12px] outline-none focus:ring-2 focus:ring-violet-300"
                        placeholder="Search roles..."
                        aria-label="Search roles"
                      />
                    </div>
                    {!filteredRoles.length ? (
                      <div className="rounded-[10px] border border-dashed border-[#e2dff0] p-6 text-center text-[12px] text-[#6d6a80]">
                        No roles found.
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {each(filteredRoles, (role, __index) => (
                          <button
                            key={role.id}
                            className={cx(
                              "flex w-full items-center gap-3 rounded-[10px] px-2.5 py-2.5 text-left",
                              cx(
                                (activeRole?.id ?? "") === role.id
                                  ? "bg-gradient-to-b from-[#8d2cff] to-[#5c00ed] text-white"
                                  : "hover:bg-[#f8f5ff]",
                              ),
                            )}
                            onClick={($event: any) => {
                              bindings.activeRoleId.value = role.id;
                            }}
                          >
                            <span
                              className={cx(
                                "flex size-10 shrink-0 items-center justify-center rounded-[9px]",
                                cx(activeRole?.id === role.id ? "bg-white/15" : "bg-[#f3eaff] text-violet-700"),
                              )}
                            >
                              <Dynamic as={roleIcon(role.key)} className="size-6" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <b className="block text-[14px]">{role.name}</b>
                              <small className="block truncate text-[11px] opacity-80">{role.description}</small>
                            </span>
                            <span
                              className={cx(
                                "rounded-full px-2 py-0.5 text-[10px]",
                                cx(activeRole?.id === role.id ? "bg-white/20" : "bg-[#f0e7ff] text-violet-700"),
                              )}
                            >
                              {role.is_system ? "System" : "Custom"}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>
                  <section className="min-w-0 overflow-hidden rounded-[13px] border border-[#e2dff0] bg-white">
                    {activeRole ? (
                      <>
                        <div className="flex flex-wrap items-center gap-3 border-b border-[#eeebf4] p-3">
                          <span className="flex size-12 items-center justify-center rounded-[10px] bg-[#f0e6ff] text-violet-700">
                            <Dynamic as={roleIcon(activeRole.key)} className="size-7" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <h2 className="text-[20px] font-extrabold">{activeRole.name}</h2>
                              <span className="rounded-full bg-[#eee5ff] px-2.5 py-1 text-[10px] font-bold text-violet-800">
                                {activeRole.is_system ? "System Role" : "Custom Role"}
                              </span>
                            </div>
                            <p className="text-[12px]">{activeRole.description}</p>
                          </div>
                          {canUpdateRoles ? (
                            <Button
                              variant="outline"
                              className="h-10 rounded-[9px] border-[#ddd8eb]"
                              onClick={($event: any) => {
                                openEdit(activeRole);
                              }}
                            >
                              <Pencil className="size-4" />
                              Edit Role
                            </Button>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-1.5 border-b border-[#eeebf4] px-2 py-1">
                          {each(["Permissions", "Users", "Role Settings"] as const, (tab, __index) => (
                            <button
                              key={tab}
                              className={cx(
                                "rounded-[9px] px-4 py-2 text-[13px] font-semibold",
                                cx(
                                  roleTab === tab
                                    ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                                    : "hover:bg-violet-50",
                                ),
                              )}
                              onClick={($event: any) => {
                                bindings.roleTab.value = tab;
                              }}
                            >
                              {tab}
                              {tab === "Users" ? (
                                <span
                                  className={cx(
                                    "ml-2 rounded-full px-2 py-0.5 text-[10px]",
                                    cx(roleTab === tab ? "bg-white/20" : "bg-[#f0eef6]"),
                                  )}
                                >
                                  {activeRole.users_count ?? roleUsers.length}
                                </span>
                              ) : null}
                            </button>
                          ))}
                        </div>
                        {roleTab === "Permissions" ? (
                          <>
                            <div className="flex flex-wrap items-center gap-2 p-3">
                              <div className="mr-auto">
                                <h3 className="text-[16px] font-extrabold">Role Permissions</h3>
                                <p className="text-[11px]">Permissions granted to this role across the system.</p>
                              </div>
                              <label className="relative">
                                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                                <input
                                  value={permissionSearch ?? ""}
                                  onChange={($event: any) => {
                                    bindings.permissionSearch.value = $event.target.value;
                                  }}
                                  className="h-9 w-[200px] rounded-[9px] border border-[#d8d4e8] bg-white pl-9 pr-2 text-[11px] outline-none focus:ring-2 focus:ring-violet-300"
                                  placeholder="Search permissions..."
                                  aria-label="Search permissions"
                                />
                              </label>
                              <span className="rounded-[9px] bg-[#f1edff] px-3 py-2 text-center text-[11px]">
                                <b className="block text-[15px]">{catalogPermissions.length}</b>
                                Total
                              </span>
                              <span className="rounded-[9px] bg-[#e6f8eb] px-3 py-2 text-center text-[11px] text-green-800">
                                <b className="block text-[15px]">{rolePermissionSelected.length}</b>
                                Granted
                              </span>
                              {canManageRolePermissions ? (
                                <Button
                                  className="h-9 rounded-[9px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-[11px] text-white shadow-none"
                                  disabled={!permissionsDirty || savingPermissions || loadingRoleDetail}
                                  onClick={requestSavePermissions}
                                >
                                  Save Changes
                                </Button>
                              ) : null}
                            </div>
                            <div className="mx-3 overflow-x-auto rounded-[10px] border border-[#e3dff0]">
                              {loadingRoleDetail ? (
                                <div className="space-y-2 p-4">
                                  {each(6, (i, __index) => (
                                    <div key={i} className="h-8 animate-pulse rounded bg-[#f4f2fa]" />
                                  ))}
                                </div>
                              ) : (
                                <table className="w-full min-w-[550px] text-left text-[11px]">
                                  <thead className="bg-[#f4f2fa] font-bold">
                                    <tr>
                                      <th className="w-10 px-3 py-2">
                                        <Checkbox
                                          checked={allVisibleRolePermissionsSelected}
                                          aria-label="Select all role permissions"
                                          onUpdateChecked={toggleVisibleRolePermissions}
                                        />
                                      </th>
                                      <th className="px-3 py-2">Permission ↕</th>
                                      <th className="px-3 py-2">Description</th>
                                      <th className="px-3 py-2">Module ↕</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {each(visibleRolePermissions, (row, __index) => (
                                      <tr key={row[0]} className="border-t border-[#e9e5f2]">
                                        <td className="px-3 py-1.5">
                                          <Checkbox
                                            checked={rolePermissionSelected.includes(row[0])}
                                            aria-label={`Select ${row[0]}`}
                                            disabled={!canManageRolePermissions}
                                            onUpdateChecked={(value: boolean) =>
                                              toggleRolePermission(row[0], value)
                                            }
                                          />
                                        </td>
                                        <td className="px-3 py-1.5">
                                          <code className="rounded-full bg-[#efe5ff] px-2.5 py-1 font-bold text-violet-800">
                                            {row[0]}
                                          </code>
                                        </td>
                                        <td className="px-3 py-1.5">{row[1]}</td>
                                        <td className="px-3 py-1.5">
                                          <span className="rounded-full bg-[#eee7ff] px-2.5 py-1 text-violet-800">
                                            {"▤ "}
                                            {row[2]}
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                    {!visibleRolePermissions.length ? (
                                      <tr>
                                        <td colSpan={4} className="px-4 py-8 text-center text-[#6d6a80]">
                                          No permissions match your search.
                                        </td>
                                      </tr>
                                    ) : null}
                                  </tbody>
                                </table>
                              )}
                            </div>
                            <footer className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#eeeaf4] px-3 py-3 text-[11px]">
                              <label className="flex items-center gap-2">
                                <Checkbox
                                  checked={allVisibleRolePermissionsSelected}
                                  onUpdateChecked={toggleVisibleRolePermissions}
                                />
                                Select All ({catalogPermissions.length})
                              </label>
                              <span>
                                {"Showing "}
                                {filteredRolePermissions.length ? (rolePermissionPage - 1) * 10 + 1 : 0}–
                                {Math.min(rolePermissionPage * 10, filteredRolePermissions.length)}
                                {" of "}
                                {filteredRolePermissions.length}
                              </span>
                              <div className="flex h-[36px] items-center rounded-[10px] border border-[#d9d5e7]/75 bg-white px-1">
                                <button
                                  className="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40"
                                  disabled={rolePermissionPage <= 1}
                                  aria-label="Previous permission page"
                                  onClick={($event: any) => {
                                    bindings.rolePermissionPage.value = Math.max(1, rolePermissionPage - 1);
                                  }}
                                >
                                  <ChevronLeft className="size-4" />
                                </button>
                                {each(rolePermissionPageItems, (item, __index) => (
                                  <button
                                    key={item}
                                    disabled={item === "…"}
                                    className={cx(
                                      "size-8 rounded-md text-[11px]",
                                      cx(
                                        item === rolePermissionPage
                                          ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] font-semibold text-white"
                                          : item === "…"
                                            ? "cursor-default"
                                            : "hover:bg-[#f2eaff]",
                                      ),
                                    )}
                                    onClick={($event: any) => {
                                      typeof item === "number" && (bindings.rolePermissionPage.value = item);
                                    }}
                                  >
                                    {item}
                                  </button>
                                ))}
                                <button
                                  className="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40"
                                  disabled={rolePermissionPage >= rolePermissionPageCount}
                                  aria-label="Next permission page"
                                  onClick={($event: any) => {
                                    bindings.rolePermissionPage.value = Math.min(
                                      rolePermissionPageCount,
                                      rolePermissionPage + 1,
                                    );
                                  }}
                                >
                                  <ChevronRight className="size-4" />
                                </button>
                              </div>
                            </footer>
                          </>
                        ) : roleTab === "Users" ? (
                          <>
                            <div className="p-3">
                              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <h3 className="text-[16px] font-extrabold">Assigned Users</h3>
                                  <p className="text-[11px]">
                                    {"Users currently assigned the "}
                                    {activeRole.name}
                                    {" role."}
                                  </p>
                                </div>
                                <Button
                                  asChild
                                  variant="outline"
                                  className="h-9 rounded-[9px] border-[#ddd8eb] text-[11px]"
                                >
                                  <Link href={adminUrl(`/users?role=${encodeURIComponent(activeRole.key)}`)}>
                                    <UserPlus className="size-3.5" />
                                    Assign Users
                                  </Link>
                                </Button>
                              </div>
                              {loadingRoleUsers ? (
                                <div className="space-y-2">
                                  {each(4, (i, __index) => (
                                    <div key={i} className="h-12 animate-pulse rounded-lg bg-[#f4f2fa]" />
                                  ))}
                                </div>
                              ) : !roleUsers.length ? (
                                <div className="rounded-[10px] border border-dashed border-[#e2dff0] p-8 text-center text-[12px] text-[#6d6a80]">
                                  No users are assigned this role yet.
                                </div>
                              ) : (
                                <div className="overflow-x-auto rounded-[10px] border border-[#e3dff0]">
                                  <table className="w-full min-w-[480px] text-left text-[12px]">
                                    <thead className="bg-[#f4f2fa] font-bold">
                                      <tr>
                                        <th className="px-3 py-2">User</th>
                                        <th className="px-3 py-2">Status</th>
                                        <th className="px-3 py-2">Joined</th>
                                        <th className="px-3 py-2" />
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {each(roleUsers, (user, __index) => (
                                        <tr key={user.id} className="border-t border-[#e9e5f2]">
                                          <td className="px-3 py-2.5">
                                            <div className="min-w-0">
                                              <Link
                                                href={adminUrl(`/users/${user.id}`)}
                                                className="block truncate font-semibold hover:text-violet-700"
                                              >
                                                {user.name}
                                              </Link>
                                              <p className="truncate text-[11px] text-[#6d6a80]">{user.email}</p>
                                            </div>
                                          </td>
                                          <td className="px-3 py-2.5">
                                            <span
                                              className={cx(
                                                "rounded-full px-2.5 py-1 text-[11px] font-semibold",
                                                cx(
                                                  user.is_active
                                                    ? "bg-[#e2f7e9] text-[#12652d]"
                                                    : "bg-[#efedf5] text-[#555267]",
                                                ),
                                              )}
                                            >
                                              {user.is_active ? "Active" : "Inactive"}
                                            </span>
                                          </td>
                                          <td className="px-3 py-2.5 text-[11px]">
                                            {formatDateTime(user.created_at)}
                                          </td>
                                          <td className="px-3 py-2.5 text-right">
                                            <Link
                                              href={adminUrl(`/users/${user.id}/access`)}
                                              className="text-[11px] font-semibold text-violet-700 hover:underline"
                                            >
                                              Manage access
                                            </Link>
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="p-4">
                              <h3 className="mb-3 text-[16px] font-extrabold">Role Settings</h3>
                              {canUpdateRoles ? (
                                <RoleForm
                                  mode="edit"
                                  initial={{
                                    key: activeRole.key,
                                    name: activeRole.name,
                                    description: activeRole.description,
                                  }}
                                  systemLocked={!!activeRole.is_system}
                                  saving={saving}
                                  errors={fieldErrors}
                                  onSubmit={onSubmit}
                                  onCancel={($event: any) => {
                                    bindings.roleTab.value = "Permissions";
                                  }}
                                />
                              ) : (
                                <p className="text-[12px] text-[#6d6a80]">
                                  You do not have permission to edit this role.
                                </p>
                              )}
                            </div>
                          </>
                        )}
                      </>
                    ) : (
                      <div className="flex min-h-[420px] items-center justify-center p-8 text-sm text-[#6d6a80]">
                        Select a role to manage permissions.
                      </div>
                    )}
                  </section>
                  <aside className="space-y-3">
                    <section className="rounded-[13px] border border-[#e2dff0] bg-white p-3.5">
                      <h2 className="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                        <span className="flex size-9 items-center justify-center rounded-[9px] bg-[#f0e6ff] text-violet-700">
                          <CircleHelp className="size-5" />
                        </span>
                        Role Information
                      </h2>
                      {activeRole ? (
                        <dl className="space-y-3 text-[12px]">
                          <div className="flex justify-between gap-3">
                            <dt>Name</dt>
                            <dd className="font-semibold">{activeRole.name}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt>Slug</dt>
                            <dd className="rounded-full bg-[#efe5ff] px-2 text-violet-800">
                              {activeRole.key}{" "}
                              <button
                                type="button"
                                className="inline align-middle"
                                aria-label="Copy role key"
                                onClick={copyRoleKey}
                              >
                                <Copy className="inline size-3" />
                              </button>
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt>Type</dt>
                            <dd className="font-semibold">
                              {activeRole.is_system ? "System Role" : "Custom Role"}
                            </dd>
                          </div>
                          <div>
                            <dt className="mb-1">Description</dt>
                            <dd className="rounded-lg border border-[#e0daf0] bg-[#faf8ff] p-2">
                              {activeRole.description || "—"}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt>Created</dt>
                            <dd>{formatDateTime(activeRole.created_at)}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt>Updated</dt>
                            <dd>{formatDateTime(activeRole.updated_at)}</dd>
                          </div>
                        </dl>
                      ) : null}
                    </section>
                    <section className="rounded-[13px] border border-[#e2dff0] bg-white p-3.5">
                      <h2 className="mb-2 flex items-center gap-2 text-[16px] font-extrabold">
                        <span className="flex size-9 items-center justify-center rounded-[9px] bg-[#f0e6ff] text-violet-700">
                          <Zap className="size-5" />
                        </span>
                        Role Actions
                      </h2>
                      <div className="divide-y divide-[#efedf3]">
                        {activeRole ? (
                          <Link
                            href={adminUrl(`/users?role=${encodeURIComponent(activeRole.key)}`)}
                            className="flex h-[46px] w-full items-center gap-3 text-left text-[12px]"
                          >
                            <UserPlus className="size-5 text-violet-700" />
                            Assign Users
                            <ChevronRight className="ml-auto size-4" />
                          </Link>
                        ) : null}
                        <button
                          type="button"
                          className="flex h-[46px] w-full items-center gap-3 text-left text-[12px]"
                          disabled={!canCreateRoles || !activeRole}
                          onClick={requestDuplicate}
                        >
                          <Copy className="size-5 text-violet-700" />
                          Duplicate Role
                          <ChevronRight className="ml-auto size-4" />
                        </button>
                        <button
                          type="button"
                          className="flex h-[46px] w-full items-center gap-3 text-left text-[12px]"
                          disabled={!canManageRolePermissions || !activeRole}
                          onClick={requestRevokeAll}
                        >
                          <ShieldCheck className="size-5 text-violet-700" />
                          Revoke All Permissions
                          <ChevronRight className="ml-auto size-4" />
                        </button>
                        {canDeleteRoles && activeRole && !activeRole.is_system ? (
                          <button
                            type="button"
                            className="flex h-[46px] w-full items-center gap-3 text-left text-[12px] text-red-700"
                            onClick={($event: any) => {
                              requestRemove(activeRole);
                            }}
                          >
                            <Trash2 className="size-5" />
                            Delete Role
                            <ChevronRight className="ml-auto size-4" />
                          </button>
                        ) : null}
                      </div>
                    </section>
                  </aside>
                </div>
              ) : null}
            </main>
          </div>
          <ConfirmDialog
            open={confirmOpen}
            onUpdateOpen={($value: any) => {
              bindings.confirmOpen.value = $value;
            }}
            title={confirmAction?.title}
            description={confirmAction?.description}
            confirmLabel={confirmAction?.confirmLabel}
            variant={confirmAction?.variant ?? "default"}
            loading={saving || savingPermissions}
            onConfirm={runConfirmedAction}
          />
        </AppLayout>
      </>
    );
  };
});
export default Index;
