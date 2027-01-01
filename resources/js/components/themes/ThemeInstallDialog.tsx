import { screen, viewValues, scopeRef, each, cssStyle } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/controls";
import { adminUrl } from "@/lib/admin-url";
import { formatBytes } from "@/lib/format";
import { ApiClientError } from "@/lib/api";
import { installTheme } from "@/lib/themes-api";
import { notifyApiError } from "@core/notifications/index";
import type { ThemeInstallResult } from "@/types/themes";
import { Link } from "@inertiajs/react";

import { AlertTriangle, Check, CheckCircle2, FileArchive, Loader2, Upload, XCircle } from "lucide-react";
import { derived, cleanupEffect, field, observe } from "@/model";

const ThemeInstallDialog = screen(function ThemeInstallDialogController(ctx) {
  type FlowStep = "select" | "confirm" | "working" | "success" | "error";
  type PipelineKey = "upload" | "validate" | "import" | "register" | "activate";
  type PipelineStatus = "pending" | "active" | "done" | "error";
  const props = ctx.inputs<{
    open: boolean;
    canActivate?: boolean;
  }>();
  const emit = ctx.emit;
  const MAX_PACKAGE_HINT = "50 MB";
  const step = field<FlowStep>("select");
  const file = field<File | null>(null);
  const activateOnInstall = field(true);
  const dragging = field(false);
  const uploadPercent = field(0);
  const errorMessage = field<string | null>(null);
  const result = field<ThemeInstallResult | null>(null);
  const fileInput = field<HTMLInputElement | null>(null);
  const abortController = field<AbortController | null>(null);
  const pipelineTimer = field<ReturnType<typeof setTimeout> | null>(null);
  const pipeline = field<Record<PipelineKey, PipelineStatus>>({
    upload: "pending",
    validate: "pending",
    import: "pending",
    register: "pending",
    activate: "pending",
  });
  const pipelineSteps = derived(() => {
    const rows: Array<{ key: PipelineKey; label: string; detail: string }> = [
      { key: "upload", label: "Upload package", detail: "Sending ZIP to the server" },
      { key: "validate", label: "Validate & extract", detail: "Checksums, paths, and manifest" },
      { key: "import", label: "Import templates", detail: "Theme Builder documents and assets" },
      { key: "register", label: "Register theme", detail: "Add package to the theme library" },
    ];
    if (activateOnInstall.value) {
      rows.push({ key: "activate", label: "Activate theme", detail: "Make this the live site theme" });
    }
    return rows;
  });
  const busy = derived(() => step.value === "working");
  const canClose = derived(() => !busy.value);
  const statusLabel = derived(() => {
    switch (step.value) {
      case "select":
        return "Choose a theme package";
      case "confirm":
        return "Confirm install";
      case "working":
        return "Installing theme…";
      case "success":
        return "Theme installed";
      case "error":
        return "Install failed";
      default:
        return "Upload theme";
    }
  });
  function setOpen(open: boolean) {
    if (!open && busy.value) {
      return;
    }
    emit("update:open", open);
  }
  function resetState() {
    clearPipelineTimer();
    abortController.value?.abort();
    abortController.value = null;
    step.value = "select";
    file.value = null;
    activateOnInstall.value = Boolean(props.canActivate);
    dragging.value = false;
    uploadPercent.value = 0;
    errorMessage.value = null;
    result.value = null;
    pipeline.value = {
      upload: "pending",
      validate: "pending",
      import: "pending",
      register: "pending",
      activate: "pending",
    };
    if (fileInput.value) {
      fileInput.value.value = "";
    }
  }
  function clearPipelineTimer() {
    if (pipelineTimer.value) {
      clearTimeout(pipelineTimer.value);
      pipelineTimer.value = null;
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
    if (!candidate) {
      return;
    }
    if (!isZip(candidate)) {
      errorMessage.value = "Choose a .zip theme package.";
      step.value = "error";
      return;
    }
    file.value = candidate;
    errorMessage.value = null;
    step.value = "confirm";
  }
  function clearSelectedFile() {
    file.value = null;
    step.value = "select";
    dragging.value = false;
    if (fileInput.value) {
      fileInput.value.value = "";
    }
  }
  function onFileChange(event: Event) {
    const input = event.target as HTMLInputElement;
    acceptFile(input.files?.[0]);
  }
  function onDrop(event: DragEvent) {
    event.preventDefault();
    dragging.value = false;
    if (busy.value) {
      return;
    }
    acceptFile(event.dataTransfer?.files?.[0]);
  }
  function markPipeline(active: PipelineKey, doneBefore: PipelineKey[] = []) {
    const next = { ...pipeline.value };
    for (const key of doneBefore) {
      next[key] = "done";
    }
    for (const key of Object.keys(next) as PipelineKey[]) {
      if (next[key] === "active") {
        next[key] = "pending";
      }
    }
    next[active] = "active";
    pipeline.value = next;
  }
  function scheduleServerPipeline() {
    clearPipelineTimer();
    markPipeline("validate", ["upload"]);
    pipelineTimer.value = setTimeout(() => {
      markPipeline("import", ["upload", "validate"]);
      pipelineTimer.value = setTimeout(() => {
        markPipeline("register", ["upload", "validate", "import"]);
        if (activateOnInstall.value) {
          pipelineTimer.value = setTimeout(() => {
            markPipeline("activate", ["upload", "validate", "import", "register"]);
          }, 450);
        }
      }, 450);
    }, 400);
  }
  function finishPipelineSuccess() {
    clearPipelineTimer();
    const next = { ...pipeline.value };
    for (const key of Object.keys(next) as PipelineKey[]) {
      if (!activateOnInstall.value && key === "activate") {
        next[key] = "pending";
        continue;
      }
      next[key] = "done";
    }
    pipeline.value = next;
  }
  function finishPipelineError() {
    clearPipelineTimer();
    const next = { ...pipeline.value };
    for (const key of Object.keys(next) as PipelineKey[]) {
      if (next[key] === "active") {
        next[key] = "error";
      }
    }
    pipeline.value = next;
  }
  async function startInstall() {
    if (!file.value || busy.value) {
      return;
    }

    step.value = "working";
    errorMessage.value = null;
    result.value = null;
    uploadPercent.value = 0;
    pipeline.value = {
      upload: "active",
      validate: "pending",
      import: "pending",
      register: "pending",
      activate: "pending",
    };

    const controller = new AbortController();
    abortController.value = controller;

    try {
      const installed = await installTheme(file.value, {
        activate: activateOnInstall.value && Boolean(props.canActivate),
        signal: controller.signal,
        onProgress: (percent) => {
          uploadPercent.value = percent;
          if (percent >= 100) {
            scheduleServerPipeline();
          } else {
            markPipeline("upload");
          }
        },
      });
      finishPipelineSuccess();
      uploadPercent.value = 100;
      result.value = installed;
      step.value = "success";
      emit("installed", installed);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      if (!(err instanceof ApiClientError && err.code === "ABORTED")) {
        notifyApiError(err, { fallback: "Theme installation failed.", dedupeKey: "theme-install" });
      }
      finishPipelineError();
      if (err instanceof ApiClientError) {
        const detail = err.fields[0]?.message;
        errorMessage.value = detail && detail !== err.message ? `${err.message} ${detail}` : err.message;
      } else {
        errorMessage.value = err instanceof Error ? err.message : "Theme installation failed.";
      }
      step.value = "error";
    } finally {
      abortController.value = null;
    }
  }
  function cancelWorking() {
    abortController.value?.abort();
    abortController.value = null;
    clearPipelineTimer();
    step.value = "confirm";
    uploadPercent.value = 0;
    pipeline.value = {
      upload: "pending",
      validate: "pending",
      import: "pending",
      register: "pending",
      activate: "pending",
    };
  }
  function tryAgain() {
    errorMessage.value = null;
    result.value = null;
    uploadPercent.value = 0;
    pipeline.value = {
      upload: "pending",
      validate: "pending",
      import: "pending",
      register: "pending",
      activate: "pending",
    };
    step.value = file.value ? "confirm" : "select";
  }
  function closeDialog() {
    if (!canClose.value) {
      return;
    }
    setOpen(false);
  }
  observe(
    () => props.open,
    (open) => {
      if (open) {
        resetState();
      } else {
        clearPipelineTimer();
        abortController.value?.abort();
        abortController.value = null;
      }
    },
  );
  cleanupEffect(() => {
    clearPipelineTimer();
    abortController.value?.abort();
  });
  const bindings = {
    props,
    emit,
    MAX_PACKAGE_HINT,
    step,
    file,
    activateOnInstall,
    dragging,
    uploadPercent,
    errorMessage,
    result,
    fileInput,
    abortController,
    pipelineTimer,
    pipeline,
    pipelineSteps,
    busy,
    canClose,
    statusLabel,
  };
  return ($slots) => {
    const {
      props,
      emit,
      MAX_PACKAGE_HINT,
      step,
      file,
      activateOnInstall,
      dragging,
      uploadPercent,
      errorMessage,
      result,
      fileInput,
      abortController,
      pipelineTimer,
      pipeline,
      pipelineSteps,
      busy,
      canClose,
      statusLabel,
    } = viewValues(bindings);
    const { open, canActivate } = props;
    return (
      <>
        <Dialog open={open} onUpdateOpen={setOpen}>
          <DialogContent className="gap-0 rounded-[13px] border-[#e5e1ed] p-0 sm:max-w-lg">
            <DialogHeader className="space-y-1 border-b border-[#efeaf8] px-6 py-5 text-left">
              <DialogTitle className="text-[18px] font-extrabold tracking-tight text-[#171626]">
                {statusLabel}
              </DialogTitle>
              <DialogDescription className="text-[13px] text-slate-600">
                {" Upload a Branble theme ZIP. Packages are validated before templates are imported. "}
              </DialogDescription>
            </DialogHeader>
            <div
              className={cx(
                "space-y-4 px-6 pb-5",
                cx(file && (step === "select" || step === "confirm") ? "pt-3" : "pt-5"),
              )}
            >
              {step === "working" || step === "success" || step === "error" ? (
                <ol className="space-y-2.5">
                  {each(pipelineSteps, (row, __index) => (
                    <li
                      key={row.key}
                      className={cx(
                        "flex items-start gap-3 rounded-[10px] border px-3 py-2.5",
                        cx({
                          "border-violet-200 bg-[#f8f4ff]": pipeline[row.key] === "active",
                          "border-emerald-200 bg-emerald-50/60": pipeline[row.key] === "done",
                          "border-red-200 bg-red-50/70": pipeline[row.key] === "error",
                          "border-[#ece8f3] bg-white": pipeline[row.key] === "pending",
                        }),
                      )}
                    >
                      <span
                        className={cx(
                          "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full",
                          cx({
                            "bg-violet-600 text-white": pipeline[row.key] === "active",
                            "bg-emerald-500 text-white": pipeline[row.key] === "done",
                            "bg-red-500 text-white": pipeline[row.key] === "error",
                            "bg-[#efeaf8] text-slate-500": pipeline[row.key] === "pending",
                          }),
                        )}
                      >
                        {pipeline[row.key] === "active" ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : pipeline[row.key] === "done" ? (
                          <Check className="size-3.5" />
                        ) : pipeline[row.key] === "error" ? (
                          <XCircle className="size-3.5" />
                        ) : (
                          <span className="size-1.5 rounded-full bg-slate-400" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-[#171626]">{row.label}</p>
                        <p className="text-[12px] text-slate-500">{row.detail}</p>
                        {row.key === "upload" && step === "working" ? (
                          <div className="mt-2">
                            <div className="h-1.5 overflow-hidden rounded-full bg-[#ebe6f5]">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#8b35f2] to-[#641ddb] transition-[width] duration-200"
                                style={cssStyle({ width: `${uploadPercent}%` })}
                              />
                            </div>
                            <p className="mt-1 text-[11px] font-medium text-slate-500">
                              {uploadPercent}% uploaded
                            </p>
                          </div>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : null}
              {step === "select" || step === "confirm" ? (
                <>
                  <input
                    ref={scopeRef(bindings.fileInput)}
                    type="file"
                    accept=".zip,application/zip,application/x-zip-compressed"
                    className="hidden"
                    onChange={(event: any) => onFileChange(event.nativeEvent)}
                  />
                  {!file ? (
                    <div
                      className={cx(
                        "rounded-[12px] border border-dashed px-4 py-8 text-center transition",
                        cx(dragging ? "border-violet-500 bg-[#f7f2ff]" : "border-[#d9d3e7] bg-[#fcfbfe]"),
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
                      <div className="mx-auto mb-3 grid size-12 place-items-center rounded-[12px] bg-[#efe6ff] text-violet-700">
                        <Upload className="size-6" />
                      </div>
                      <p className="text-[14px] font-semibold text-[#171626]">Drop a theme ZIP here</p>
                      <p className="mt-1 text-[12px] text-slate-500">
                        {"or choose a file · max "}
                        {MAX_PACKAGE_HINT}
                        {" · .zip only"}
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        className="mt-4 h-10 rounded-[10px] border-[#d9d5e7]"
                        onClick={($event: any) => {
                          fileInput?.click();
                        }}
                      >
                        {" Choose file "}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 rounded-[11px] border border-[#e5e1ed] bg-white px-3.5 py-3">
                      <span className="grid size-10 place-items-center rounded-[10px] bg-[#f3ecff] text-violet-700">
                        <FileArchive className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-[#171626]">{file.name}</p>
                        <p className="text-[12px] text-slate-500">
                          {formatBytes(file.size)}
                          {" · ZIP theme package"}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-8 rounded-[8px] px-2.5 text-xs"
                        onClick={clearSelectedFile}
                      >
                        {" Change "}
                      </Button>
                    </div>
                  )}
                  {file && canActivate ? (
                    <label className="flex cursor-pointer items-start gap-3 rounded-[11px] border border-[#e5e1ed] bg-[#fbfaff] px-3.5 py-3">
                      <Checkbox
                        checked={activateOnInstall}
                        onUpdateChecked={($value: any) => {
                          bindings.activateOnInstall.value = $value;
                        }}
                        className="mt-0.5"
                      />
                      <span>
                        <span className="block text-[13px] font-semibold text-[#171626]">
                          Activate after install
                        </span>
                        <span className="mt-0.5 block text-[12px] text-slate-500">
                          {
                            " Replaces the current active theme. You can activate later from the theme details page. "
                          }
                        </span>
                      </span>
                    </label>
                  ) : null}
                </>
              ) : null}
              {step === "success" && result ? (
                <div className="rounded-[12px] border border-emerald-200 bg-emerald-50/70 px-4 py-3">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-emerald-900">{result.theme.name}</p>
                      <p className="mt-0.5 text-[12px] text-emerald-800/80">
                        {" v"}
                        {result.theme.version}{" "}
                        {result.report?.templates_imported != null ? (
                          <span>
                            {" · "}
                            {String(result.report.templates_imported)}
                            {" templates imported "}
                          </span>
                        ) : null}
                        {result.theme.is_active ? (
                          <span>{" · activated"}</span>
                        ) : (
                          <span>{" · installed inactive"}</span>
                        )}
                      </p>
                      {result.compatibility?.warnings?.length ? (
                        <ul className="mt-2 space-y-1 text-[12px] text-amber-800">
                          {each(result.compatibility.warnings.slice(0, 3), (warning, index) => (
                            <li key={index} className="flex gap-1.5">
                              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                              <span>{warning.message}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : null}
              {step === "error" && errorMessage ? (
                <div className="rounded-[12px] border border-red-200 bg-red-50 px-4 py-3">
                  <div className="flex items-start gap-3">
                    <XCircle className="mt-0.5 size-5 shrink-0 text-red-600" />
                    <div>
                      <p className="text-[13px] font-semibold text-red-900">Could not install this package</p>
                      <p className="mt-1 text-[12px] leading-5 text-red-800">{errorMessage}</p>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
            <DialogFooter className="gap-2 border-t border-[#efeaf8] px-6 py-4 sm:justify-end">
              {step === "select" ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-[10px] border-[#d9d5e7]"
                    onClick={closeDialog}
                  >
                    Cancel
                  </Button>
                </>
              ) : step === "confirm" ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-[10px] border-[#d9d5e7]"
                    onClick={closeDialog}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    className="rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] shadow-none"
                    disabled={!file}
                    onClick={startInstall}
                  >
                    {" Install theme "}
                  </Button>
                </>
              ) : step === "working" ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-[10px] border-[#d9d5e7]"
                    onClick={cancelWorking}
                  >
                    {" Cancel upload "}
                  </Button>
                </>
              ) : step === "success" && result ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-[10px] border-[#d9d5e7]"
                    onClick={closeDialog}
                  >
                    Done
                  </Button>
                  <Button
                    asChild
                    className="rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] shadow-none"
                  >
                    <Link href={adminUrl(`/themes/${result.theme.id}`)}>View theme</Link>
                  </Button>
                </>
              ) : step === "error" ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-[10px] border-[#d9d5e7]"
                    onClick={closeDialog}
                  >
                    Close
                  </Button>
                  <Button
                    type="button"
                    className="rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] shadow-none"
                    onClick={tryAgain}
                  >
                    {" Try again "}
                  </Button>
                </>
              ) : null}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  };
});
export default ThemeInstallDialog;
