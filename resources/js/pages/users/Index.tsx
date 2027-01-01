import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import { ConfirmDialog } from "@/components/controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/controls";
import { Select, type SelectOption } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import { listAccessControlAudits, listRoles } from "@/lib/identity-api";
import { activateUser, deactivateUser, listUsers } from "@/lib/users-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { AccessLogItem, AccessLogSummary, DirectoryUser, RoleItem, UserRoleSummary } from "@/types/identity";
import { Head, Link } from "@inertiajs/react";

import {
  Activity,
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronLeft,
  ChevronRight,
  Crown,
  EllipsisVertical,
  ExternalLink,
  FilePenLine,
  FileText,
  Grid2X2,
  Layers3,
  List,
  LockKeyhole,
  Filter,
  Pencil,
  Plus,
  Search,
  Shield,
  User,
  UserPlus,
  UsersRound,
  Zap,
} from "lucide-react";
import { derived, mount, field, observe } from "@/model";

const Index = screen(function IndexController(ctx) {
  type UserRow = {
    id: string;
    name: string;
    email: string;
    roles?: UserRoleSummary[];
    roleName: string;
    roleKey: string;
    is_active: boolean;
    created_at: string | null;
    lastLogin: string;
  };
  type ConfirmAction = {
    kind: "activate" | "deactivate" | "bulk-activate" | "bulk-deactivate";
    title: string;
    description: string;
    variant: "default" | "destructive";
    confirmLabel: string;
    rows: UserRow[];
  };
  const ROLE_ICONS: Record<string, typeof Crown> = {
    administrator: Crown,
    editor: FilePenLine,
    author: Pencil,
    contributor: UsersRound,
    subscriber: User,
    custom: Plus,
  };
  const {
    canViewUsers,
    canCreateUsers,
    canUpdateUsers,
    canActivateUsers,
    canDeactivateUsers,
    canViewRoles,
    canCreateRoles,
    canViewAccessNav,
    canManageUserRoles,
  } = useCmsPermissions();
  const items = field<DirectoryUser[]>([]);
  const roles = field<RoleItem[]>([]);
  const loading = field(true);
  const logsLoading = field(false);
  const forbidden = field(false);
  const error = field("");
  const flash = field("");
  const acting = field(false);
  const actingId = field<string | null>(null);
  const q = field("");
  const role = field("");
  const status = field("");
  const page = field(1);
  const perPage = field(10);
  const meta = field({ page: 1, per_page: 10, total: 0, total_pages: 1 });
  const activeTab = field<"users" | "logs">("users");
  const logQuery = field("");
  const logResult = field("");
  const logPage = field(1);
  const logPerPage = 10;
  const accessLogs = field<AccessLogItem[]>([]);
  const logMeta = field({ page: 1, per_page: 10, total: 0, total_pages: 1 });
  const logSummary = field<AccessLogSummary>({ total: 0, successful: 0, failed: 0, unique_users: 0 });
  const selectedLogIndex = field(0);
  const selectedLogKeys = field<string[]>([]);
  const viewMode = field<"list" | "grid">("list");
  const selected = field<string[]>([]);
  const bulkAction = field("");
  const confirmOpen = field(false);
  const confirmAction = field<ConfirmAction | null>(null);
  let searchTimer: ReturnType<typeof setTimeout> | null = null;
  const tableRows = derived<UserRow[]>(() =>
    items.value.map((item) => {
      const firstRole = item.roles?.[0];
      return {
        ...item,
        roleName: firstRole?.name ?? "Subscriber",
        roleKey: firstRole?.key ?? "subscriber",
        lastLogin: "—",
      };
    }),
  );
  const roleOverview = derived(() => {
    const list = roles.value.length
      ? roles.value
      : [
          {
            id: "administrator",
            key: "administrator",
            name: "Administrator",
            description: null,
            is_system: true,
            users_count: 0,
            created_at: null,
            updated_at: null,
          },
          {
            id: "editor",
            key: "editor",
            name: "Editor",
            description: null,
            is_system: true,
            users_count: 0,
            created_at: null,
            updated_at: null,
          },
          {
            id: "author",
            key: "author",
            name: "Author",
            description: null,
            is_system: true,
            users_count: 0,
            created_at: null,
            updated_at: null,
          },
          {
            id: "contributor",
            key: "contributor",
            name: "Contributor",
            description: null,
            is_system: true,
            users_count: 0,
            created_at: null,
            updated_at: null,
          },
          {
            id: "subscriber",
            key: "subscriber",
            name: "Subscriber",
            description: null,
            is_system: true,
            users_count: 0,
            created_at: null,
            updated_at: null,
          },
        ];
    return list
      .map((item) => ({
        ...item,
        count: item.users_count ?? 0,
        icon: ROLE_ICONS[item.key] ?? Shield,
      }))
      .slice(0, 6);
  });
  const shownCount = derived(() => meta.value.total);
  const from = derived(() => (shownCount.value === 0 ? 0 : (page.value - 1) * perPage.value + 1));
  const to = derived(() => Math.min(page.value * perPage.value, shownCount.value));
  const totalPages = derived(() => Math.max(1, meta.value.total_pages || 1));
  const pageWindow = derived(() => {
    const total = totalPages.value;
    const size = 5;
    if (total <= size) return Array.from({ length: total }, (_, index) => index + 1);
    const half = Math.floor(size / 2);
    let start = Math.max(1, page.value - half);
    let end = start + size - 1;
    if (end > total) {
      end = total;
      start = Math.max(1, end - size + 1);
    }
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  });
  const showPageEllipsis = derived(
    () => totalPages.value > 5 && (pageWindow.value.at(-1) ?? 0) < totalPages.value,
  );
  const logFrom = derived(() => (logMeta.value.total === 0 ? 0 : (logPage.value - 1) * logPerPage + 1));
  const logTo = derived(() => Math.min(logPage.value * logPerPage, logMeta.value.total));
  const logTotalPages = derived(() => Math.max(1, logMeta.value.total_pages || 1));
  const logPageWindow = derived(() => {
    const total = logTotalPages.value;
    const size = 5;
    if (total <= size) return Array.from({ length: total }, (_, index) => index + 1);
    const half = Math.floor(size / 2);
    let start = Math.max(1, logPage.value - half);
    let end = start + size - 1;
    if (end > total) {
      end = total;
      start = Math.max(1, end - size + 1);
    }
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  });
  const showLogPageEllipsis = derived(
    () => logTotalPages.value > 5 && (logPageWindow.value.at(-1) ?? 0) < logTotalPages.value,
  );
  const selectedLog = derived(() => accessLogs.value[selectedLogIndex.value] ?? accessLogs.value[0] ?? null);
  const headerChecked = derived(() => {
    if (tableRows.value.length === 0 || selected.value.length === 0) return false;
    if (selected.value.length === tableRows.value.length) return true;
    return "indeterminate" as const;
  });
  const logHeaderChecked = derived(() => {
    if (accessLogs.value.length === 0 || selectedLogKeys.value.length === 0) return false;
    if (selectedLogKeys.value.length === accessLogs.value.length) return true;
    return "indeterminate" as const;
  });
  const roleSelectOptions = derived<SelectOption[]>(() => [
    { value: "", label: "All Roles" },
    ...roles.value.map((item) => ({ value: item.key, label: item.name })),
  ]);
  const statusSelectOptions = derived<SelectOption[]>(() => [
    { value: "", label: "All Statuses" },
    { value: "active", label: "Active" },
    { value: "inactive", label: "Inactive" },
  ]);
  const bulkSelectOptions = derived<SelectOption[]>(() => [
    { value: "", label: "Bulk Actions" },
    { value: "activate", label: "Activate selected" },
    { value: "deactivate", label: "Deactivate selected" },
    { value: "export", label: "Export selected" },
  ]);
  const perPageSelectOptions = derived<SelectOption[]>(() => [
    { value: 6, label: "6 per page" },
    { value: 10, label: "10 per page" },
    { value: 20, label: "20 per page" },
    { value: 50, label: "50 per page" },
  ]);
  const logResultOptions = derived<SelectOption[]>(() => [
    { value: "", label: "All Status" },
    { value: "success", label: "Success" },
    { value: "failed", label: "Failed" },
  ]);
  function formatDate(value: string | null): string {
    if (!value) return "—";
    return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(
      new Date(value),
    );
  }
  function formatDateTime(value: string | null): string {
    if (!value) return "—";
    return new Intl.DateTimeFormat("en", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(value));
  }
  function roleIcon(key: string) {
    return ROLE_ICONS[key] ?? User;
  }
  function logKey(log: AccessLogItem) {
    return log.id;
  }
  async function load() {
    if (!canViewUsers.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = "";
    try {
      const result = await listUsers({
        page: page.value,
        per_page: perPage.value,
        q: q.value || undefined,
        role: role.value || undefined,
        status: (status.value as "active" | "inactive" | "") || undefined,
        sort: "name",
      });
      items.value = result.items;
      meta.value = result.meta;
      forbidden.value = false;
      selected.value = selected.value.filter((id) => result.items.some((item) => item.id === id));
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) forbidden.value = true;
      else error.value = err instanceof ApiClientError ? err.message : "Unable to load users.";
    } finally {
      loading.value = false;
    }
  }
  async function loadRoles() {
    try {
      const result = await listRoles({ per_page: 100, sort: "name" });
      roles.value = result.items;
    } catch {
      // Overview still renders with empty counts when access is restricted.
    }
  }
  async function loadLogs() {
    logsLoading.value = true;
    try {
      const result = await listAccessControlAudits({
        page: logPage.value,
        per_page: logPerPage,
        q: logQuery.value || undefined,
        result: (logResult.value as "success" | "failed" | "") || undefined,
      });
      accessLogs.value = result.items;
      logMeta.value = {
        page: result.meta.page,
        per_page: result.meta.per_page,
        total: result.meta.total,
        total_pages: result.meta.total_pages,
      };
      if (result.meta.summary) logSummary.value = result.meta.summary;
      if (selectedLogIndex.value >= result.items.length) selectedLogIndex.value = 0;
      selectedLogKeys.value = selectedLogKeys.value.filter((key) => result.items.some((item) => item.id === key));
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to load access logs.";
      accessLogs.value = [];
    } finally {
      logsLoading.value = false;
    }
  }
  function pageTo(next: number) {
    page.value = Math.min(Math.max(1, next), totalPages.value);
  }
  function logPageTo(next: number) {
    logPage.value = Math.min(Math.max(1, next), logTotalPages.value);
  }
  function onPerPageChange(value: string) {
    perPage.value = Number(value) || 10;
    page.value = 1;
    void load();
  }
  function onFilterChange() {
    page.value = 1;
    selected.value = [];
    void load();
  }
  function toggleSelected(id: string, checked: boolean | "indeterminate") {
    selected.value =
      checked === true ? [...new Set([...selected.value, id])] : selected.value.filter((item) => item !== id);
  }
  function selectAll(checked: boolean | "indeterminate") {
    selected.value = checked === true ? tableRows.value.map((row) => row.id) : [];
  }
  function toggleLogSelection(log: AccessLogItem, checked: boolean | "indeterminate") {
    selectedLogKeys.value =
      checked === true
        ? [...new Set([...selectedLogKeys.value, logKey(log)])]
        : selectedLogKeys.value.filter((key) => key !== logKey(log));
  }
  function toggleAllLogs(checked: boolean | "indeterminate") {
    selectedLogKeys.value = checked === true ? accessLogs.value.map(logKey) : [];
  }
  function requestToggleUser(row: UserRow) {
    if (row.is_active ? !canDeactivateUsers.value : !canActivateUsers.value) return;
    confirmAction.value = {
      kind: row.is_active ? "deactivate" : "activate",
      title: row.is_active ? "Deactivate user?" : "Activate user?",
      description: row.is_active
        ? `${row.name} will not be able to sign in until reactivated.`
        : `${row.name} will be able to sign in again.`,
      variant: row.is_active ? "destructive" : "default",
      confirmLabel: row.is_active ? "Deactivate" : "Activate",
      rows: [row],
    };
    confirmOpen.value = true;
  }
  function applyBulkAction() {
    if (!bulkAction.value) return;
    if (bulkAction.value === "export") {
      exportUsers(tableRows.value.filter((row) => selected.value.includes(row.id)));
      return;
    }
    if (!selected.value.length) return;
    const chosen = tableRows.value.filter((row) => selected.value.includes(row.id));
    if (bulkAction.value === "activate" && !canActivateUsers.value) return;
    if (bulkAction.value === "deactivate" && !canDeactivateUsers.value) return;
    confirmAction.value = {
      kind: bulkAction.value === "activate" ? "bulk-activate" : "bulk-deactivate",
      title: bulkAction.value === "activate" ? "Activate selected users?" : "Deactivate selected users?",
      description: `${bulkAction.value === "activate" ? "Activate" : "Deactivate"} ${chosen.length} selected account${chosen.length === 1 ? "" : "s"}?`,
      variant: bulkAction.value === "deactivate" ? "destructive" : "default",
      confirmLabel: bulkAction.value === "activate" ? "Activate" : "Deactivate",
      rows: chosen,
    };
    confirmOpen.value = true;
  }
  async function runConfirmedAction() {
    if (!confirmAction.value) return;
    acting.value = true;
    error.value = "";
    try {
      for (const row of confirmAction.value.rows) {
        actingId.value = row.id;
        if (confirmAction.value.kind === "activate" || confirmAction.value.kind === "bulk-activate") {
          await activateUser(row.id);
        } else {
          await deactivateUser(row.id);
        }
      }
      selected.value = [];
      bulkAction.value = "";
      confirmOpen.value = false;
      confirmAction.value = null;
      await load();
      flash.value = "User status updated.";
      toast.success(flash.value);
      window.setTimeout(() => (flash.value = ""), 3000);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to update account status.";
      notifyApiError(err, { fallback: "Unable to update account status.", dedupeKey: "users-status" });
    } finally {
      acting.value = false;
      actingId.value = null;
    }
  }
  function exportUsers(users: UserRow[] = tableRows.value) {
    const rows = users.map(
      (row) =>
        `${JSON.stringify(row.name)},${JSON.stringify(row.email)},${JSON.stringify(row.roleName)},${row.is_active ? "Active" : "Inactive"},${JSON.stringify(row.lastLogin)}`,
    );
    const csv = ["Name,Email,Role,Status,Last Login", ...rows].join("\n");
    const href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = "branble-users.csv";
    anchor.click();
    URL.revokeObjectURL(href);
  }
  function exportLogs() {
    const rows = accessLogs.value.map(
      (log) =>
        `${JSON.stringify(log.date)},${JSON.stringify(log.name)},${JSON.stringify(log.action)},${JSON.stringify(log.resource)},${JSON.stringify(log.ip)},${JSON.stringify(log.result)}`,
    );
    const csv = ["Time,User,Action,Resource,IP,Status", ...rows].join("\n");
    const href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = "branble-access-logs.csv";
    anchor.click();
    URL.revokeObjectURL(href);
  }
  function importUsers() {
    flash.value = "User import is not available yet.";
    toast.info(flash.value);
    window.setTimeout(() => (flash.value = ""), 3500);
  }
  function applyLogFilters() {
    logPage.value = 1;
    void loadLogs();
  }
  function resetLogFilters() {
    logResult.value = "";
    logQuery.value = "";
    logPage.value = 1;
    void loadLogs();
  }
  function selectedLogDetails(): string {
    const details = selectedLog.value?.details;
    if (!details || !Object.keys(details).length) return '{\n  "message": "No additional details"\n}';
    return JSON.stringify(details, null, 2);
  }
  observe(q, () => {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      page.value = 1;
      selected.value = [];
      void load();
    }, 300);
  });
  observe([role, status], onFilterChange);
  observe(page, () => void load());
  observe(logPage, () => void loadLogs());
  observe(activeTab, (tab) => {
    if (tab === "logs") void loadLogs();
  });
  mount(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "logs") activeTab.value = "logs";
    const roleParam = params.get("role");
    if (roleParam) role.value = roleParam;
    void load();
    void loadRoles();
    if (activeTab.value === "logs") void loadLogs();
  });
  const bindings = {
    ROLE_ICONS,
    canViewUsers,
    canCreateUsers,
    canUpdateUsers,
    canActivateUsers,
    canDeactivateUsers,
    canViewRoles,
    canCreateRoles,
    canViewAccessNav,
    canManageUserRoles,
    items,
    roles,
    loading,
    logsLoading,
    forbidden,
    error,
    flash,
    acting,
    actingId,
    q,
    role,
    status,
    page,
    perPage,
    meta,
    activeTab,
    logQuery,
    logResult,
    logPage,
    logPerPage,
    accessLogs,
    logMeta,
    logSummary,
    selectedLogIndex,
    selectedLogKeys,
    viewMode,
    selected,
    bulkAction,
    confirmOpen,
    confirmAction,
    searchTimer,
    tableRows,
    roleOverview,
    shownCount,
    from,
    to,
    totalPages,
    pageWindow,
    showPageEllipsis,
    logFrom,
    logTo,
    logTotalPages,
    logPageWindow,
    showLogPageEllipsis,
    selectedLog,
    headerChecked,
    logHeaderChecked,
    roleSelectOptions,
    statusSelectOptions,
    bulkSelectOptions,
    perPageSelectOptions,
    logResultOptions,
  };
  return ($slots) => {
    const {
      ROLE_ICONS,
      canViewUsers,
      canCreateUsers,
      canUpdateUsers,
      canActivateUsers,
      canDeactivateUsers,
      canViewRoles,
      canCreateRoles,
      canViewAccessNav,
      canManageUserRoles,
      items,
      roles,
      loading,
      logsLoading,
      forbidden,
      error,
      flash,
      acting,
      actingId,
      q,
      role,
      status,
      page,
      perPage,
      meta,
      activeTab,
      logQuery,
      logResult,
      logPage,
      logPerPage,
      accessLogs,
      logMeta,
      logSummary,
      selectedLogIndex,
      selectedLogKeys,
      viewMode,
      selected,
      bulkAction,
      confirmOpen,
      confirmAction,
      searchTimer,
      tableRows,
      roleOverview,
      shownCount,
      from,
      to,
      totalPages,
      pageWindow,
      showPageEllipsis,
      logFrom,
      logTo,
      logTotalPages,
      logPageWindow,
      showLogPageEllipsis,
      selectedLog,
      headerChecked,
      logHeaderChecked,
      roleSelectOptions,
      statusSelectOptions,
      bulkSelectOptions,
      perPageSelectOptions,
      logResultOptions,
    } = viewValues(bindings);
    return (
      <>
        <Head title={"Users & Roles"} />
        <AppLayout>
          <div className="users-roles-page min-h-full text-[#171626]">
            <main className="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-5 md:px-7">
              <section className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700">
                    <Dynamic as={activeTab === "logs" ? FileText : UsersRound} className="size-[22px]" />
                  </span>
                  <div>
                    <h1 className="text-[22px] font-extrabold leading-tight tracking-[-0.03em] text-[#101126]">
                      {activeTab === "logs" ? "Access Logs" : "Users & Roles"}
                    </h1>
                    <p className="mt-1 text-[15px] text-[#25243e]">
                      {activeTab === "logs"
                        ? "Track user activities, access events, and security-related actions across your website."
                        : "Manage website users, roles and permissions. Control who can access your website and what they can do."}
                    </p>
                  </div>
                </div>
                {activeTab === "users" ? (
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white px-4 text-[13px]"
                      onClick={importUsers}
                    >
                      <ArrowDownToLine className="size-4" />
                      Import Users
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white px-4 text-[13px]"
                      onClick={($event: any) => {
                        exportUsers();
                      }}
                    >
                      <ArrowUpFromLine className="size-4" />
                      Export
                    </Button>
                    {canCreateUsers ? (
                      <Button
                        asChild
                        className="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                      >
                        <Link href={adminUrl("/users/create")}>
                          <Plus className="size-5" />
                          Add User
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      className="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white"
                      onClick={exportLogs}
                    >
                      <ArrowUpFromLine className="size-4" />
                      Export Logs
                    </Button>
                    <Button
                      variant="outline"
                      className="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white"
                      asChild
                    >
                      <Link href={adminUrl("/activity")}>
                        <LockKeyhole className="size-4" />
                        Retention Settings
                      </Link>
                    </Button>
                  </div>
                )}
              </section>
              {forbidden ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
                  You do not have permission to view users.
                </div>
              ) : null}
              {error ? (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                  {error}
                </div>
              ) : null}
              {flash ? (
                <div className="rounded-lg border border-violet-200 bg-violet-50 px-4 py-2.5 text-sm text-violet-800">
                  {flash}
                </div>
              ) : null}
              <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_370px]">
                <section className="min-w-0">
                  <nav className="mb-5 flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-[13px] border border-[#e3dfec]/80 bg-white/80 p-1">
                    <button
                      className={cx(
                        "flex h-[38px] shrink-0 items-center gap-2 rounded-[10px] px-4 text-[14px] font-semibold",
                        cx(
                          activeTab === "users"
                            ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                            : "text-[#17172b] hover:bg-violet-50",
                        ),
                      )}
                      onClick={($event: any) => {
                        bindings.activeTab.value = "users";
                      }}
                    >
                      Users
                      <span
                        className={cx(
                          "rounded-full px-2 py-0.5 text-[11px]",
                          cx(activeTab === "users" ? "bg-white/20" : "bg-[#f0eef5] text-[#333146]"),
                        )}
                      >
                        {meta.total}
                      </span>
                    </button>
                    <Link
                      href={adminUrl("/access/roles")}
                      className="flex h-[38px] shrink-0 items-center gap-2 rounded-[10px] px-4 text-[14px] font-semibold text-[#17172b] hover:bg-violet-50"
                    >
                      Roles
                      <span className="rounded-full bg-[#f0eef5] px-2 py-0.5 text-[11px] text-[#333146]">
                        {roles.length || 0}
                      </span>
                    </Link>
                    <Link
                      href={adminUrl("/access/permissions")}
                      className="flex h-[38px] shrink-0 items-center rounded-[10px] px-4 text-[14px] font-semibold text-[#17172b] hover:bg-violet-50"
                    >
                      Permissions
                    </Link>
                    <button
                      className={cx(
                        "flex h-[38px] shrink-0 items-center rounded-[10px] px-4 text-[14px] font-semibold",
                        cx(
                          activeTab === "logs"
                            ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                            : "text-[#17172b] hover:bg-violet-50",
                        ),
                      )}
                      onClick={($event: any) => {
                        bindings.activeTab.value = "logs";
                      }}
                    >
                      Access Logs
                    </button>
                  </nav>
                  {activeTab === "users" ? (
                    <>
                      <div className="mb-4 flex flex-wrap items-center gap-3">
                        <label className="relative min-w-[210px] max-w-[340px] flex-1">
                          <Search className="absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-[#17172b]" />
                          <input
                            value={q ?? ""}
                            onChange={($event: any) => {
                              bindings.q.value = $event.target.value;
                            }}
                            placeholder="Search users..."
                            aria-label="Search users"
                            className="h-[42px] w-full rounded-[10px] border border-[#d9d5e7]/80 bg-white pl-11 pr-3 text-[13px] text-[#17172b] outline-none placeholder:text-slate-500 focus:ring-2 focus:ring-violet-300"
                          />
                        </label>
                        <Select
                          modelValue={role}
                          onUpdateModelValue={($value: any) => {
                            bindings.role.value = $value;
                          }}
                          options={roleSelectOptions}
                          placeholder="All Roles"
                          aria-label="Filter by role"
                          className="min-w-[170px]"
                        />
                        <Select
                          modelValue={status}
                          onUpdateModelValue={($value: any) => {
                            bindings.status.value = $value;
                          }}
                          options={statusSelectOptions}
                          placeholder="All Statuses"
                          aria-label="Filter by status"
                          className="min-w-[170px]"
                        />
                        <div className="ml-auto flex h-[42px] items-center gap-1 rounded-[10px] border border-[#d9d5e7]/80 bg-white p-0.5">
                          <button
                            aria-label="Grid view"
                            className={cx(
                              "flex size-[36px] items-center justify-center rounded-[8px]",
                              cx(
                                viewMode === "grid"
                                  ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                                  : "text-slate-700",
                              ),
                            )}
                            onClick={($event: any) => {
                              bindings.viewMode.value = "grid";
                            }}
                          >
                            <Grid2X2 className="size-[18px]" />
                          </button>
                          <button
                            aria-label="List view"
                            className={cx(
                              "flex size-[36px] items-center justify-center rounded-[8px]",
                              cx(
                                viewMode === "list"
                                  ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                                  : "text-slate-700",
                              ),
                            )}
                            onClick={($event: any) => {
                              bindings.viewMode.value = "list";
                            }}
                          >
                            <List className="size-[19px]" />
                          </button>
                        </div>
                      </div>
                      {loading ? (
                        <div className="space-y-3">
                          {each(5, (i, __index) => (
                            <div key={i} className="h-16 animate-pulse rounded-xl bg-white" />
                          ))}
                        </div>
                      ) : viewMode === "grid" ? (
                        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                          {each(tableRows, (row, __index) => (
                            <article
                              key={row.id}
                              className="rounded-[13px] border border-[#e2dfeb]/80 bg-white p-4"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex min-w-0 items-center gap-3">
                                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#eee7fa] text-sm font-bold text-[#6530a5]">
                                    {row.name
                                      .split(" ")
                                      .map((part) => part[0])
                                      .slice(0, 2)
                                      .join("")}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="truncate text-[14px] font-bold">{row.name}</p>
                                    <p className="truncate text-[12px] text-[#55536a]">{row.email}</p>
                                  </div>
                                </div>
                                <Checkbox
                                  size="sm"
                                  checked={selected.includes(row.id)}
                                  aria-label={`Select ${row.name}`}
                                  onUpdateChecked={(value: boolean) => toggleSelected(row.id, value)}
                                />
                              </div>
                              <div className="mt-4 flex items-center justify-between">
                                <span className="rounded-full bg-[#f2e8ff] px-2.5 py-1 text-[11px] font-semibold text-violet-800">
                                  {row.roleName}
                                </span>
                                <span
                                  className={cx(
                                    "rounded-full px-2.5 py-1 text-[11px] font-semibold",
                                    cx(
                                      row.is_active
                                        ? "bg-[#e2f7e9] text-[#12652d]"
                                        : "bg-[#efedf5] text-[#555267]",
                                    ),
                                  )}
                                >
                                  {row.is_active ? "Active" : "Inactive"}
                                </span>
                              </div>
                            </article>
                          ))}
                          {!tableRows.length ? (
                            <div className="col-span-full rounded-[13px] border border-dashed border-[#e2dfeb] bg-white p-10 text-center text-sm text-slate-500">
                              No users match these filters.
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-[13px] border border-[#e2dfeb]/80 bg-white">
                          <table className="w-full min-w-[900px] table-fixed text-left text-[13px]">
                            <colgroup>
                              <col className="w-12" />
                              <col className="w-[29%]" />
                              <col className="w-[17%]" />
                              <col className="w-[12%]" />
                              <col className="w-[17%]" />
                              <col className="w-[12%]" />
                              <col className="w-16" />
                            </colgroup>
                            <thead className="h-[45px] border-b border-[#e8e5ef] bg-[#fcfbfe] text-[12px] font-semibold text-[#17172b]">
                              <tr>
                                <th className="px-4">
                                  <Checkbox
                                    checked={headerChecked}
                                    aria-label="Select all users"
                                    onUpdateChecked={selectAll}
                                  />
                                </th>
                                <th className="px-3">User</th>
                                <th className="px-3">Role</th>
                                <th className="px-3">Status</th>
                                <th className="px-3">Last Login</th>
                                <th className="px-3">Joined</th>
                                <th className="px-3 text-center">Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {each(tableRows, (row, index) => (
                                <tr
                                  key={row.id}
                                  className="h-[70px] border-b border-[#ebe9f1]/80 last:border-0 hover:bg-[#fcfbfe]"
                                >
                                  <td className="px-4">
                                    <Checkbox
                                      checked={selected.includes(row.id)}
                                      aria-label={`Select ${row.name}`}
                                      onUpdateChecked={(value: boolean) => toggleSelected(row.id, value)}
                                    />
                                  </td>
                                  <td className="px-3">
                                    <div className="flex min-w-0 items-center gap-3">
                                      <span
                                        className={cx(
                                          "flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-white text-[12px] font-bold shadow-sm",
                                          cx(
                                            [
                                              "bg-[#ece7f7] text-[#573c78]",
                                              "bg-[#e8f2e9] text-[#376446]",
                                              "bg-[#e7eef8] text-[#365778]",
                                              "bg-[#f8e9e4] text-[#8a4d3f]",
                                              "bg-[#e9f1eb] text-[#4b6853]",
                                              "bg-[#f3e8ed] text-[#82536c]",
                                            ][index % 6],
                                          ),
                                        )}
                                      >
                                        {row.name
                                          .split(" ")
                                          .map((part) => part[0])
                                          .slice(0, 2)
                                          .join("")}
                                      </span>
                                      <div className="min-w-0">
                                        <Link
                                          href={adminUrl(`/users/${row.id}`)}
                                          className="block truncate text-[13px] font-bold text-[#171626] hover:text-violet-700"
                                        >
                                          {row.name}
                                        </Link>
                                        <p className="truncate text-[12px] text-[#4f4d65]">{row.email}</p>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-3">
                                    <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-[#f2e8ff] px-2.5 py-1.5 text-[11px] font-semibold text-[#5425a0]">
                                      <Dynamic as={roleIcon(row.roleKey)} className="size-3.5" />
                                      {row.roleName}
                                    </span>
                                  </td>
                                  <td className="px-3">
                                    <span
                                      className={cx(
                                        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold",
                                        cx(
                                          row.is_active
                                            ? "bg-[#e2f7e9] text-[#12652d]"
                                            : "bg-[#efedf5] text-[#555267]",
                                        ),
                                      )}
                                    >
                                      <span
                                        className={cx(
                                          "size-2 rounded-full",
                                          cx(row.is_active ? "bg-[#20a64a]" : "bg-[#89879c]"),
                                        )}
                                      />
                                      {row.is_active ? "Active" : "Inactive"}
                                    </span>
                                  </td>
                                  <td className="whitespace-nowrap px-3 text-[12px]">{row.lastLogin}</td>
                                  <td className="whitespace-nowrap px-3 text-[12px]">
                                    {formatDate(row.created_at)}
                                  </td>
                                  <td className="px-3">
                                    <div className="flex items-center justify-center gap-1">
                                      {canUpdateUsers ? (
                                        <Link
                                          href={adminUrl(`/users/${row.id}/edit`)}
                                          className="rounded-md p-1.5 text-[#17172b] hover:bg-violet-50"
                                          aria-label={`Edit ${row.name}`}
                                        >
                                          <FilePenLine className="size-[17px]" />
                                        </Link>
                                      ) : null}
                                      <DropdownMenu modal={false}>
                                        <DropdownMenuTrigger asChild>
                                          <button
                                            type="button"
                                            className="rounded-md p-1.5 text-[#17172b] hover:bg-violet-50"
                                            disabled={actingId === row.id}
                                            aria-label={`Actions for ${row.name}`}
                                          >
                                            <EllipsisVertical className="size-[18px]" />
                                          </button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent
                                          align="end"
                                          className="min-w-[150px] rounded-[10px] border border-[#e5e1ed] bg-white p-1.5"
                                        >
                                          <DropdownMenuItem
                                            asChild
                                            className="cursor-pointer rounded-[7px] px-3 py-2 text-xs"
                                          >
                                            <Link href={adminUrl(`/users/${row.id}`)}>View profile</Link>
                                          </DropdownMenuItem>
                                          {canManageUserRoles ? (
                                            <DropdownMenuItem
                                              asChild
                                              className="cursor-pointer rounded-[7px] px-3 py-2 text-xs"
                                            >
                                              <Link href={adminUrl(`/users/${row.id}/access`)}>Manage access</Link>
                                            </DropdownMenuItem>
                                          ) : null}
                                          {(row.is_active ? canDeactivateUsers : canActivateUsers) ? (
                                            <DropdownMenuItem
                                              className="cursor-pointer rounded-[7px] px-3 py-2 text-xs"
                                              onSelect={($event: any) => {
                                                requestToggleUser(row);
                                              }}
                                            >
                                              {row.is_active ? "Deactivate user" : "Activate user"}
                                            </DropdownMenuItem>
                                          ) : null}
                                        </DropdownMenuContent>
                                      </DropdownMenu>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                              {!tableRows.length ? (
                                <tr>
                                  <td colSpan={7} className="p-8 text-center text-sm text-slate-500">
                                    No users match these filters.
                                  </td>
                                </tr>
                              ) : null}
                            </tbody>
                          </table>
                        </div>
                      )}
                      <div className="mt-5 flex flex-wrap items-center gap-3">
                        <Select
                          modelValue={bulkAction}
                          onUpdateModelValue={($value: any) => {
                            bindings.bulkAction.value = $value;
                          }}
                          options={bulkSelectOptions}
                          placeholder="Bulk Actions"
                          aria-label="Bulk actions"
                          size="sm"
                          className="min-w-[150px]"
                        />
                        <Button
                          variant="outline"
                          className="h-[40px] rounded-[9px] border-[#b578f4] px-5 font-semibold text-[#6c16d3] shadow-none hover:bg-violet-50"
                          disabled={!bulkAction || (bulkAction !== "export" && !selected.length) || acting}
                          onClick={applyBulkAction}
                        >
                          Apply
                        </Button>
                        <div className="ml-auto flex flex-wrap items-center justify-end gap-4 text-[12px] text-[#25243b]">
                          <span>
                            {"Showing "}
                            {from}–{to}
                            {" of "}
                            {shownCount}
                            {" users"}
                          </span>
                          <Select
                            modelValue={perPage}
                            options={perPageSelectOptions}
                            aria-label="Users per page"
                            size="sm"
                            className="min-w-[130px]"
                            onChange={onPerPageChange}
                          />
                          <div className="flex h-[40px] items-center rounded-[10px] border border-[#d9d5e7]/75 bg-white px-1">
                            <button
                              className="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40"
                              disabled={page <= 1}
                              aria-label="Previous page"
                              onClick={($event: any) => {
                                pageTo(page - 1);
                              }}
                            >
                              <ChevronLeft className="size-4" />
                            </button>
                            {each(pageWindow, (number, __index) => (
                              <button
                                key={number}
                                className={cx(
                                  "size-8 rounded-md text-sm",
                                  cx(
                                    page === number
                                      ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] font-semibold text-white"
                                      : "hover:bg-violet-50",
                                  ),
                                )}
                                onClick={($event: any) => {
                                  pageTo(number);
                                }}
                              >
                                {number}
                              </button>
                            ))}
                            {showPageEllipsis ? <span className="px-1">…</span> : null}
                            {showPageEllipsis ? (
                              <button
                                type="button"
                                className="px-1 hover:bg-violet-50"
                                onClick={($event: any) => {
                                  pageTo(totalPages);
                                }}
                              >
                                {totalPages}
                              </button>
                            ) : null}
                            <button
                              className="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40"
                              disabled={page >= totalPages}
                              aria-label="Next page"
                              onClick={($event: any) => {
                                pageTo(page + 1);
                              }}
                            >
                              <ChevronRight className="size-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="grid items-stretch gap-3 xl:grid-cols-[235px_minmax(0,1fr)]">
                        <aside className="rounded-[13px] border border-[#e2dfeb]/80 bg-white p-3.5 xl:sticky xl:top-[74px] xl:h-[calc(100vh-90px)] xl:overflow-y-auto">
                          <h2 className="mb-4 text-[16px] font-extrabold">Filters</h2>
                          <label className="mb-4 block text-[12px] font-semibold">
                            Date Range
                            <select className="mt-1.5 h-[38px] w-full rounded-[9px] border border-[#d9d5e7] bg-white px-2.5 text-[12px]">
                              <option>Last 7 days</option>
                              <option>Last 30 days</option>
                            </select>
                          </label>
                          <label className="mb-4 block text-[12px] font-semibold">
                            User
                            <select className="mt-1.5 h-[38px] w-full rounded-[9px] border border-[#d9d5e7] bg-white px-2.5 text-[12px]">
                              <option>All Users</option>
                            </select>
                          </label>
                          <label className="mb-4 block text-[12px] font-semibold">
                            Action Type
                            <select className="mt-1.5 h-[38px] w-full rounded-[9px] border border-[#d9d5e7] bg-white px-2.5 text-[12px]">
                              <option>All Actions</option>
                            </select>
                          </label>
                          <label className="mb-4 block text-[12px] font-semibold">
                            Resource
                            <select className="mt-1.5 h-[38px] w-full rounded-[9px] border border-[#d9d5e7] bg-white px-2.5 text-[12px]">
                              <option>All Resources</option>
                            </select>
                          </label>
                          <label className="mb-5 block text-[12px] font-semibold">
                            {"Status "}
                            <Select
                              modelValue={logResult}
                              onUpdateModelValue={($value: any) => {
                                bindings.logResult.value = $value;
                              }}
                              options={logResultOptions}
                              aria-label="Filter by log status"
                              className="mt-1.5 w-full min-w-0"
                              size="sm"
                            />
                          </label>
                          <div className="flex gap-2">
                            <Button
                              className="h-9 bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-[11px] text-white shadow-none"
                              onClick={applyLogFilters}
                            >
                              <Filter className="size-3.5" />
                              Apply Filters
                            </Button>
                            <Button
                              variant="outline"
                              className="h-9 border-[#d9d5e7] text-[11px]"
                              onClick={resetLogFilters}
                            >
                              Reset
                            </Button>
                          </div>
                        </aside>
                        <section className="flex min-w-0 flex-col overflow-hidden rounded-[13px] border border-[#e2dfeb]/80 bg-white">
                          <div className="flex flex-wrap items-center gap-3 border-b border-[#ebe8f2] p-3">
                            <div className="mr-auto">
                              <h2 className="text-[16px] font-extrabold">Access Log Entries</h2>
                              <p className="text-[12px]">
                                A record of key actions performed by users in the system.
                              </p>
                            </div>
                            <label className="relative">
                              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                              <input
                                value={logQuery ?? ""}
                                onChange={($event: any) => {
                                  bindings.logQuery.value = $event.target.value;
                                }}
                                placeholder="Search logs..."
                                className="h-[38px] w-[190px] rounded-[9px] border border-[#d9d5e7] bg-white pl-9 pr-2 text-[11px] outline-none focus:ring-2 focus:ring-violet-300"
                                onKeyUp={($event: any) => {
                                  if ($event.key !== "Enter") return;
                                  (applyLogFilters as Function)($event);
                                }}
                              />
                            </label>
                          </div>
                          {logsLoading ? (
                            <div className="space-y-2 p-4">
                              {each(6, (i, __index) => (
                                <div key={i} className="h-10 animate-pulse rounded-lg bg-[#f4f2fa]" />
                              ))}
                            </div>
                          ) : (
                            <div className="min-w-0 overflow-x-auto px-2 pt-2">
                              <table className="w-full min-w-[700px] table-fixed text-left text-[10px]">
                                <colgroup>
                                  <col className="w-9" />
                                  <col className="w-[20%]" />
                                  <col className="w-[19%]" />
                                  <col className="w-[18%]" />
                                  <col className="w-[15%]" />
                                  <col className="w-[14%]" />
                                  <col className="w-[12%]" />
                                </colgroup>
                                <thead className="bg-[#f4f2fa] font-bold">
                                  <tr>
                                    <th className="px-2 py-2">
                                      <Checkbox
                                        checked={logHeaderChecked}
                                        aria-label="Select all log entries"
                                        onUpdateChecked={toggleAllLogs}
                                      />
                                    </th>
                                    <th className="px-2 py-2">Time ↕</th>
                                    <th className="px-2 py-2">User ↕</th>
                                    <th className="px-2 py-2">Action ↕</th>
                                    <th className="px-2 py-2">Resource ↕</th>
                                    <th className="px-2 py-2">IP Address ↕</th>
                                    <th className="px-2 py-2">Status ↕</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {each(accessLogs, (log, index) => (
                                    <tr
                                      key={log.id}
                                      className={cx(
                                        "cursor-pointer border-b border-[#e9e5f2] hover:bg-[#faf8ff]",
                                        cx(selectedLogIndex === index ? "bg-[#f7f2ff]" : ""),
                                      )}
                                      onClick={($event: any) => {
                                        bindings.selectedLogIndex.value = index;
                                      }}
                                    >
                                      <td
                                        className="px-2 py-2.5"
                                        onClick={($event: any) => {
                                          $event.stopPropagation();
                                        }}
                                      >
                                        <Checkbox
                                          checked={selectedLogKeys.includes(logKey(log))}
                                          aria-label={`Select log by ${log.name}`}
                                          onUpdateChecked={(value: boolean) => toggleLogSelection(log, value)}
                                        />
                                      </td>
                                      <td className="whitespace-nowrap px-2 py-2.5">{formatDateTime(log.date)}</td>
                                      <td className="truncate px-2 py-2.5 font-medium">
                                        {"◉　"}
                                        {log.name}
                                      </td>
                                      <td className="truncate px-2 py-2.5">{log.action}</td>
                                      <td className="truncate px-2 py-2.5">{log.resource}</td>
                                      <td className="whitespace-nowrap px-2 py-2.5">{log.ip}</td>
                                      <td className="px-2 py-2.5">
                                        <span
                                          className={cx(
                                            "rounded-full px-2 py-1 font-semibold",
                                            cx(
                                              log.result === "Successful"
                                                ? "bg-[#dcf8e6] text-[#14813a]"
                                                : "bg-[#ffe8ed] text-[#bd2540]",
                                            ),
                                          )}
                                        >
                                          {log.result === "Successful" ? "✓ Success" : "× Failed"}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                  {!accessLogs.length ? (
                                    <tr>
                                      <td colSpan={7} className="px-4 py-10 text-center text-sm text-[#6d6a80]">
                                        No access events match your search.
                                      </td>
                                    </tr>
                                  ) : null}
                                </tbody>
                              </table>
                            </div>
                          )}
                          <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-[#ebe8f2] px-3 py-3 text-[11px]">
                            <span>
                              {"Showing "}
                              {logFrom}–{logTo}
                              {" of "}
                              {logMeta.total}
                              {" entries"}
                            </span>
                            <div className="flex h-[36px] items-center rounded-[10px] border border-[#d9d5e7]/75 bg-white px-1">
                              <button
                                className="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40"
                                disabled={logPage <= 1}
                                aria-label="Previous log page"
                                onClick={($event: any) => {
                                  logPageTo(logPage - 1);
                                }}
                              >
                                <ChevronLeft className="size-4" />
                              </button>
                              {each(logPageWindow, (number, __index) => (
                                <button
                                  key={number}
                                  className={cx(
                                    "size-8 rounded-md text-[11px]",
                                    cx(
                                      logPage === number
                                        ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] font-semibold text-white"
                                        : "hover:bg-[#f2eaff]",
                                    ),
                                  )}
                                  onClick={($event: any) => {
                                    logPageTo(number);
                                  }}
                                >
                                  {number}
                                </button>
                              ))}
                              {showLogPageEllipsis ? <span className="px-1 text-[#77748a]">…</span> : null}
                              {showLogPageEllipsis ? (
                                <button
                                  type="button"
                                  className="size-8 rounded-md text-[11px] hover:bg-[#f2eaff]"
                                  onClick={($event: any) => {
                                    logPageTo(logTotalPages);
                                  }}
                                >
                                  {logTotalPages}
                                </button>
                              ) : null}
                              <button
                                className="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40"
                                disabled={logPage >= logTotalPages}
                                aria-label="Next log page"
                                onClick={($event: any) => {
                                  logPageTo(logPage + 1);
                                }}
                              >
                                <ChevronRight className="size-4" />
                              </button>
                            </div>
                          </footer>
                        </section>
                      </div>
                    </>
                  )}
                </section>
                {activeTab === "users" ? (
                  <aside className="space-y-3.5">
                    <section className="rounded-[14px] border border-[#e2dfed]/80 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.035)]">
                      <header className="mb-2 flex items-center gap-3">
                        <span className="flex size-10 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-violet-700">
                          <Layers3 className="size-6" />
                        </span>
                        <h2 className="text-[18px] font-extrabold tracking-tight">Roles Overview</h2>
                      </header>
                      <div className="divide-y divide-[#efedf3]">
                        {each(roleOverview, (item, __index) => (
                          <div key={item.key} className="flex h-[37px] items-center gap-2">
                            <span className="flex size-[29px] items-center justify-center rounded-[8px] bg-[#f3eaff] text-violet-700">
                              <Dynamic as={item.icon} className="size-[17px]" />
                            </span>
                            <span className="text-[13px] font-semibold">{item.name}</span>
                            <span className="ml-auto rounded-full bg-[#f0eef6] px-2.5 py-0.5 text-[11px] font-semibold">
                              {item.count}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>
                    <section className="rounded-[14px] border border-[#e2dfed]/80 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.035)]">
                      <header className="mb-2 flex items-center gap-3">
                        <span className="flex size-10 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-violet-700">
                          <Zap className="size-6" />
                        </span>
                        <h2 className="text-[18px] font-extrabold tracking-tight">Quick Actions</h2>
                      </header>
                      <div className="divide-y divide-[#efedf3]">
                        {canCreateUsers ? (
                          <Link
                            href={adminUrl("/users/create")}
                            className="flex h-[42px] items-center gap-3 rounded-[8px] px-1.5 text-[13px] font-semibold hover:bg-[#fbf9ff]"
                          >
                            <span className="flex size-8 items-center justify-center rounded-[8px] bg-[#f3eaff] text-violet-700">
                              <UserPlus className="size-[18px]" />
                            </span>
                            Create New User
                            <ChevronRight className="ml-auto size-4" />
                          </Link>
                        ) : null}
                        {canCreateRoles ? (
                          <Link
                            href={adminUrl("/access/roles")}
                            className="flex h-[42px] items-center gap-3 rounded-[8px] px-1.5 text-[13px] font-semibold hover:bg-[#fbf9ff]"
                          >
                            <span className="flex size-8 items-center justify-center rounded-[8px] bg-[#f3eaff] text-violet-700">
                              <Layers3 className="size-[18px]" />
                            </span>
                            Create Custom Role
                            <ChevronRight className="ml-auto size-4" />
                          </Link>
                        ) : null}
                        {canViewRoles ? (
                          <Link
                            href={adminUrl("/access/permissions")}
                            className="flex h-[42px] items-center gap-3 rounded-[8px] px-1.5 text-[13px] font-semibold hover:bg-[#fbf9ff]"
                          >
                            <span className="flex size-8 items-center justify-center rounded-[8px] bg-[#f3eaff] text-violet-700">
                              <Shield className="size-[18px]" />
                            </span>
                            Manage Permissions
                            <ChevronRight className="ml-auto size-4" />
                          </Link>
                        ) : null}
                        {canViewAccessNav ? (
                          <button
                            className="flex h-[42px] w-full items-center gap-3 rounded-[8px] px-1.5 text-left text-[13px] font-semibold hover:bg-[#fbf9ff]"
                            onClick={($event: any) => {
                              bindings.activeTab.value = "logs";
                            }}
                          >
                            <span className="flex size-8 items-center justify-center rounded-[8px] bg-[#f3eaff] text-violet-700">
                              <List className="size-[18px]" />
                            </span>
                            View Access Logs
                            <ChevronRight className="ml-auto size-4" />
                          </button>
                        ) : null}
                      </div>
                    </section>
                    <section className="rounded-[14px] border border-[#e2dfeb]/80 bg-white p-3 shadow-[0_2px_8px_rgba(32,24,64,.035)]">
                      <div className="rounded-[10px] bg-[#f2e8ff] p-3.5">
                        <div className="mb-2 flex items-center gap-3">
                          <span className="flex size-8 items-center justify-center text-violet-700">
                            <LockKeyhole className="size-6" />
                          </span>
                          <h2 className="text-[17px] font-extrabold">{"Role & Permission System"}</h2>
                        </div>
                        <p className="text-[13px] leading-[19px] text-[#24233b]">
                          Control what users can do in your website with roles and fine-grained permissions.
                        </p>
                        <Link
                          href={adminUrl("/access/roles")}
                          className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-[#6518cc] underline"
                        >
                          Learn more about roles and permissions
                          <ExternalLink className="size-3.5" />
                        </Link>
                      </div>
                    </section>
                  </aside>
                ) : (
                  <aside className="space-y-3">
                    <section className="rounded-[13px] border border-[#e2dfeb]/80 bg-white p-3.5">
                      <h2 className="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                        <span className="flex size-9 items-center justify-center rounded-[9px] bg-[#f0e6ff] text-violet-700">
                          <FileText className="size-5" />
                        </span>
                        Log Details
                      </h2>
                      {selectedLog ? (
                        <dl className="space-y-2.5 text-[12px]">
                          <div className="flex justify-between gap-3">
                            <dt>Action</dt>
                            <dd>
                              <code className="rounded-full bg-[#efe5ff] px-2 py-1 font-bold text-violet-800">
                                {selectedLog.action}
                              </code>
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt>Status</dt>
                            <dd
                              className={cx(
                                "rounded-full px-2 py-1 text-[10px] font-bold",
                                cx(
                                  selectedLog.result === "Successful"
                                    ? "bg-[#dcf8e6] text-green-800"
                                    : "bg-[#ffe8ed] text-[#bd2540]",
                                ),
                              )}
                            >
                              {"✓ "}
                              {selectedLog.result === "Successful" ? "Success" : "Failed"}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt>User</dt>
                            <dd className="font-semibold">{selectedLog.name}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt>Time</dt>
                            <dd>{formatDateTime(selectedLog.date)}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt>IP Address</dt>
                            <dd>{selectedLog.ip}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt>Resource</dt>
                            <dd className="font-semibold text-violet-800">{selectedLog.resource}</dd>
                          </div>
                          <div>
                            <dt className="mb-1">Details</dt>
                            <dd className="rounded-[9px] bg-[#f3edff] p-3 font-mono text-[10px] leading-5 whitespace-pre-wrap">
                              {selectedLogDetails()}
                            </dd>
                          </div>
                        </dl>
                      ) : (
                        <p className="text-[12px] text-[#6d6a80]">Select a log entry to inspect details.</p>
                      )}
                    </section>
                    <section className="rounded-[13px] border border-[#e2dfeb]/80 bg-white p-3.5">
                      <h2 className="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                        <span className="flex size-9 items-center justify-center rounded-[9px] bg-[#f0e6ff] text-violet-700">
                          <Activity className="size-5" />
                        </span>
                        {"Log Summary "}
                        <small className="font-normal">(All time)</small>
                      </h2>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-[10px] border border-[#ece8f4] p-3">
                          <b className="block text-[18px]">{logSummary.total}</b>
                          <span className="text-[11px]">Total Logs</span>
                        </div>
                        <div className="rounded-[10px] border border-[#ece8f4] bg-[#f1fbf4] p-3 text-green-700">
                          <b className="block text-[18px]">{logSummary.successful}</b>
                          <span className="text-[11px]">Successful</span>
                        </div>
                        <div className="rounded-[10px] border border-[#ece8f4] bg-[#fff3f4] p-3 text-rose-700">
                          <b className="block text-[18px]">{logSummary.failed}</b>
                          <span className="text-[11px]">Failed</span>
                        </div>
                        <div className="rounded-[10px] border border-[#ece8f4] p-3 text-violet-700">
                          <b className="block text-[18px]">{logSummary.unique_users}</b>
                          <span className="text-[11px]">Unique Users</span>
                        </div>
                      </div>
                    </section>
                  </aside>
                )}
              </div>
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
            loading={acting}
            onConfirm={runConfirmedAction}
          />
        </AppLayout>
      </>
    );
  };
});
export default Index;
