import { screen, viewValues, scopeRef, each, cssStyle } from "@/model";
import { cn as cx } from "@/lib/utils";
import ThemeAlertBanner from "@/components/themes/ThemeAlertBanner";
import { starterStatusBadgeClass, starterStatusMeta } from "@/components/themes/starter-status";
import { Button } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import { formatBytes } from "@/lib/format";
import { inspectStarterPackage, listStarterImports } from "@/lib/themes-api";
import type { StarterImportOperation } from "@/types/themes";
import { Head, Link, router } from "@inertiajs/react";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  FileArchive,
  History,
  Layers3,
  Lightbulb,
  Loader2,
  Upload,
} from "lucide-react";
import { derived, mount, field } from "@/model";

const Index = screen(function IndexController(ctx) {
  const { canViewStarterSites, canImportStarterSites } = useCmsPermissions();
  const items = field<StarterImportOperation[]>([]);
  const loading = field(true);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const inspecting = field(false);
  const uploadPercent = field(0);
  const selectedFile = field<File | null>(null);
  const dragging = field(false);
  const fileInput = field<HTMLInputElement | null>(null);
  const flowHint = derived(() => {
    if (inspecting.value) {
      return `Inspecting package… ${uploadPercent.value}%`;
    }
    if (selectedFile.value) {
      return `${selectedFile.value.name} · ${formatBytes(selectedFile.value.size)}`;
    }
    return "ZIP packages are validated before anything is written to your site.";
  });
  const readyCount = derived(
    () => items.value.filter((row) => row.status === "previewed" || row.status === "inspected").length,
  );
  const completedCount = derived(() => items.value.filter((row) => row.status === "completed").length);
  async function load() {
    if (!canViewStarterSites.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      const result = await listStarterImports();
      items.value = result.items;
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load import history.";
      }
    } finally {
      loading.value = false;
    }
  }
  function isZip(candidate: File): boolean {
    const name = candidate.name.toLowerCase();
    return (
      name.endsWith(".zip") ||
      candidate.type === "application/zip" ||
      candidate.type === "application/x-zip-compressed"
    );
  }
  function acceptFile(candidate: File | null | undefined) {
    if (!candidate || inspecting.value) {
      return;
    }
    if (!isZip(candidate)) {
      error.value = "Choose a .zip starter website package.";
      return;
    }
    selectedFile.value = candidate;
    error.value = null;
    void runInspect(candidate);
  }
  async function runInspect(file: File) {
    if (!canImportStarterSites.value) {
      return;
    }
    inspecting.value = true;
    uploadPercent.value = 0;
    error.value = null;
    try {
      const operation = await inspectStarterPackage(file, {
        onProgress: (percent) => {
          uploadPercent.value = percent;
        },
      });
      router.visit(adminUrl(`/themes/starters/${operation.id}`));
    } catch (err) {
      error.value =
        err instanceof ApiClientError
          ? err.message
          : err instanceof Error
            ? err.message
            : (err as { error?: { message?: string } })?.error?.message || "Inspection failed.";
      inspecting.value = false;
      selectedFile.value = null;
      if (fileInput.value) {
        fileInput.value.value = "";
      }
    }
  }
  function onFileChange(event: Event) {
    const input = event.target as HTMLInputElement;
    acceptFile(input.files?.[0]);
  }
  function onDrop(event: DragEvent) {
    event.preventDefault();
    dragging.value = false;
    acceptFile(event.dataTransfer?.files?.[0]);
  }
  function clearSelectedFile() {
    if (inspecting.value) {
      return;
    }
    selectedFile.value = null;
    dragging.value = false;
    if (fileInput.value) {
      fileInput.value.value = "";
    }
  }
  function formatWhen(value: string | null) {
    if (!value) {
      return "—";
    }
    try {
      return new Date(value).toLocaleString();
    } catch {
      return value;
    }
  }
  mount(() => {
    void load();
  });
  const bindings = {
    canViewStarterSites,
    canImportStarterSites,
    items,
    loading,
    forbidden,
    error,
    inspecting,
    uploadPercent,
    selectedFile,
    dragging,
    fileInput,
    flowHint,
    readyCount,
    completedCount,
  };
  return ($slots) => {
    const {
      canViewStarterSites,
      canImportStarterSites,
      items,
      loading,
      forbidden,
      error,
      inspecting,
      uploadPercent,
      selectedFile,
      dragging,
      fileInput,
      flowHint,
      readyCount,
      completedCount,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Demo / starter import" />
        <AppLayout>
          <div className="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main className="mx-auto min-h-[calc(100vh-62px)] max-w-[1700px] bg-[#f8f7fb] p-4 text-[#17152b] md:p-6 xl:p-7">
              <div className="mb-5">
                <Link
                  href={adminUrl("/themes")}
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5b5674] hover:text-violet-700"
                >
                  <ArrowLeft className="size-4" />
                  {" Back to Themes "}
                </Link>
              </div>
              <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-4">
                  <div className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#efe6ff] text-violet-700">
                    <Layers3 className="size-[22px]" />
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-[22px] font-extrabold leading-tight tracking-[-.03em]">
                      {" Demo / starter import "}
                    </h1>
                    <p className="mt-1 text-[14px] font-medium text-[#4b4663]">
                      {" Upload a starter ZIP, review what it will create, then import demo content safely. "}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <Button
                    variant="outline"
                    className="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                    asChild
                  >
                    <Link href={adminUrl("/themes")}>Themes</Link>
                  </Button>
                  {canImportStarterSites ? (
                    <Button
                      className="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                      disabled={inspecting}
                      onClick={($event: any) => {
                        fileInput?.click();
                      }}
                    >
                      {inspecting ? (
                        <Loader2 className="mr-2 size-[17px] animate-spin" />
                      ) : (
                        <Upload className="mr-2 size-[17px]" />
                      )}{" "}
                      {inspecting ? "Inspecting…" : "Upload demo package"}
                    </Button>
                  ) : null}
                  <input
                    ref={scopeRef(bindings.fileInput)}
                    type="file"
                    accept=".zip,application/zip,application/x-zip-compressed"
                    className="hidden"
                    onChange={(event: any) => onFileChange(event.nativeEvent)}
                  />
                </div>
              </header>
              {forbidden || error ? (
                <div className="mb-4 space-y-2">
                  {forbidden ? (
                    <ThemeAlertBanner
                      variant="error"
                      title="Permission required"
                      message="You do not have permission to view starter imports."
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
                </div>
              ) : null}
              <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                <div className="min-w-0 space-y-4">
                  {canImportStarterSites ? (
                    <section className="overflow-hidden rounded-[15px] border border-[#e5e1ed] bg-white shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                      <div className="border-b border-[#efedf3] bg-gradient-to-r from-white to-[#f4edff] px-5 py-4 md:px-6">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-violet-700">
                          Step 1 of 4
                        </p>
                        <h2 className="mt-1 text-[18px] font-extrabold tracking-tight">Upload starter package</h2>
                        <p className="mt-1 text-[13px] text-[#5b5674]">
                          {" Nothing is written until you review the preview and execute the import. "}
                        </p>
                      </div>
                      <div className="p-5 md:p-6">
                        {!selectedFile ? (
                          <div
                            className={cx(
                              "rounded-[14px] border-2 border-dashed px-5 py-10 text-center transition",
                              cx(
                                dragging
                                  ? "border-violet-500 bg-[#f7f2ff]"
                                  : "border-[#d9d3e7] bg-[#faf9fd] hover:border-violet-300 hover:bg-[#fbf8ff]",
                              ),
                            )}
                            onDragEnter={($event: any) => {
                              $event.preventDefault();
                              bindings.dragging.value = true;
                            }}
                            onDragOver={($event: any) => {
                              $event.preventDefault();
                              bindings.dragging.value = true;
                            }}
                            onDragLeave={($event: any) => {
                              $event.preventDefault();
                              bindings.dragging.value = false;
                            }}
                            onDrop={(event: any) => onDrop(event.nativeEvent)}
                          >
                            <span className="mx-auto grid size-14 place-items-center rounded-[16px] bg-[#efe6ff] text-violet-700">
                              <FileArchive className="size-7" />
                            </span>
                            <p className="mt-4 text-[16px] font-extrabold text-[#171626]">
                              {" Drop a demo / starter ZIP here "}
                            </p>
                            <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-5 text-[#5b5674]">
                              {flowHint}
                            </p>
                            <Button
                              type="button"
                              className="mt-5 h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                              disabled={inspecting}
                              onClick={($event: any) => {
                                fileInput?.click();
                              }}
                            >
                              <Upload className="mr-2 size-[17px]" />
                              {" Choose ZIP file "}
                            </Button>
                          </div>
                        ) : (
                          <div className="rounded-[14px] border border-[#e5e1ed] bg-[#faf9fd] px-4 py-4 md:px-5">
                            <div className="flex flex-wrap items-center gap-3">
                              <span className="grid size-12 place-items-center rounded-[12px] bg-[#efe6ff] text-violet-700">
                                {inspecting ? (
                                  <Loader2 className="size-5 animate-spin" />
                                ) : (
                                  <FileArchive className="size-5" />
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[14px] font-extrabold text-[#171626]">
                                  {selectedFile.name}
                                </p>
                                <p className="mt-0.5 text-[12px] text-[#5b5674]">{flowHint}</p>
                                {inspecting ? (
                                  <div className="mt-3 max-w-lg">
                                    <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#5b5674]">
                                      <span>{"Uploading & inspecting"}</span>
                                      <span>{uploadPercent}%</span>
                                    </div>
                                    <div className="h-2 overflow-hidden rounded-full bg-[#ebe6f5]">
                                      <div
                                        className="h-full rounded-full bg-gradient-to-r from-[#8b35f2] to-[#641ddb] transition-[width]"
                                        style={cssStyle({ width: `${uploadPercent}%` })}
                                      />
                                    </div>
                                  </div>
                                ) : null}
                              </div>
                              {!inspecting ? (
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="h-9 rounded-[8px] border-[#ded9eb] bg-white px-3 text-[12px]"
                                  onClick={clearSelectedFile}
                                >
                                  {" Change file "}
                                </Button>
                              ) : null}
                            </div>
                          </div>
                        )}
                        <ol className="mt-5 grid gap-2 sm:grid-cols-4">
                          {each(
                            [
                              { label: "Upload", detail: "Select ZIP" },
                              { label: "Inspect", detail: "Validate package" },
                              { label: "Review", detail: "Counts & conflicts" },
                              { label: "Import", detail: "Write content" },
                            ],
                            (step, index) => (
                              <li
                                key={step.label}
                                className={cx(
                                  "rounded-[12px] border px-3 py-3",
                                  cx(
                                    index === 0 || (index === 1 && inspecting)
                                      ? "border-violet-200 bg-[#f8f4ff]"
                                      : "border-[#efedf3] bg-white",
                                  ),
                                )}
                              >
                                <p className="text-[12px] font-extrabold text-[#171626]">
                                  {index + 1}
                                  {". "}
                                  {step.label}
                                </p>
                                <p className="mt-0.5 text-[11px] text-[#8a859f]">{step.detail}</p>
                              </li>
                            ),
                          )}
                        </ol>
                      </div>
                    </section>
                  ) : !forbidden ? (
                    <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                      <h2 className="text-[16px] font-extrabold">Import permission required</h2>
                      <p className="mt-2 text-[13px] leading-5 text-[#5b5674]">
                        {" You can view import history, but uploading a demo package needs the "}
                        <code className="rounded bg-[#f1eff7] px-1.5 py-0.5 text-[12px]">
                          starter_sites.import
                        </code>
                        {" permission. "}
                      </p>
                    </section>
                  ) : null}
                  <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <h2 className="flex items-center gap-2 text-[16px] font-extrabold">
                          <History className="size-5 text-violet-700" />
                          {" Import history "}
                        </h2>
                        <p className="mt-1 text-[13px] text-[#5b5674]">
                          {" Continue unfinished imports or reopen completed ones. "}
                        </p>
                      </div>
                      {!loading && !forbidden ? (
                        <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                          <span className="rounded-full bg-[#f1eff7] px-2.5 py-1 text-[#4b4663]">
                            {items.length}
                            {" total "}
                          </span>
                          {readyCount ? (
                            <span className="rounded-full bg-[#efe6ff] px-2.5 py-1 text-violet-800">
                              {readyCount}
                              {" ready "}
                            </span>
                          ) : null}
                          {completedCount ? (
                            <span className="rounded-full bg-[#d8fbe3] px-2.5 py-1 text-[#087536]">
                              {completedCount}
                              {" completed "}
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                    {loading ? (
                      <div className="space-y-3">
                        <Skeleton className="h-[72px] w-full rounded-[12px]" />
                        <Skeleton className="h-[72px] w-full rounded-[12px]" />
                        <Skeleton className="h-[72px] w-full rounded-[12px]" />
                      </div>
                    ) : !forbidden && items.length === 0 ? (
                      <div className="rounded-[12px] border border-dashed border-[#dfdbea] bg-[#faf9fd] px-4 py-10 text-center">
                        <span className="mx-auto grid size-12 place-items-center rounded-[14px] bg-[#efe6ff] text-violet-700">
                          <FileArchive className="size-6" />
                        </span>
                        <p className="mt-3 text-[14px] font-extrabold text-[#171626]">No starter imports yet</p>
                        <p className="mx-auto mt-1 max-w-sm text-[13px] text-[#5b5674]">
                          {" Upload a package to inspect pages, posts, menus, and settings before importing. "}
                        </p>
                        {canImportStarterSites ? (
                          <Button
                            className="mt-4 h-10 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px]"
                            onClick={($event: any) => {
                              fileInput?.click();
                            }}
                          >
                            <Upload className="mr-2 size-4" />
                            {" Upload your first package "}
                          </Button>
                        ) : null}
                      </div>
                    ) : !forbidden ? (
                      <ul className="divide-y divide-[#efedf3] overflow-hidden rounded-[12px] border border-[#efedf3]">
                        {each(items, (row, __index) => (
                          <li
                            key={row.id}
                            className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3.5 transition hover:bg-[#fbf8ff]"
                          >
                            <div className="min-w-0">
                              <Link
                                href={adminUrl(`/themes/starters/${row.id}`)}
                                className="truncate text-[14px] font-extrabold text-[#171626] hover:text-violet-700"
                              >
                                {row.package_name || row.package_id || "Starter package"}
                              </Link>
                              <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-[#5b5674]">
                                <span
                                  className={cx(
                                    "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                                    cx(starterStatusBadgeClass(starterStatusMeta(row.status).tone)),
                                  )}
                                >
                                  {starterStatusMeta(row.status).label}
                                </span>
                                {row.package_version ? <span>v{row.package_version}</span> : null}
                                <span>
                                  {"· "}
                                  {formatWhen(row.updated_at || row.created_at)}
                                </span>
                              </p>
                            </div>
                            <Button
                              asChild
                              variant="outline"
                              className="h-9 rounded-[8px] border-[#ded9eb] bg-white px-3 text-[12px] font-semibold"
                            >
                              <Link href={adminUrl(`/themes/starters/${row.id}`)}>
                                {row.status === "previewed" || row.status === "inspected" ? "Continue" : "Open"}{" "}
                                <ArrowRight className="ml-1.5 size-3.5" />
                              </Link>
                            </Button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </section>
                </div>
                <aside className="space-y-4 xl:sticky xl:top-[78px]">
                  <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                    <h2 className="mb-3 text-[16px] font-extrabold">How import works</h2>
                    <ol className="space-y-3">
                      {each(
                        [
                          "Upload a validated starter ZIP package.",
                          "Inspect the manifest without changing the site.",
                          "Review counts and any conflicts.",
                          "Choose Keep, Merge, or pick conflicts to replace.",
                        ],
                        (step, index) => (
                          <li key={step} className="flex gap-3">
                            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#efe6ff] text-[12px] font-extrabold text-violet-800">
                              {index + 1}
                            </span>
                            <p className="text-[13px] leading-5 text-[#302d45]">{step}</p>
                          </li>
                        ),
                      )}
                    </ol>
                    <Link
                      href={adminUrl("/themes")}
                      className="mt-4 flex h-10 items-center gap-2 text-[13px] font-semibold text-violet-700 hover:underline"
                    >
                      {" Browse installed themes "}
                      <ChevronRight className="size-4" />
                    </Link>
                  </section>
                  <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                    <h2 className="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                      <Lightbulb className="size-5 text-violet-700" />
                      {" Import tips "}
                    </h2>
                    <ul className="space-y-2.5 text-[12px] leading-[18px]">
                      <li className="flex gap-2.5">
                        <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                        {" Inspection never mutates pages, menus, or settings. "}
                      </li>
                      <li className="flex gap-2.5">
                        <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                        {" Skip conflicts keeps existing slugs and keys unchanged. "}
                      </li>
                      <li className="flex gap-2.5">
                        <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                        {" Rollback removes only records created by that import. "}
                      </li>
                    </ul>
                  </section>
                </aside>
              </div>
            </main>
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Index;
