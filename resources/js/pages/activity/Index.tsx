import { screen, viewValues, each, numeric, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import { ConfirmDialog } from "@/components/controls";
import { Input } from "@/components/controls";
import { Pagination } from "@/components/controls";
import { Select } from "@/components/controls";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { formatDateTime } from "@/lib/datetime";
import { Head, Link, router } from "@inertiajs/react";
import { requestForm } from "@/model";

import {
  Activity,
  CalendarDays,
  ChevronRight,
  Database,
  Download,
  ExternalLink,
  FileText,
  Fingerprint,
  Layers3,
  ListFilter,
  PanelRightOpen,
  Pencil,
  Puzzle,
  Search,
  Settings,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { derived, cleanupEffect, store, field, observe } from "@/model";

const Index = screen(function IndexController(ctx) {
  type Category = "content" | "users" | "system" | "security" | "runtime";
  interface ActivityEntry {
    id: number;
    category: Category;
    action: string;
    subject: string;
    details?: string;
    actor: string;
    actor_id: string;
    role?: string;
    timestamp: string | null;
    href?: string;
    ip?: string;
    object_type: string;
    object_id?: string;
  }
  const props = ctx.inputs<{
    entries: ActivityEntry[];
    total: number;
    counts: Partial<Record<Category, number>>;
    actors: { actor_id: string; name: string }[];
    actions: string[];
    filters: Record<string, string>;
    preferences: { days: number; capture_ip: boolean };
    canManage: boolean;
  }>();
  const defaults = {
    category: "",
    actor: "",
    action: "",
    search: "",
    start: "",
    end: "",
    type: "",
    object: "",
    sort: "created_at",
    direction: "desc",
    perPage: 10,
  };
  const f = store({ ...defaults, ...props.filters, perPage: Number(props.filters.perPage || 10) });
  const pageNo = derived(() => Number(props.filters.page || 1));
  const pageCount = derived(() => Math.max(1, Math.ceil(props.total / f.perPage)));
  const retentionOptions = [
    { value: 90, label: "90 days" },
    { value: 180, label: "180 days" },
    { value: 365, label: "1 year" },
    { value: 0, label: "Forever" },
  ];
  const pageSizes = [10, 25, 50].map((value) => ({ value, label: value + " per page" }));
  const actorOptions = derived(() => [
    { value: "", label: "All Users" },
    ...props.actors.map((u) => ({ value: u.actor_id, label: u.name + " (#" + u.actor_id + ")" })),
  ]);
  const actionOptions = derived(() => [
    { value: "", label: "All Actions" },
    ...props.actions.map((value) => ({ value, label: value })),
  ]);
  const confirmRetention = field(false);
  const selected = field<number | null>(),
    selectedIds = field<number[]>([]),
    bulk = field(""),
    notice = field(""),
    settingsOpen = field("");
  const form = requestForm({ ...props.preferences });
  const detail = derived(() =>
    selected.value === null ? null : (props.entries.find((e) => e.id === selected.value) ?? props.entries[0]),
  );
  const categories = derived(() => [
    { id: "", label: "All Activity", count: Object.values(props.counts).reduce((a, b) => a + Number(b), 0) },
    ...(["content", "users", "system", "security", "runtime"] as const).map((id) => ({
      id,
      label: id[0].toUpperCase() + id.slice(1),
      count: Number(props.counts[id] || 0),
    })),
  ]);
  const sourceOptions = derived(() =>
    categories.value.map(({ id, label }) => ({ value: id, label: id ? label : "All Sources" })),
  );
  const pageSelection = derived(() => {
    const count = props.entries.filter((e) => selectedIds.value.includes(e.id)).length;
    return count === 0 ? false : count === props.entries.length ? true : ("indeterminate" as const);
  });
  const invalid = derived(() => Boolean(f.start && f.end && f.start > f.end));
  let timer: ReturnType<typeof setTimeout>;
  function params() {
    return Object.fromEntries(
      Object.entries(f)
        .filter(([key, value]) => key !== "page" && key !== "ids" && value !== "" && value != null)
        .map(([key, value]) => [key, String(value)]),
    );
  }
  function visit(page: number) {
    clearTimeout(timer);
    if (invalid.value) return;
    router.get(
      adminUrl("/activity"),
      { ...params(), page },
      {
        preserveState: true,
        preserveScroll: true,
        replace: true,
        onSuccess: () => {
          selected.value = undefined;
        },
      },
    );
  }
  observe(
    () => ({ ...f }),
    () => {
      clearTimeout(timer);
      selectedIds.value = [];
      timer = setTimeout(() => visit(1), 250);
    },
  );
  cleanupEffect(() => clearTimeout(timer));
  function reset(values: Partial<typeof defaults> = {}) {
    Object.assign(f, defaults, values);
  }
  function sortBy(key: string) {
    f.direction = f.sort === key && f.direction === "asc" ? "desc" : "asc";
    f.sort = key;
  }
  function togglePage(checked: boolean | "indeterminate") {
    const ids = props.entries.map((e) => e.id);
    selectedIds.value =
      checked === true
        ? [...new Set([...selectedIds.value, ...ids])]
        : selectedIds.value.filter((id) => !ids.includes(id));
  }
  function exportLogs(ids: number[] = []) {
    const query = new URLSearchParams(params());
    ids.forEach((id) => query.append("ids[]", String(id)));
    window.location.assign(adminUrl("/activity/export") + "?" + query);
  }
  function openSettings(mode: string) {
    form.clearErrors();
    Object.assign(form, props.preferences);
    settingsOpen.value = mode;
  }
  function save() {
    if (
      settingsOpen.value === "retention" &&
      form.days &&
      (!props.preferences.days || form.days < props.preferences.days)
    ) {
      confirmRetention.value = true;
      return;
    }
    submitSettings();
  }
  function submitSettings() {
    confirmRetention.value = false;
    const retention = settingsOpen.value === "retention";
    form
      .transform((data) => (retention ? { days: data.days } : { capture_ip: data.capture_ip }))
      .put(adminUrl("/activity/settings"), {
        preserveState: true,
        onSuccess: () => {
          settingsOpen.value = "";
          notice.value = "Settings saved.";
          reset();
          selectedIds.value = [];
          selected.value = undefined;
        },
        onError: () => {
          notice.value = "Unable to save settings.";
        },
      });
  }
  function iconFor(entry: ActivityEntry) {
    if (entry.category === "security") return ShieldCheck;
    if (entry.category === "users") return UserRound;
    if (entry.category === "runtime") return Layers3;
    if (entry.category === "system")
      return entry.action.toLowerCase().includes("backup")
        ? Database
        : entry.action.toLowerCase().includes("plugin")
          ? Puzzle
          : Settings;
    return entry.action.toLowerCase().includes("updated") ? Pencil : FileText;
  }
  function badgeClass(category: Category) {
    return category === "security"
      ? "bg-[#fee5e6] text-[#c52630]"
      : category === "users"
        ? "bg-[#e4edff] text-[#2858bd]"
        : category === "system"
          ? "bg-[#dcf7e5] text-[#12783d]"
          : category === "runtime"
            ? "bg-[#efe2ff] text-[#6924c9]"
            : "bg-[#eee1ff] text-[#6823c7]";
  }
  const bindings = {
    props,
    defaults,
    f,
    pageNo,
    pageCount,
    retentionOptions,
    pageSizes,
    actorOptions,
    actionOptions,
    confirmRetention,
    selected,
    selectedIds,
    bulk,
    notice,
    settingsOpen,
    form,
    detail,
    categories,
    sourceOptions,
    pageSelection,
    invalid,
  };
  return ($slots) => {
    const {
      props,
      defaults,
      f,
      pageNo,
      pageCount,
      retentionOptions,
      pageSizes,
      actorOptions,
      actionOptions,
      confirmRetention,
      selected,
      selectedIds,
      bulk,
      notice,
      settingsOpen,
      form,
      detail,
      categories,
      sourceOptions,
      pageSelection,
      invalid,
    } = viewValues(bindings);
    const { entries, total, counts, actors, actions, filters, preferences, canManage } = props;
    return (
      <>
        <Head title={"Activity & Logs"} />
        <AppLayout>
          <div className="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main className="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-5 md:px-7">
              <section className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#f0e7ff] text-violet-700">
                    <Activity className="size-[22px]" />
                  </span>
                  <div>
                    <h1 className="text-[22px] font-extrabold leading-tight tracking-[-.03em]">
                      {"Activity & Logs"}
                    </h1>
                    <p className="mt-1 text-[14px]">
                      Monitor website activity, user actions, content changes, and system events.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="outline"
                    className="h-11 rounded-[10px] border-[#d9d5e7] bg-white px-5"
                    disabled={invalid || !total}
                    onClick={($event: any) => {
                      exportLogs();
                    }}
                  >
                    <Download className="mr-2 size-4" />
                    Export Logs
                  </Button>
                  {canManage ? (
                    <Button
                      variant="outline"
                      className="h-11 rounded-[10px] border-[#d9d5e7] bg-white px-5"
                      onClick={($event: any) => {
                        openSettings("retention");
                      }}
                    >
                      <Database className="mr-2 size-5" />
                      Retention Settings
                    </Button>
                  ) : null}
                  {canManage ? (
                    <Button
                      className="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5"
                      onClick={($event: any) => {
                        openSettings("logging");
                      }}
                    >
                      <Settings className="mr-2 size-4" />
                      Log Settings
                    </Button>
                  ) : null}
                </div>
              </section>
              {selectedIds.length > 200 ? (
                <p role="alert">
                  {" Select at most 200 entries per CSV. "}
                  <Button
                    variant="ghost"
                    onClick={($event: any) => {
                      bindings.selectedIds.value = [];
                    }}
                  >
                    Clear selection
                  </Button>
                </p>
              ) : null}
              {notice ? (
                <p className="rounded-lg bg-violet-50 p-3 text-sm text-violet-800">
                  {notice}
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Dismiss"
                    className="ml-2 font-bold"
                    onClick={($event: any) => {
                      bindings.notice.value = "";
                    }}
                  >
                    ×
                  </Button>
                </p>
              ) : null}
              {settingsOpen ? (
                <section className="flex flex-wrap items-end gap-3 rounded-xl border border-violet-200 bg-white p-4">
                  {settingsOpen === "retention" ? (
                    <>
                      <div>
                        <h2 className="font-bold">Log retention</h2>
                        <p className="text-xs text-slate-600">
                          {
                            " Daily cleanup removes expired activity copies only. Original audit and workflow records are preserved. "
                          }
                        </p>
                      </div>
                      <Select
                        size="sm"
                        className="w-auto max-w-full sm:max-w-[260px]"
                        aria-label="Log retention"
                        modelValue={form.days}
                        options={retentionOptions}
                        onUpdateModelValue={($event: any) => {
                          form.days = Number($event);
                        }}
                      />
                    </>
                  ) : (
                    <label>
                      <Checkbox
                        checked={form.capture_ip}
                        onUpdateChecked={($value: any) => {
                          form.capture_ip = $value;
                        }}
                      />
                      {" Record IP addresses for future web activity"}
                    </label>
                  )}
                  <Button disabled={form.processing} className="bg-violet-700" onClick={save}>
                    Save Settings
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="ml-auto p-2"
                    aria-label="Close settings"
                    onClick={($event: any) => {
                      bindings.settingsOpen.value = "";
                    }}
                  >
                    <X className="size-4" />
                  </Button>
                </section>
              ) : null}
              <div className={cx("grid items-start gap-5", cx({ "xl:grid-cols-[minmax(0,1fr)_310px]": detail }))}>
                <section className="min-w-0">
                  <nav className="mb-4 flex w-fit max-w-full gap-1 overflow-x-auto rounded-[13px] border border-[#e3dfec] bg-white p-1">
                    {each(categories, (item, __index) => (
                      <Button
                        variant="ghost"
                        key={item.id}
                        className={cx(
                          "flex h-10 shrink-0 items-center gap-2 rounded-[10px] px-4 text-[13px] font-semibold",
                          cx(
                            f.category === item.id
                              ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                              : "hover:bg-violet-50",
                          ),
                        )}
                        onClick={($event: any) => {
                          f.category = item.id;
                        }}
                      >
                        {item.label}
                        <span
                          className={cx(
                            "rounded-full px-2 py-0.5 text-[10px]",
                            cx(f.category === item.id ? "bg-white/20" : "bg-[#f0eef6]"),
                          )}
                        >
                          {item.count.toLocaleString()}
                        </span>
                      </Button>
                    ))}
                  </nav>
                  <div className="mb-4 flex flex-wrap items-center gap-2.5">
                    <label className="relative w-full max-w-[278px]">
                      <Search className="absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2" />
                      <Input
                        modelValue={f.search}
                        onUpdateModelValue={($value: any) => {
                          f.search = $value;
                        }}
                        maxLength={255}
                        className="h-10 w-full rounded-[9px] border border-[#dfdbea] bg-white pl-10 pr-3 text-[12px] shadow-sm outline-none"
                        placeholder="Search logs..."
                      />
                    </label>
                    <Select
                      size="sm"
                      className="w-auto max-w-full sm:max-w-[260px]"
                      aria-label="Filter by user"
                      modelValue={f.actor}
                      onUpdateModelValue={($value: any) => {
                        f.actor = $value;
                      }}
                      options={actorOptions}
                    />
                    <Select
                      size="sm"
                      className="w-auto max-w-full sm:max-w-[260px]"
                      aria-label="Filter by action"
                      modelValue={f.action}
                      onUpdateModelValue={($value: any) => {
                        f.action = $value;
                      }}
                      options={actionOptions}
                    />
                    <Select
                      size="sm"
                      className="w-auto max-w-full sm:max-w-[260px]"
                      aria-label="Filter by source"
                      modelValue={f.category}
                      onUpdateModelValue={($value: any) => {
                        f.category = $value;
                      }}
                      options={sourceOptions}
                    />
                    <div
                      role="group"
                      aria-label="Date range"
                      className="flex h-10 max-w-full items-center gap-2 rounded-[9px] border border-[#dfdbea] bg-white px-3 text-[12px]"
                    >
                      <CalendarDays className="size-4" />
                      <Input
                        type="date"
                        className="h-8 w-[120px] border-0 p-0 shadow-none md:text-xs"
                        modelValue={f.start}
                        onUpdateModelValue={($value: any) => {
                          f.start = $value;
                        }}
                        aria-label="Start date"
                      />
                      <span>–</span>
                      <Input
                        type="date"
                        className="h-8 w-[120px] border-0 p-0 shadow-none md:text-xs"
                        modelValue={f.end}
                        onUpdateModelValue={($value: any) => {
                          f.end = $value;
                        }}
                        aria-label="End date"
                      />
                    </div>
                    <Button
                      variant="outline"
                      onClick={($event: any) => {
                        reset();
                      }}
                    >
                      Clear filters
                    </Button>
                    {invalid ? <span role="alert">End date must follow start date.</span> : null}
                    {f.object ? (
                      <span>
                        {"History for "}
                        {f.type}
                        {" #"}
                        {f.object}
                      </span>
                    ) : null}
                  </div>
                  <div className="overflow-hidden rounded-[13px] border border-[#e5e2ed] bg-white shadow-[0_2px_8px_rgba(42,33,72,.04)]">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[890px] border-collapse text-left">
                        <thead className="h-[42px] border-b border-[#eeeaf4] text-[11px] font-bold">
                          <tr>
                            <th className="w-12 px-4">
                              <Checkbox
                                aria-label="Select all visible logs"
                                disabled={!entries.length}
                                checked={pageSelection}
                                onUpdateChecked={togglePage}
                              />
                            </th>
                            <th className="px-2">
                              <Button
                                variant="ghost"
                                className="h-auto p-0 font-bold text-inherit"
                                onClick={($event: any) => {
                                  sortBy("action");
                                }}
                              >
                                {" Activity "}
                                {f.sort === "action" ? (f.direction === "asc" ? "↑" : "↓") : "↕"}
                              </Button>
                            </th>
                            <th className="px-2">User</th>
                            <th className="px-2">Source</th>
                            <th className="px-2">IP Address</th>
                            <th className="px-2">
                              <Button
                                variant="ghost"
                                className="h-auto p-0 font-bold text-inherit"
                                onClick={($event: any) => {
                                  sortBy("created_at");
                                }}
                              >
                                {" Date & Time "}
                                {f.sort === "created_at" ? (f.direction === "asc" ? "↑" : "↓") : "↕"}
                              </Button>
                            </th>
                            <th className="w-9" />
                          </tr>
                        </thead>
                        <tbody>
                          {each(entries, (entry, __index) => (
                            <tr
                              key={entry.id}
                              className={cx(
                                "h-[54px] cursor-pointer border-b border-[#f0edf5] last:border-0 hover:bg-[#faf8ff]",
                                cx(detail?.id === entry.id ? "bg-[#f2eaff]" : ""),
                              )}
                              onClick={($event: any) => {
                                bindings.selected.value = entry.id;
                              }}
                            >
                              <td className="px-4">
                                <Checkbox
                                  checked={selectedIds.includes(entry.id)}
                                  aria-label={`Select ${entry.action}`}
                                  onClick={($event: any) => {
                                    $event.stopPropagation();
                                  }}
                                  onUpdateChecked={($event: any) => {
                                    !$event
                                      ? (bindings.selectedIds.value = selectedIds.filter((id) => id !== entry.id))
                                      : (bindings.selectedIds.value = [...selectedIds, entry.id]);
                                  }}
                                />
                              </td>
                              <td className="px-2">
                                <div className="flex min-w-[300px] items-center gap-2.5">
                                  <span
                                    className={cx(
                                      "grid size-10 shrink-0 place-items-center rounded-[10px]",
                                      cx(badgeClass(entry.category)),
                                    )}
                                  >
                                    <Dynamic as={iconFor(entry)} className="size-5" />
                                  </span>
                                  <div className="min-w-0">
                                    <b className="block truncate text-[12px] leading-4">{entry.action}</b>
                                    <span className="block max-w-[300px] truncate text-[11px] text-[#37344a]">
                                      {entry.subject}
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td className="px-2">
                                <div className="flex items-center gap-2">
                                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#e8ddff] text-[12px] font-bold text-violet-800">
                                    {entry.actor === "System"
                                      ? "⚙"
                                      : entry.actor
                                          .split(" ")
                                          .map((v) => v[0])
                                          .join("")}
                                  </span>
                                  <div className="min-w-[120px]">
                                    <b className="block whitespace-nowrap text-[11px]">{entry.actor}</b>
                                    <span className="text-[10px]">{entry.role || "—"}</span>
                                  </div>
                                </div>
                              </td>
                              <td className="px-2">
                                <span
                                  className={cx(
                                    "rounded-full px-3 py-1 text-[10px] font-bold capitalize",
                                    cx(badgeClass(entry.category)),
                                  )}
                                >
                                  {entry.category}
                                </span>
                              </td>
                              <td className="px-2 text-[11px]">{entry.ip || "—"}</td>
                              <td className="px-2 text-[11px] leading-4">
                                <span className="block whitespace-nowrap">
                                  {entry.timestamp
                                    ? new Date(entry.timestamp).toLocaleDateString("en-US", {
                                        month: "short",
                                        day: "numeric",
                                        year: "numeric",
                                      })
                                    : "—"}
                                </span>
                                {entry.timestamp
                                  ? new Date(entry.timestamp).toLocaleTimeString("en-US", {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })
                                  : ""}
                              </td>
                              <td className="px-2">
                                <Button
                                  variant="ghost"
                                  className="rounded p-1 hover:bg-violet-100"
                                  aria-label="View activity details"
                                  onClick={($event: any) => {
                                    $event.stopPropagation();
                                    bindings.selected.value = entry.id;
                                  }}
                                >
                                  <PanelRightOpen className="size-4" />
                                </Button>
                              </td>
                            </tr>
                          ))}
                          {!entries.length ? (
                            <tr>
                              <td colSpan={7} className="p-10 text-center text-sm text-slate-500">
                                No activity matches your filters.
                              </td>
                            </tr>
                          ) : null}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <footer className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[12px]">
                    <div className="flex gap-2">
                      <Select
                        size="sm"
                        className="w-auto max-w-full sm:max-w-[260px]"
                        aria-label="Bulk actions"
                        modelValue={bulk}
                        onUpdateModelValue={($value: any) => {
                          bindings.bulk.value = $value;
                        }}
                        options={[
                          { value: "", label: "Bulk Actions" },
                          { value: "export", label: "Export selected" },
                        ]}
                      />
                      <Button
                        variant="outline"
                        className="h-10 rounded-[9px] border-violet-400 text-violet-800"
                        disabled={!bulk || !selectedIds.length || selectedIds.length > 200 || invalid}
                        onClick={($event: any) => {
                          exportLogs(selectedIds);
                        }}
                      >
                        Apply ({selectedIds.length})
                      </Button>
                    </div>
                    <span>
                      {"Showing "}
                      {entries.length ? (pageNo - 1) * f.perPage + 1 : 0}–{Math.min(pageNo * f.perPage, total)}
                      {" of "}
                      {total.toLocaleString()}
                      {" logs"}
                    </span>
                    <Select
                      size="sm"
                      className="w-auto max-w-full sm:max-w-[260px]"
                      aria-label="Logs per page"
                      modelValue={f.perPage}
                      options={pageSizes}
                      onUpdateModelValue={($event: any) => {
                        f.perPage = Number($event);
                      }}
                    />
                    <Pagination page={pageNo} totalPages={pageCount} disabled={invalid} onChange={visit} />
                  </footer>
                </section>
                {detail ? (
                  <aside className="rounded-[14px] border border-[#e5e2ed] bg-white p-4 shadow-[0_2px_8px_rgba(42,33,72,.04)]">
                    <div className="flex items-center justify-between">
                      <h2 className="text-[17px] font-extrabold">Activity Details</h2>
                      <Button
                        variant="ghost"
                        className="rounded p-1 hover:bg-slate-100"
                        aria-label="Close details"
                        onClick={($event: any) => {
                          bindings.selected.value = null;
                        }}
                      >
                        <X className="size-4" />
                      </Button>
                    </div>
                    <div className="mt-5 flex items-center gap-3">
                      <span
                        className={cx(
                          "grid size-12 place-items-center rounded-[11px]",
                          cx(badgeClass(detail.category)),
                        )}
                      >
                        <Dynamic as={iconFor(detail)} className="size-6" />
                      </span>
                      <h3 className="text-[15px] font-extrabold">{detail.action}</h3>
                    </div>
                    <p className="mt-3 border-b border-[#efedf3] pb-3 text-[13px] leading-5">{detail.subject}</p>
                    <p className="break-words text-sm">{detail.details}</p>
                    <div className="space-y-3 py-3 text-[12px]">
                      <div className="flex items-center gap-3">
                        <span className="grid size-8 place-items-center rounded-full bg-violet-100 font-bold text-violet-800">
                          {detail.actor === "System"
                            ? "⚙"
                            : detail.actor
                                .split(" ")
                                .map((v) => v[0])
                                .join("")}
                        </span>
                        <div>
                          <b className="block">{detail.actor}</b>
                          <span>{detail.role || "—"}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <CalendarDays className="size-5" />
                        {detail.timestamp ? formatDateTime(detail.timestamp) : "Date unavailable"}
                      </div>
                      <div className="flex items-center gap-3">
                        <Fingerprint className="size-5" />
                        {"IP Address: "}
                        <b>{detail.ip || "—"}</b>
                      </div>
                      <div className="flex items-center gap-3">
                        <ListFilter className="size-5" />
                        {"Source: "}
                        <span
                          className={cx("rounded-full px-2 py-0.5 capitalize", cx(badgeClass(detail.category)))}
                        >
                          {detail.category}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <Database className="size-5" />
                        {"Object Type: "}
                        <b>{detail.object_type || "Content"}</b>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-lg font-bold">#</span>
                        {"Object ID: "}
                        <b>{detail.object_id || "—"}</b>
                      </div>
                      {detail.href ? (
                        <Link
                          href={adminUrl(detail.href)}
                          className="flex items-center gap-2 font-bold text-violet-700 hover:underline"
                        >
                          {"View related item "}
                          <ExternalLink className="size-4" />
                        </Link>
                      ) : null}
                    </div>
                    <div className="border-t border-[#efedf3] pt-3">
                      <h3 className="mb-2 text-[14px] font-extrabold">Related Actions</h3>
                      <Button
                        variant="ghost"
                        className="flex h-9 w-full items-center gap-2 px-1 text-left text-[12px] hover:text-violet-700"
                        onClick={($event: any) => {
                          reset({ actor: detail.actor_id });
                        }}
                      >
                        <Pencil className="size-4" />
                        View all actions by this user
                        <ChevronRight className="ml-auto size-4" />
                      </Button>
                      {detail.object_id ? (
                        <Button
                          variant="ghost"
                          className="flex h-9 w-full items-center gap-2 px-1 text-left text-[12px] hover:text-violet-700"
                          onClick={($event: any) => {
                            reset({ type: detail.object_type, object: detail.object_id });
                          }}
                        >
                          <FileText className="size-4" />
                          View this item's history
                          <ChevronRight className="ml-auto size-4" />
                        </Button>
                      ) : null}
                      <Button
                        variant="ghost"
                        className="flex h-9 w-full items-center gap-2 px-1 text-left text-[12px] hover:text-violet-700"
                        onClick={($event: any) => {
                          reset({ category: detail.category });
                        }}
                      >
                        <Activity className="size-4" />
                        View related activity
                        <ChevronRight className="ml-auto size-4" />
                      </Button>
                    </div>
                  </aside>
                ) : null}
              </div>
              <ConfirmDialog
                open={confirmRetention}
                onUpdateOpen={($value: any) => {
                  bindings.confirmRetention.value = $value;
                }}
                title="Shorten log retention?"
                description="Daily cleanup will permanently remove older activity entries. Original audit and workflow records will be preserved."
                variant="destructive"
                confirmLabel="Shorten retention"
                onConfirm={submitSettings}
              />
            </main>
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Index;
