import { screen, viewValues } from "@/model";
import { cn as cx } from "@/lib/utils";
import type { ThemeFileContents } from "@/lib/theme-files-api";
import { Check, Download, FileText, History, Pencil, RotateCcw, Search, ShieldCheck, X } from "lucide-react";

const ThemeFileInfoPanel = screen(function ThemeFileInfoPanelController(ctx) {
  const inputProps = ctx.inputs<{
    file: ThemeFileContents | null;
    dirty: boolean;
    saving: boolean;
    canUpdate: boolean;
    canExport: boolean;
  }>();
  const emit = ctx.emit;
  function formatSize(size: number) {
    if (size < 1024) return `${size} B`;
    const kb = size / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB (${size.toLocaleString()} bytes)`;
    return `${(kb / 1024).toFixed(1)} MB (${size.toLocaleString()} bytes)`;
  }
  function formatDate(value: string | undefined) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }
  const bindings = { emit };
  return ($slots) => {
    const { emit } = viewValues(bindings);
    const { file, dirty, saving, canUpdate, canExport } = inputProps;
    return (
      <>
        <aside className="flex h-full w-[272px] shrink-0 flex-col overflow-hidden border-l border-[#eceaf2] bg-white">
          <div className="theme-files-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4">
            <div className="mb-5">
              <div className="mb-3 flex items-center gap-2 text-[13px] font-bold text-[#1b1730]">
                <FileText className="size-4 text-violet-600" />
                {" File Information "}
              </div>
              {file ? (
                <dl className="space-y-2.5 text-[12px]">
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#8a84a0]">Name</dt>
                    <dd className="truncate font-medium text-[#241f38]">{file.name}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#8a84a0]">Path</dt>
                    <dd className="truncate font-medium text-[#241f38]" title={file.path}>
                      {file.path}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#8a84a0]">Type</dt>
                    <dd className="font-medium text-[#241f38]">{file.type_label}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#8a84a0]">Size</dt>
                    <dd className="font-medium text-[#241f38]">{formatSize(file.size)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#8a84a0]">Modified</dt>
                    <dd className="text-right font-medium text-[#241f38]">{formatDate(file.modified_at)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#8a84a0]">Theme</dt>
                    <dd className="truncate font-medium text-[#241f38]">
                      {file.theme.name}
                      {" v"}
                      {file.theme.version}
                    </dd>
                  </div>
                  <div>
                    <span
                      className={cx(
                        "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold",
                        cx(file.editable ? "bg-[#e8f8ee] text-green-800" : "bg-[#f4f2f8] text-[#6d687c]"),
                      )}
                    >
                      <Pencil className="size-3" /> {file.editable ? "Editable" : "Read-only"}
                    </span>
                    {file.customized ? (
                      <p className="mt-2 text-[11px] text-violet-700">
                        Customized copy. The original package file is unchanged.
                      </p>
                    ) : file.readonly_reason ? (
                      <p className="mt-2 text-[11px] leading-4 text-[#8a84a0]">{file.readonly_reason}</p>
                    ) : null}
                  </div>
                </dl>
              ) : (
                <p className="text-[12px] text-[#8a84a0]">Select a file to inspect its details.</p>
              )}
            </div>
            <div className="mb-5">
              <div className="mb-3 flex items-center gap-2 text-[13px] font-bold text-[#1b1730]">
                <FileText className="size-4 text-violet-600" />
                {" File Actions "}
              </div>
              <button
                className="mb-2 flex h-10 w-full items-center gap-2 rounded-lg bg-gradient-to-r from-[#7f25f2] to-[#5910d8] px-3 text-[13px] font-semibold text-white disabled:opacity-60"
                disabled={!file || !file.editable || saving || !canUpdate}
                onClick={($event: any) => {
                  emit("save");
                }}
              >
                <FileText className="size-4" />
                <span>{saving ? "Saving…" : "Save Changes"}</span>
                <span className="ml-auto text-[11px] font-medium text-white/80">Ctrl + S</span>
              </button>
              <button
                className="flex h-9 w-full items-center gap-2 rounded-md px-1 text-[13px] text-[#2d2840] hover:bg-[#f7f5fb] disabled:opacity-40"
                disabled={!file || !dirty}
                onClick={($event: any) => {
                  emit("discard");
                }}
              >
                <X className="size-4 text-[#6d687c]" />
                {"Discard Changes "}
              </button>
              <button
                className="flex h-9 w-full items-center gap-2 rounded-md px-1 text-[13px] text-[#2d2840] hover:bg-[#f7f5fb] disabled:opacity-40"
                disabled={!file || !canUpdate}
                onClick={($event: any) => {
                  emit("restore");
                }}
              >
                <RotateCcw className="size-4 text-[#6d687c]" />
                {"Restore from Backup "}
              </button>
              <button
                className="flex h-9 w-full items-center gap-2 rounded-md px-1 text-[13px] text-[#2d2840] hover:bg-[#f7f5fb] disabled:opacity-40"
                disabled={!file}
                onClick={($event: any) => {
                  emit("download");
                }}
              >
                <Download className="size-4 text-[#6d687c]" />
                {"Download File "}
              </button>
              <button
                className="flex h-9 w-full items-center gap-2 rounded-md px-1 text-[13px] text-[#2d2840] hover:bg-[#f7f5fb] disabled:opacity-40"
                disabled={!file}
                onClick={($event: any) => {
                  emit("history");
                }}
              >
                <History className="size-4 text-[#6d687c]" />
                {"View File History "}
              </button>
            </div>
            <div>
              <div className="mb-3 flex items-center gap-2 text-[13px] font-bold text-[#1b1730]">
                <span className="text-violet-600">▣</span>
                {" Theme Tools "}
              </div>
              <button
                className="flex h-9 w-full items-center gap-2 rounded-md px-1 text-[13px] text-[#2d2840] hover:bg-[#f7f5fb]"
                onClick={($event: any) => {
                  emit("validate");
                }}
              >
                <ShieldCheck className="size-4 text-[#6d687c]" />
                {"Validate Theme "}
              </button>
              <button
                className="flex h-9 w-full items-center gap-2 rounded-md px-1 text-[13px] text-[#2d2840] hover:bg-[#f7f5fb]"
                onClick={($event: any) => {
                  emit("search");
                }}
              >
                <Search className="size-4 text-[#6d687c]" />
                {"Search in Theme "}
              </button>
              <button
                className="flex h-9 w-full items-center gap-2 rounded-md px-1 text-[13px] text-[#2d2840] hover:bg-[#f7f5fb] disabled:opacity-40"
                disabled={!canExport}
                onClick={($event: any) => {
                  emit("exportZip");
                }}
              >
                <Download className="size-4 text-[#6d687c]" />
                {"Download Theme ZIP "}
              </button>
            </div>
          </div>
          {file && !canUpdate ? (
            <p className="border-t border-[#f0edf5] px-4 py-2 text-[11px] text-[#8a84a0]">
              <Check className="mr-1 inline size-3" />
              {"You can view files. Saving requires theme update permission. "}
            </p>
          ) : null}
        </aside>
      </>
    );
  };
});
export default ThemeFileInfoPanel;
