import { screen, viewValues, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import ThemeAlertBanner from "@/components/themes/ThemeAlertBanner";
import { starterStatusBadgeClass, starterStatusMeta } from "@/components/themes/starter-status";
import { Button } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import { executeStarterImport, getStarterImport, rollbackStarterImport } from "@/lib/themes-api";
import { notifyApiError, toast } from "@core/notifications/index";
import { Checkbox } from "@/components/controls";
import type { StarterImportOperation, StarterImportStrategy } from "@/types/themes";
import { Head, Link } from "@inertiajs/react";

import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  FileText,
  Layers3,
  Lightbulb,
  Loader2,
  Undo2,
  XCircle,
} from "lucide-react";
import { derived, mount, field, observe } from "@/model";

const Show = screen(function ShowController(ctx) {
  const props = ctx.inputs<{ operationId: string }>();
  const { canViewStarterSites, canImportStarterSites, canRollbackStarterSites } = useCmsPermissions();
  const operation = field<StarterImportOperation | null>(null);
  const loading = field(true);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const acting = field(false);
  const strategy = field<StarterImportStrategy>("skip");
  const selectedConflictIds = field<string[]>([]);
  const statusMeta = derived(() => starterStatusMeta(operation.value?.status));
  const conflicts = derived(() => operation.value?.conflicts ?? []);
  const selectableConflicts = derived(() =>
    conflicts.value.filter((conflict) => typeof conflict.id === "string" && conflict.id.length > 0),
  );
  const hasConflicts = derived(() => selectableConflicts.value.length > 0);
  const canExecute = derived(
    () =>
      canImportStarterSites.value &&
      operation.value !== null &&
      (operation.value.status === "previewed" || operation.value.status === "inspected"),
  );
  const canRollback = derived(
    () =>
      canRollbackStarterSites.value &&
      operation.value !== null &&
      (operation.value.status === "completed" || operation.value.status === "failed"),
  );
  const previewStats = derived(() => {
    const counts = operation.value?.preview?.counts;
    if (!counts) {
      return [];
    }
    return [
      { label: "Pages", value: String(counts.pages) },
      { label: "Posts", value: String(counts.posts) },
      { label: "Taxonomies", value: String(counts.taxonomies) },
      { label: "Menus", value: String(counts.navigation) },
      { label: "Media", value: String(counts.media) },
      { label: "Theme", value: counts.has_theme ? "Yes" : "No" },
      { label: "Settings", value: counts.has_settings ? "Yes" : "No" },
      { label: "Design tokens", value: counts.has_design_tokens ? "Yes" : "No" },
    ];
  });
  const flowSteps = derived(() => {
    const status = operation.value?.status ?? "pending";
    const currentIndex =
      status === "completed"
        ? 3
        : status === "importing"
          ? 3
          : status === "previewed" || status === "inspected"
            ? 2
            : status === "failed"
              ? 2
              : status === "rolled_back"
                ? 3
                : 1;

    return [
      { key: "uploaded", label: "Uploaded", detail: "Package received" },
      { key: "inspected", label: "Inspected", detail: "Manifest checked" },
      { key: "reviewed", label: "Review", detail: "Counts & conflicts" },
      {
        key: "imported",
        label: status === "rolled_back" ? "Rolled back" : "Imported",
        detail: "Content applied",
      },
    ].map((step, index) => {
      let state: "done" | "active" | "pending" | "error" = "pending";
      if (status === "failed" && index === currentIndex) {
        state = "error";
      } else if (status === "rolled_back" && index === 3) {
        state = "error";
      } else if (index < currentIndex) {
        state = "done";
      } else if (index === currentIndex) {
        state = status === "importing" ? "active" : status === "completed" ? "done" : "active";
      }
      return { ...step, state };
    });
  });
  observe(
    selectableConflicts,
    (rows) => {
      const allowed = new Set(rows.map((row) => row.id as string));
      selectedConflictIds.value = selectedConflictIds.value.filter((id) => allowed.has(id));
    },
    { immediate: true },
  );
  function conflictId(conflict: { id?: string }, index: number): string {
    return conflict.id || `legacy:${index}`;
  }
  function isConflictSelected(id: string): boolean {
    return selectedConflictIds.value.includes(id);
  }
  function toggleConflict(id: string, checked: boolean | "indeterminate") {
    const on = checked === true;
    if (on && !selectedConflictIds.value.includes(id)) {
      selectedConflictIds.value = [...selectedConflictIds.value, id];
    } else if (!on) {
      selectedConflictIds.value = selectedConflictIds.value.filter((value) => value !== id);
    }
  }
  function selectAllConflicts() {
    selectedConflictIds.value = selectableConflicts.value.map((row) => row.id as string);
  }
  function clearConflictSelection() {
    selectedConflictIds.value = [];
  }
  async function load() {
    if (!canViewStarterSites.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      operation.value = await getStarterImport(props.operationId);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load import.";
      }
    } finally {
      loading.value = false;
    }
  }
  async function execute() {
    if (!operation.value || !canExecute.value) {
      return;
    }
    if (strategy.value === "replace_selected" && selectedConflictIds.value.length === 0 && hasConflicts.value) {
      error.value = "Select at least one conflicting record to replace, or choose Keep / Merge.";
      return;
    }
    acting.value = true;
    error.value = null;
    try {
      operation.value = await executeStarterImport(
        operation.value.id,
        strategy.value,
        strategy.value === "replace_selected" ? selectedConflictIds.value : [],
      );
      toast.success("Starter site import finished.");
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Import failed.";
      notifyApiError(err, { fallback: "Import failed.", dedupeKey: "starter-import" });
      await load();
    } finally {
      acting.value = false;
    }
  }
  async function rollback() {
    if (
      !operation.value ||
      !canRollback.value ||
      !confirm("Roll back records created by this import? Pre-existing data is kept.")
    ) {
      return;
    }
    acting.value = true;
    error.value = null;
    try {
      operation.value = await rollbackStarterImport(operation.value.id);
      toast.success("Starter site import rolled back.");
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Rollback failed.";
      notifyApiError(err, { fallback: "Rollback failed.", dedupeKey: "starter-rollback" });
    } finally {
      acting.value = false;
    }
  }
  mount(() => {
    void load();
  });
  const bindings = {
    props,
    canViewStarterSites,
    canImportStarterSites,
    canRollbackStarterSites,
    operation,
    loading,
    forbidden,
    error,
    acting,
    strategy,
    selectedConflictIds,
    statusMeta,
    conflicts,
    selectableConflicts,
    hasConflicts,
    canExecute,
    canRollback,
    previewStats,
    flowSteps,
  };
  return ($slots) => {
    const {
      props,
      canViewStarterSites,
      canImportStarterSites,
      canRollbackStarterSites,
      operation,
      loading,
      forbidden,
      error,
      acting,
      strategy,
      selectedConflictIds,
      statusMeta,
      conflicts,
      selectableConflicts,
      hasConflicts,
      canExecute,
      canRollback,
      previewStats,
      flowSteps,
    } = viewValues(bindings);
    const { operationId } = props;
    return (
      <>
        <Head title={operation?.package_name ?? "Starter import"} />
        <AppLayout>
          <div className="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main className="mx-auto min-h-[calc(100vh-62px)] max-w-[1700px] bg-[#f8f7fb] p-4 text-[#17152b] md:p-6 xl:p-7">
              <div className="mb-5">
                <Link
                  href={adminUrl("/themes/starters")}
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5b5674] hover:text-violet-700"
                >
                  <ArrowLeft className="size-4" />
                  {" Back to demo import "}
                </Link>
              </div>
              <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-4">
                  <div className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#efe6ff] text-violet-700">
                    <Layers3 className="size-[22px]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-[22px] font-extrabold leading-tight tracking-[-.03em]">
                        {operation?.package_name ?? "Starter import"}
                      </h1>
                      {operation ? (
                        <span
                          className={cx(
                            "inline-flex rounded-full px-3 py-1 text-[11px] font-bold",
                            cx(starterStatusBadgeClass(statusMeta.tone)),
                          )}
                        >
                          {statusMeta.label}
                        </span>
                      ) : null}
                    </div>
                    {operation ? (
                      <p className="mt-1 text-[14px] font-medium text-[#4b4663]">
                        {operation.package_id ? <span>{operation.package_id}</span> : null}
                        {operation.package_version ? (
                          <span>
                            {" · v"}
                            {operation.package_version}
                          </span>
                        ) : null}
                      </p>
                    ) : (
                      <p className="mt-1 text-[14px] font-medium text-[#4b4663]">
                        {" Review package preview, resolve conflicts, then execute. "}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {canExecute ? (
                    <Button
                      className="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                      disabled={acting}
                      onClick={execute}
                    >
                      {acting ? <Loader2 className="mr-2 size-[17px] animate-spin" /> : null}{" "}
                      {acting ? "Importing…" : "Execute import"}
                    </Button>
                  ) : null}
                  {canRollback ? (
                    <Button
                      variant="outline"
                      className="h-11 rounded-[10px] border-red-200 bg-white px-4 text-[13px] text-red-600 hover:bg-red-50"
                      disabled={acting}
                      onClick={rollback}
                    >
                      <Undo2 className="mr-2 size-[17px]" /> {acting ? "Rolling back…" : "Roll back"}
                    </Button>
                  ) : null}
                </div>
              </header>
              {forbidden || error || operation?.error_message ? (
                <div className="mb-4 space-y-2">
                  {forbidden ? (
                    <ThemeAlertBanner
                      variant="error"
                      title="Permission required"
                      message="You do not have permission to view this import."
                      dismissible={false}
                    />
                  ) : error ? (
                    <ThemeAlertBanner
                      variant="error"
                      title="Something went wrong"
                      message={error}
                      onDismiss={($event: any) => {
                        bindings.error.value = null;
                      }}
                    />
                  ) : null}
                  {operation?.error_message ? (
                    <ThemeAlertBanner
                      variant="error"
                      title="Import error"
                      message={operation.error_message}
                      dismissible={false}
                    />
                  ) : null}
                </div>
              ) : null}
              {loading ? (
                <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                  <Skeleton className="h-[420px] w-full rounded-[15px]" />
                  <Skeleton className="h-56 w-full rounded-[15px]" />
                </div>
              ) : operation && !forbidden ? (
                <>
                  <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                    <div className="min-w-0 space-y-4">
                      <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                        {each(flowSteps, (step, __index) => (
                          <li
                            key={step.key}
                            className={cx(
                              "rounded-[12px] border px-3.5 py-3",
                              cx({
                                "border-violet-200 bg-[#f8f4ff]": step.state === "active",
                                "border-emerald-200 bg-emerald-50/70": step.state === "done",
                                "border-red-200 bg-red-50/70": step.state === "error",
                                "border-[#efedf3] bg-white": step.state === "pending",
                              }),
                            )}
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className={cx(
                                  "grid size-7 place-items-center rounded-full",
                                  cx({
                                    "bg-violet-600 text-white": step.state === "active",
                                    "bg-emerald-500 text-white": step.state === "done",
                                    "bg-red-500 text-white": step.state === "error",
                                    "bg-[#efeaf8] text-slate-500": step.state === "pending",
                                  }),
                                )}
                              >
                                {step.state === "active" && acting ? (
                                  <Loader2 className="size-3.5 animate-spin" />
                                ) : step.state === "done" ? (
                                  <Check className="size-3.5" />
                                ) : step.state === "error" ? (
                                  <XCircle className="size-3.5" />
                                ) : (
                                  <span className="size-1.5 rounded-full bg-current opacity-50" />
                                )}
                              </span>
                              <div>
                                <p className="text-[13px] font-extrabold text-[#171626]">{step.label}</p>
                                <p className="text-[11px] text-[#8a859f]">{step.detail}</p>
                              </div>
                            </div>
                          </li>
                        ))}
                      </ol>
                      <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <h2 className="flex items-center gap-2 text-[16px] font-extrabold">
                          <FileText className="size-5 text-violet-700" />
                          {" Package preview "}
                        </h2>
                        <p className="mt-1 text-[13px] text-[#5b5674]">
                          {" Inventory from the inspected starter package. "}
                        </p>
                        {previewStats.length ? (
                          <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                            {each(previewStats, (stat, __index) => (
                              <div
                                key={stat.label}
                                className="rounded-[12px] border border-[#efedf3] bg-[#faf9fd] px-4 py-3"
                              >
                                <p className="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">
                                  {stat.label}
                                </p>
                                <p className="mt-1 text-[20px] font-extrabold tracking-tight">{stat.value}</p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-3 text-[13px] text-[#5b5674]">
                            {" No preview counts available for this package. "}
                          </p>
                        )}
                      </section>
                      {canExecute && !hasConflicts ? (
                        <section className="rounded-[15px] border border-emerald-200 bg-emerald-50/70 p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <h2 className="flex items-center gap-2 text-[16px] font-extrabold text-emerald-950">
                            <CheckCircle2 className="size-5" />
                            {" No conflicting records "}
                          </h2>
                          <p className="mt-2 text-[13px] text-emerald-900/80">
                            {
                              " Everything in this package is new on this site. Import will create all package records. "
                            }
                          </p>
                          <Button
                            className="mt-4 h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                            disabled={acting}
                            onClick={execute}
                          >
                            {acting ? <Loader2 className="mr-2 size-[17px] animate-spin" /> : null}{" "}
                            {acting ? "Importing…" : "Execute import"}
                          </Button>
                        </section>
                      ) : null}
                      {hasConflicts ? (
                        <section className="rounded-[15px] border border-amber-200 bg-amber-50/70 p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <h2 className="flex items-center gap-2 text-[16px] font-extrabold text-amber-950">
                            <AlertTriangle className="size-5" />
                            {" Conflicting records "}
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                              {selectableConflicts.length}
                            </span>
                          </h2>
                          <p className="mt-2 text-[13px] text-amber-950/80">
                            {" Only these records already exist. Non-conflicting package records always import. "}
                          </p>
                          <ul className="mt-3 max-h-72 divide-y divide-amber-200/80 overflow-y-auto rounded-[12px] border border-amber-200 bg-white text-[13px]">
                            {each(selectableConflicts, (conflict, index) => (
                              <li key={conflictId(conflict, index)} className="flex items-start gap-3 px-4 py-3">
                                {strategy === "replace_selected" && canExecute ? (
                                  <Checkbox
                                    className="mt-0.5"
                                    checked={isConflictSelected(conflict.id as string)}
                                    onUpdateChecked={(value: boolean) =>
                                      toggleConflict(conflict.id as string, value)
                                    }
                                  />
                                ) : null}
                                <div className="min-w-0">
                                  <p className="font-extrabold text-[#171626]">
                                    <span className="text-[#8a859f]">{conflict.field}</span>
                                    {" · "}
                                    {conflict.label || conflict.key || conflict.field}
                                  </p>
                                  <p className="mt-0.5 text-[12px] text-[#5b5674]">{conflict.message}</p>
                                </div>
                              </li>
                            ))}
                          </ul>
                        </section>
                      ) : null}
                      {canExecute && hasConflicts ? (
                        <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <h2 className="text-[16px] font-extrabold">What should happen to conflicts?</h2>
                          <p className="mt-1 text-[13px] text-[#5b5674]">
                            {
                              " New records always import. This choice applies only to the conflicts listed above. "
                            }
                          </p>
                          <div className="mt-4 flex flex-col gap-2.5">
                            <label
                              className={cx(
                                "flex cursor-pointer items-start gap-3 rounded-[12px] border px-4 py-3 transition",
                                cx(
                                  strategy === "skip"
                                    ? "border-violet-300 bg-[#fbf8ff]"
                                    : "border-[#efedf3] bg-white hover:bg-[#faf9fd]",
                                ),
                              )}
                            >
                              <input
                                checked={strategy === "skip"}
                                onChange={($event: any) => {
                                  bindings.strategy.value = "skip";
                                }}
                                type="radio"
                                value="skip"
                                className="mt-1"
                              />
                              <span>
                                <span className="block text-[13px] font-extrabold">Keep existing</span>
                                <span className="mt-0.5 block text-[12px] text-[#5b5674]">
                                  {" Leave conflicting records unchanged. Import everything else from the demo. "}
                                </span>
                              </span>
                            </label>
                            <label
                              className={cx(
                                "flex cursor-pointer items-start gap-3 rounded-[12px] border px-4 py-3 transition",
                                cx(
                                  strategy === "merge"
                                    ? "border-violet-300 bg-[#fbf8ff]"
                                    : "border-[#efedf3] bg-white hover:bg-[#faf9fd]",
                                ),
                              )}
                            >
                              <input
                                checked={strategy === "merge"}
                                onChange={($event: any) => {
                                  bindings.strategy.value = "merge";
                                }}
                                type="radio"
                                value="merge"
                                className="mt-1"
                              />
                              <span>
                                <span className="block text-[13px] font-extrabold">
                                  {" Merge demo into all conflicts "}
                                </span>
                                <span className="mt-0.5 block text-[12px] text-[#5b5674]">
                                  {
                                    " Update every conflicting page, post, term, menu, or setting with demo package data. "
                                  }
                                </span>
                              </span>
                            </label>
                            <label
                              className={cx(
                                "flex cursor-pointer items-start gap-3 rounded-[12px] border px-4 py-3 transition",
                                cx(
                                  strategy === "replace_selected"
                                    ? "border-violet-300 bg-[#fbf8ff]"
                                    : "border-[#efedf3] bg-white hover:bg-[#faf9fd]",
                                ),
                              )}
                            >
                              <input
                                checked={strategy === "replace_selected"}
                                onChange={($event: any) => {
                                  bindings.strategy.value = "replace_selected";
                                }}
                                type="radio"
                                value="replace_selected"
                                className="mt-1"
                              />
                              <span>
                                <span className="block text-[13px] font-extrabold">
                                  {" Choose which conflicts to replace "}
                                </span>
                                <span className="mt-0.5 block text-[12px] text-[#5b5674]">
                                  {
                                    " Check the conflicts above that should take demo data. Unchecked stay as they are. "
                                  }
                                </span>
                              </span>
                            </label>
                          </div>
                          {strategy === "replace_selected" ? (
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                className="h-9 rounded-[10px]"
                                onClick={selectAllConflicts}
                              >
                                {" Select all "}
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                className="h-9 rounded-[10px]"
                                onClick={clearConflictSelection}
                              >
                                {" Clear "}
                              </Button>
                              <span className="text-[12px] text-[#5b5674]">
                                {selectedConflictIds.length}
                                {" selected "}
                              </span>
                            </div>
                          ) : null}
                          <Button
                            className="mt-4 h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                            disabled={acting}
                            onClick={execute}
                          >
                            {acting ? <Loader2 className="mr-2 size-[17px] animate-spin" /> : null}{" "}
                            {acting ? "Importing…" : "Execute import"}
                          </Button>
                        </section>
                      ) : null}
                      {operation.status === "completed" ? (
                        <section className="rounded-[15px] border border-emerald-200 bg-emerald-50/70 px-5 py-4">
                          <div className="flex items-start gap-3">
                            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                            <div>
                              <p className="text-[14px] font-extrabold text-emerald-900">Import completed</p>
                              <p className="mt-1 text-[12px] leading-5 text-emerald-800/90">
                                {
                                  " New records from this package are live. You can roll back created records if needed. "
                                }
                              </p>
                            </div>
                          </div>
                        </section>
                      ) : null}
                      {operation.result ? (
                        <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <h2 className="text-[16px] font-extrabold">Result details</h2>
                          <pre className="mt-3 overflow-x-auto rounded-[12px] bg-[#f8f7fc] p-4 text-xs text-[#302d45]">
                            {JSON.stringify(operation.result, null, 2)}
                          </pre>
                          {operation.created_records ? (
                            <pre className="mt-3 overflow-x-auto rounded-[12px] bg-[#f8f7fc] p-4 text-xs text-[#302d45]">
                              {JSON.stringify(operation.created_records, null, 2)}
                            </pre>
                          ) : null}
                        </section>
                      ) : null}
                      {canRollback ? (
                        <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <h2 className="text-[16px] font-extrabold">Rollback</h2>
                          <p className="mt-1 text-[13px] leading-5 text-[#5b5674]">
                            {
                              " Removes records created by this import. Pre-existing website data is kept. Settings changes are not auto-reverted. "
                            }
                          </p>
                          <Button
                            variant="outline"
                            className="mt-4 h-10 rounded-[10px] border-red-200 bg-white px-4 text-[13px] text-red-600 hover:bg-red-50"
                            disabled={acting}
                            onClick={rollback}
                          >
                            <Undo2 className="mr-2 size-4" /> {acting ? "Rolling back…" : "Roll back import"}
                          </Button>
                        </section>
                      ) : null}
                    </div>
                    <aside className="space-y-4 xl:sticky xl:top-[78px]">
                      <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <h2 className="mb-3 text-[16px] font-extrabold">Import summary</h2>
                        <dl className="space-y-3 text-[13px]">
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#8a859f]">Status</dt>
                            <dd>
                              <span
                                className={cx(
                                  "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                                  cx(starterStatusBadgeClass(statusMeta.tone)),
                                )}
                              >
                                {statusMeta.label}
                              </span>
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#8a859f]">Package</dt>
                            <dd className="truncate font-semibold">{operation.package_id || "—"}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#8a859f]">Version</dt>
                            <dd className="font-semibold">
                              {operation.package_version ? `v${operation.package_version}` : "—"}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#8a859f]">Strategy</dt>
                            <dd className="font-semibold">{operation.strategy || strategy}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#8a859f]">Conflicts</dt>
                            <dd className="font-semibold">{operation.conflicts?.length ?? 0}</dd>
                          </div>
                        </dl>
                      </section>
                      <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <h2 className="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                          <Lightbulb className="size-5 text-violet-700" />
                          {" Before you import "}
                        </h2>
                        <ul className="space-y-2.5 text-[12px] leading-[18px]">
                          <li className="flex gap-2.5">
                            <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                            {" Review conflicts carefully when content already exists. "}
                          </li>
                          <li className="flex gap-2.5">
                            <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                            {" Install themes separately if the package only references one. "}
                          </li>
                          <li className="flex gap-2.5">
                            <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                            {" You can roll back created records after a successful import. "}
                          </li>
                        </ul>
                      </section>
                    </aside>
                  </div>
                </>
              ) : null}
            </main>
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Show;
