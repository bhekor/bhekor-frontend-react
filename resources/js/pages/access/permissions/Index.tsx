import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import { listPermissionGroups, listRoles } from "@/lib/identity-api";
import { listUsers } from "@/lib/users-api";
import type { PermissionGroupItem, RoleItem } from "@/types/identity";
import { Head, Link } from "@inertiajs/react";

import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  Image as ImageIcon,
  Layers3,
  Plus,
  Puzzle,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  UsersRound,
  UserPlus,
  Zap,
} from "lucide-react";
import { derived, mount, field, observe } from "@/model";

const Index = screen(function IndexController(ctx) {
  const CATEGORY_ICONS: Record<string, typeof Layers3> = {
    "": Layers3,
    content: FileText,
    media: ImageIcon,
    builder: Layers3,
    extensions: Puzzle,
    identity: UsersRound,
    users: UsersRound,
    settings: Settings,
    system: Shield,
  };
  const { canViewRoles, canViewUsers } = useCmsPermissions();
  const groups = field<PermissionGroupItem[]>([]);
  const roles = field<RoleItem[]>([]);
  const usersTotal = field(0);
  const loading = field(true);
  const error = field<string | null>(null);
  const flash = field<string | null>(null);
  const forbidden = field(false);
  const q = field("");
  const groupFilter = field("");
  const selectedPermissionKey = field("");
  const permissionPage = field(1);
  const selectedPermissionKeys = field<string[]>([]);
  const permissionCategories = derived(() => {
    const allCount = groups.value.reduce((sum, group) => sum + (group.permissions?.length ?? 0), 0);
    const fromApi = groups.value.map((group) => ({
      key: group.key,
      name: group.name,
      count: group.permissions?.length ?? 0,
      icon: CATEGORY_ICONS[group.key] ?? Shield,
    }));
    return [{ key: "", name: "All Permissions", count: allCount, icon: Layers3 }, ...fromApi];
  });
  const filteredGroups = derived(() => {
    const query = q.value.trim().toLowerCase();
    return groups.value
      .filter((group) => !groupFilter.value || group.key === groupFilter.value)
      .map((group) => {
        const permissions = (group.permissions ?? []).filter((permission) => {
          if (!query) return true;
          return (
            permission.name.toLowerCase().includes(query) ||
            permission.key.toLowerCase().includes(query) ||
            (permission.description ?? "").toLowerCase().includes(query)
          );
        });
        return { ...group, permissions };
      })
      .filter((group) => (group.permissions?.length ?? 0) > 0 || (!query && !groupFilter.value));
  });
  const flatPermissions = derived(() =>
    filteredGroups.value.flatMap((group) =>
      (group.permissions ?? []).map((permission) => ({
        ...permission,
        groupName: group.name,
        groupKey: group.key,
      })),
    ),
  );
  const selectedPermission = derived(
    () => flatPermissions.value.find((permission) => permission.key === selectedPermissionKey.value) ?? null,
  );
  const permissionPageSize = 12;
  const permissionPageCount = derived(() =>
    Math.max(1, Math.ceil(flatPermissions.value.length / permissionPageSize)),
  );
  const visiblePermissions = derived(() =>
    flatPermissions.value.slice(
      (permissionPage.value - 1) * permissionPageSize,
      permissionPage.value * permissionPageSize,
    ),
  );
  const permissionPageWindow = derived(() => {
    const total = permissionPageCount.value;
    const size = 5;
    if (total <= size) return Array.from({ length: total }, (_, i) => i + 1);
    const half = Math.floor(size / 2);
    let start = Math.max(1, permissionPage.value - half);
    let end = start + size - 1;
    if (end > total) {
      end = total;
      start = Math.max(1, end - size + 1);
    }
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  });
  const showPermissionEllipsis = derived(
    () => permissionPageCount.value > 5 && (permissionPageWindow.value.at(-1) ?? 0) < permissionPageCount.value,
  );
  const allVisiblePermissionsSelected = derived(() => {
    if (!visiblePermissions.value.length || !selectedPermissionKeys.value.length) return false;
    if (visiblePermissions.value.every((item) => selectedPermissionKeys.value.includes(item.key))) return true;
    if (visiblePermissions.value.some((item) => selectedPermissionKeys.value.includes(item.key)))
      return "indeterminate" as const;
    return false;
  });
  const assignedRolesForSelected = derived(() => {
    const key = selectedPermission.value?.key;
    if (!key) return [];
    return roles.value.filter((role) => (role.permissions ?? []).includes(key));
  });
  function togglePermission(key: string, checked: boolean | "indeterminate") {
    selectedPermissionKeys.value =
      checked === true
        ? [...new Set([...selectedPermissionKeys.value, key])]
        : selectedPermissionKeys.value.filter((item) => item !== key);
  }
  function toggleVisiblePermissions(checked: boolean | "indeterminate") {
    const keys = visiblePermissions.value.map((item) => item.key);
    selectedPermissionKeys.value =
      checked === true
        ? [...new Set([...selectedPermissionKeys.value, ...keys])]
        : selectedPermissionKeys.value.filter((key) => !keys.includes(key));
  }
  function notifyRegistryOnly() {
    flash.value = "Permissions are registered by the system and cannot be created here. Assign them from Roles.";
    window.setTimeout(() => {
      if (flash.value?.includes("registered by the system")) flash.value = null;
    }, 4000);
  }
  function copySelectedPermissions() {
    const keys = selectedPermissionKeys.value.length
      ? selectedPermissionKeys.value
      : selectedPermission.value
        ? [selectedPermission.value.key]
        : [];
    if (!keys.length) return;
    void navigator.clipboard?.writeText(keys.join("\n"));
    flash.value = "Permission keys copied.";
    window.setTimeout(() => {
      if (flash.value === "Permission keys copied.") flash.value = null;
    }, 2500);
  }
  observe([q, groupFilter], () => {
    permissionPage.value = 1;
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

    try {
      const tasks: Promise<void>[] = [
        listPermissionGroups().then((items) => {
          groups.value = items;
        }),
        listRoles({ per_page: 100, sort: "name" }).then((result) => {
          roles.value = result.items;
        }),
      ];
      if (canViewUsers.value) {
        tasks.push(
          listUsers({ per_page: 1 }).then((result) => {
            usersTotal.value = result.meta.total;
          }),
        );
      }
      await Promise.all(tasks);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) forbidden.value = true;
      else error.value = err instanceof ApiClientError ? err.message : "Unable to load permissions.";
    } finally {
      loading.value = false;
    }
  }
  mount(load);
  const bindings = {
    CATEGORY_ICONS,
    canViewRoles,
    canViewUsers,
    groups,
    roles,
    usersTotal,
    loading,
    error,
    flash,
    forbidden,
    q,
    groupFilter,
    selectedPermissionKey,
    permissionPage,
    selectedPermissionKeys,
    permissionCategories,
    filteredGroups,
    flatPermissions,
    selectedPermission,
    permissionPageSize,
    permissionPageCount,
    visiblePermissions,
    permissionPageWindow,
    showPermissionEllipsis,
    allVisiblePermissionsSelected,
    assignedRolesForSelected,
  };
  return ($slots) => {
    const {
      CATEGORY_ICONS,
      canViewRoles,
      canViewUsers,
      groups,
      roles,
      usersTotal,
      loading,
      error,
      flash,
      forbidden,
      q,
      groupFilter,
      selectedPermissionKey,
      permissionPage,
      selectedPermissionKeys,
      permissionCategories,
      filteredGroups,
      flatPermissions,
      selectedPermission,
      permissionPageSize,
      permissionPageCount,
      visiblePermissions,
      permissionPageWindow,
      showPermissionEllipsis,
      allVisiblePermissionsSelected,
      assignedRolesForSelected,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Permissions" />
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
                    <ShieldCheck className="size-[22px]" />
                  </span>
                  <div>
                    <h1 className="text-[22px] font-extrabold tracking-tight">Permissions</h1>
                    <p className="text-[14px]">Control what users and roles can do across your website.</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    className="inline-flex h-11 flex-row items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border border-[#5716cf] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px] font-semibold leading-none text-white shadow-none transition-colors hover:from-[#9748f5] hover:to-[#7125e4] active:from-[#7426dc] active:to-[#5714c7] focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
                    onClick={notifyRegistryOnly}
                  >
                    <Plus className="size-[18px] shrink-0" />
                    <span className="whitespace-nowrap">Add Permission</span>
                  </Button>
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
                  className="flex h-[38px] items-center gap-2 rounded-[10px] px-4 text-[14px] font-semibold"
                >
                  Roles
                  <span className="rounded-full bg-[#f0eef5] px-2 py-0.5 text-[11px]">{roles.length}</span>
                </Link>
                <Link
                  href={adminUrl("/access/permissions")}
                  className="flex h-[38px] items-center rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[14px] font-semibold text-white"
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
              {flash ? (
                <p className="rounded-lg border border-violet-200 bg-violet-50 p-3 text-sm text-violet-800">
                  {flash}
                </p>
              ) : null}
              {forbidden ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100">
                  {" You do not have permission to view the permission registry. "}
                </div>
              ) : loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-48 w-full" />
                </div>
              ) : (
                <>
                  {error ? <p className="text-sm text-destructive">{error}</p> : null}
                  <div className="grid items-stretch gap-3 xl:grid-cols-[270px_minmax(500px,1fr)_350px]">
                    <aside className="rounded-[13px] border border-[#e2dff0] bg-white p-3 xl:sticky xl:top-[74px] xl:h-[calc(100vh-90px)] xl:overflow-y-auto">
                      <h2 className="mb-3 text-[16px] font-extrabold">Permission Groups</h2>
                      <div className="space-y-1">
                        {each(permissionCategories, (item, __index) => (
                          <button
                            key={item.key}
                            className={cx(
                              "flex h-[42px] w-full items-center gap-3 rounded-[9px] px-2.5 text-left text-[13px] font-semibold",
                              cx(
                                groupFilter === item.key
                                  ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                                  : "hover:bg-[#f8f5ff]",
                              ),
                            )}
                            onClick={($event: any) => {
                              bindings.groupFilter.value = item.key;
                            }}
                          >
                            <Dynamic as={item.icon} className="size-[18px]" />
                            <span>{item.name}</span>
                            <span
                              className={cx(
                                "ml-auto rounded-full px-2 py-0.5 text-[10px]",
                                cx(groupFilter === item.key ? "bg-white/20" : "bg-[#f0eef6] text-[#4f4d62]"),
                              )}
                            >
                              {item.count}
                            </span>
                          </button>
                        ))}
                      </div>
                    </aside>
                    <section className="flex min-w-0 flex-col overflow-hidden rounded-[13px] border border-[#e2dff0] bg-white">
                      <div className="flex flex-wrap items-center gap-3 border-b border-[#ebe8f2] p-3">
                        <div className="mr-auto">
                          <h2 className="text-[17px] font-extrabold">All Permissions</h2>
                          <p className="text-[12px]">Manage all available permissions in the system.</p>
                        </div>
                        <label className="relative">
                          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                          <input
                            value={q ?? ""}
                            onChange={($event: any) => {
                              bindings.q.value = $event.target.value;
                            }}
                            className="h-9 w-[220px] rounded-[9px] border border-[#d8d4e8] bg-white pl-9 pr-2 text-[12px] outline-none focus:ring-2 focus:ring-violet-300"
                            placeholder="Search permissions..."
                            aria-label="Search permissions"
                          />
                        </label>
                      </div>
                      {!flatPermissions.length ? (
                        <div className="p-8 text-center text-sm text-[#6d6a80]">
                          No permissions match your filters.
                        </div>
                      ) : (
                        <div className="min-h-[470px] overflow-auto px-2.5 pt-2">
                          <table className="w-full min-w-[540px] text-left text-[11px]">
                            <thead className="bg-[#f4f2fa] font-bold">
                              <tr>
                                <th className="w-10 rounded-l-lg px-3 py-2">
                                  <Checkbox
                                    checked={allVisiblePermissionsSelected}
                                    aria-label="Select visible permissions"
                                    onUpdateChecked={toggleVisiblePermissions}
                                  />
                                </th>
                                <th className="px-3 py-2">Permission ↕</th>
                                <th className="px-3 py-2">Description</th>
                                <th className="rounded-r-lg px-3 py-2">Type ↕</th>
                              </tr>
                            </thead>
                            <tbody>
                              {each(visiblePermissions, (permission, __index) => (
                                <tr
                                  key={permission.key}
                                  className={cx(
                                    "cursor-pointer border-b border-[#e9e5f2] hover:bg-[#fbf9ff]",
                                    cx(selectedPermissionKey === permission.key ? "bg-[#f7f2ff]" : ""),
                                  )}
                                  onClick={($event: any) => {
                                    bindings.selectedPermissionKey.value = permission.key;
                                  }}
                                >
                                  <td
                                    className="px-3 py-1.5"
                                    onClick={($event: any) => {
                                      $event.stopPropagation();
                                    }}
                                  >
                                    <Checkbox
                                      checked={selectedPermissionKeys.includes(permission.key)}
                                      aria-label={`Select ${permission.key}`}
                                      onUpdateChecked={(value: boolean) => togglePermission(permission.key, value)}
                                    />
                                  </td>
                                  <td className="px-3 py-1.5">
                                    <code className="rounded-full bg-[#efe5ff] px-2.5 py-1 font-bold text-violet-800">
                                      {permission.key}
                                    </code>
                                  </td>
                                  <td className="px-3 py-1.5">{permission.description || permission.name}</td>
                                  <td className="px-3 py-1.5">
                                    <span className="rounded-full bg-[#eee7ff] px-2.5 py-1 text-violet-800">
                                      {"▤ "}
                                      {permission.groupName}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      <footer className="mt-auto flex flex-wrap items-center gap-3 border-t border-[#ebe8f2] px-3 py-3 text-[11px]">
                        <label className="flex items-center gap-2">
                          <Checkbox
                            checked={allVisiblePermissionsSelected}
                            onUpdateChecked={toggleVisiblePermissions}
                          />
                          {selectedPermissionKeys.length}
                          {" selected"}
                        </label>
                        <Button
                          variant="outline"
                          className="h-9 rounded-[8px] text-[11px]"
                          disabled={!selectedPermissionKeys.length}
                          asChild
                        >
                          <Link href={adminUrl("/access/roles")}>
                            {"Assign to Role "}
                            <ChevronDown className="size-3" />
                          </Link>
                        </Button>
                        <Button
                          variant="outline"
                          className="h-9 rounded-[8px] text-[11px]"
                          disabled={!selectedPermissionKeys.length}
                          asChild
                        >
                          <Link href={adminUrl("/access/roles")}>
                            {"Remove from Role "}
                            <ChevronDown className="size-3" />
                          </Link>
                        </Button>
                        <span className="ml-auto whitespace-nowrap">
                          {"Showing "}
                          {flatPermissions.length ? (permissionPage - 1) * permissionPageSize + 1 : 0}–
                          {Math.min(permissionPage * permissionPageSize, flatPermissions.length)}
                          {" of "}
                          {flatPermissions.length}
                        </span>
                        <div className="flex h-[36px] items-center rounded-[10px] border border-[#d9d5e7]/75 bg-white px-1">
                          <button
                            className="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40"
                            disabled={permissionPage <= 1}
                            aria-label="Previous permission page"
                            onClick={($event: any) => {
                              bindings.permissionPage.value = Math.max(1, permissionPage - 1);
                            }}
                          >
                            <ChevronLeft className="size-4" />
                          </button>
                          {each(permissionPageWindow, (number, __index) => (
                            <button
                              key={number}
                              className={cx(
                                "size-8 rounded-md text-[11px]",
                                cx(
                                  permissionPage === number
                                    ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] font-semibold text-white"
                                    : "hover:bg-[#f2eaff]",
                                ),
                              )}
                              onClick={($event: any) => {
                                bindings.permissionPage.value = number;
                              }}
                            >
                              {number}
                            </button>
                          ))}
                          {showPermissionEllipsis ? <span className="px-1">…</span> : null}
                          {showPermissionEllipsis ? (
                            <button
                              type="button"
                              className="size-8 rounded-md text-[11px] hover:bg-[#f2eaff]"
                              onClick={($event: any) => {
                                bindings.permissionPage.value = permissionPageCount;
                              }}
                            >
                              {permissionPageCount}
                            </button>
                          ) : null}
                          <button
                            className="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40"
                            disabled={permissionPage >= permissionPageCount}
                            aria-label="Next permission page"
                            onClick={($event: any) => {
                              bindings.permissionPage.value = Math.min(permissionPageCount, permissionPage + 1);
                            }}
                          >
                            <ChevronRight className="size-4" />
                          </button>
                        </div>
                      </footer>
                    </section>
                    <aside className="space-y-3">
                      <section className="min-h-[190px] rounded-[13px] border border-[#e2dff0] bg-white p-3.5">
                        <h2 className="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                          <span className="flex size-9 items-center justify-center rounded-[9px] bg-[#f0e6ff] text-violet-700">
                            <ShieldCheck className="size-5" />
                          </span>
                          Permission Details
                        </h2>
                        {selectedPermission ? (
                          <div className="space-y-3 text-[12px]">
                            <div>
                              <span className="text-[#66637a]">Permission</span>
                              <p className="mt-1">
                                <code className="rounded-full bg-[#efe5ff] px-2.5 py-1 font-bold text-violet-800">
                                  {selectedPermission.key}
                                </code>
                              </p>
                            </div>
                            <div>
                              <span className="text-[#66637a]">Description</span>
                              <p className="mt-1 font-medium">
                                {selectedPermission.description || selectedPermission.name}
                              </p>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#66637a]">Group</span>
                              <b>{selectedPermission.groupName}</b>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#66637a]">Assigned Roles</span>
                              <b>
                                {assignedRolesForSelected.length}
                                {" role"}
                                {assignedRolesForSelected.length === 1 ? "" : "s"}
                              </b>
                            </div>
                            {assignedRolesForSelected.length ? (
                              <ul className="space-y-1 rounded-[9px] bg-[#faf8ff] p-2">
                                {each(assignedRolesForSelected, (role, __index) => (
                                  <li key={role.id}>
                                    <Link
                                      href={adminUrl("/access/roles")}
                                      className="text-violet-800 hover:underline"
                                    >
                                      {role.name}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                          </div>
                        ) : (
                          <div className="flex min-h-[120px] flex-col items-center justify-center text-center text-[12px] text-[#55516d]">
                            <span className="mb-2 flex size-[62px] items-center justify-center rounded-[14px] bg-[#eee7ff] text-violet-700">
                              <ShieldCheck className="size-8" />
                            </span>
                            Select a permission from the list to view its details, usage, and assigned roles.
                          </div>
                        )}
                      </section>
                      <section className="rounded-[13px] border border-[#e2dff0] bg-white p-3.5">
                        <h2 className="mb-2 flex items-center gap-2 text-[16px] font-extrabold">
                          <span className="flex size-9 items-center justify-center rounded-[9px] bg-[#f0e6ff] text-violet-700">
                            <Zap className="size-5" />
                          </span>
                          Quick Actions
                        </h2>
                        <div className="divide-y divide-[#efedf3]">
                          <button
                            type="button"
                            className="flex h-[39px] w-full items-center gap-3 text-left text-[12px]"
                            onClick={notifyRegistryOnly}
                          >
                            <Plus className="size-[18px] text-violet-700" />
                            Create Permission
                            <ChevronRight className="ml-auto size-4" />
                          </button>
                          <Link
                            href={adminUrl("/access/roles")}
                            className="flex h-[39px] w-full items-center gap-3 text-left text-[12px]"
                          >
                            <UserPlus className="size-[18px] text-violet-700" />
                            Assign Permissions to Role
                            <ChevronRight className="ml-auto size-4" />
                          </Link>
                          <button
                            type="button"
                            className="flex h-[39px] w-full items-center gap-3 text-left text-[12px]"
                            onClick={copySelectedPermissions}
                          >
                            <Copy className="size-[18px] text-violet-700" />
                            Copy Permissions
                            <ChevronRight className="ml-auto size-4" />
                          </button>
                          <Link
                            href={adminUrl("/access/roles")}
                            className="flex h-[39px] w-full items-center gap-3 text-left text-[12px]"
                          >
                            <ShieldCheck className="size-[18px] text-violet-700" />
                            Reset to Defaults
                            <ChevronRight className="ml-auto size-4" />
                          </Link>
                        </div>
                      </section>
                      <section className="rounded-[13px] border border-[#e2dff0] bg-white p-3">
                        <div className="rounded-[9px] bg-[#f0e7ff] p-3">
                          <h2 className="mb-1 flex items-center gap-2 text-[15px] font-extrabold">
                            <Zap className="size-5 text-violet-700" />
                            About Permissions
                          </h2>
                          <p className="text-[12px] leading-5">
                            Permissions define specific actions users can perform in Branble CMS. They are grouped
                            by feature areas and can be assigned to roles.
                          </p>
                          <Link
                            href={adminUrl("/access/roles")}
                            className="mt-2 inline-flex items-center gap-1 text-[12px] font-bold text-violet-800 underline"
                          >
                            Learn more about permissions ↗
                          </Link>
                        </div>
                      </section>
                    </aside>
                  </div>
                </>
              )}
            </main>
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Index;
