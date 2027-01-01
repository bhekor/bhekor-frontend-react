import { screen, viewValues, scopeRef, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { loadMonaco, type MonacoEditor, type MonacoModel } from "@/lib/monaco";
import { FileCode2, FileJson, Maximize2, Redo2, Search, Undo2, X } from "lucide-react";
import { derived, cleanupEffect, mount, field, observe } from "@/model";
export type OpenThemeFile = {
  path: string;
  name: string;
  language: string;
  typeLabel: string;
  content: string;
  original: string;
  editable: boolean;
  text: boolean;
  dirty: boolean;
};
const ThemeFileEditor = screen(function ThemeFileEditorController(ctx) {
  const props = ctx.inputs<{
    files: OpenThemeFile[];
    activePath: string;
    wordWrap: boolean;
    fullscreen: boolean;
  }>();
  const emit = ctx.emit;
  const host = field<HTMLElement | null>(null);
  const languages = ["json", "css", "javascript", "html", "markdown", "twig", "plaintext"];
  let editor: MonacoEditor | null = null;
  const models = new Map<string, MonacoModel>();
  let applying = false;
  const active = derived(() => props.files.find((file) => file.path === props.activePath) ?? null);
  function tabIcon(file: OpenThemeFile) {
    return file.language === "json" ? FileJson : FileCode2;
  }
  async function ensureEditor() {
    if (!host.value || editor) return;
    const monaco = await loadMonaco();
    editor = monaco.editor.create(host.value, {
      theme: "branble-files",
      automaticLayout: true,
      minimap: { enabled: false },
      fontSize: 13,
      fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
      lineNumbers: "on",
      renderLineHighlight: "all",
      scrollBeyondLastLine: false,
      wordWrap: props.wordWrap ? "on" : "off",
      tabSize: 4,
      readOnly: !active.value?.editable,
      padding: { top: 8 },
    });
    editor.onDidChangeCursorPosition((event) => emit("cursor", event.position.lineNumber, event.position.column));
    editor.onDidChangeModelContent(() => {
      if (applying || !active.value || !editor) return;
      emit("change", active.value.path, editor.getValue());
    });
    syncModel();
  }
  function modelFor(file: OpenThemeFile, monaco: typeof import("monaco-editor")) {
    const existing = models.get(file.path);
    if (existing) {
      if (existing.getValue() !== file.content) {
        applying = true;
        existing.setValue(file.content);
        applying = false;
      }
      monaco.editor.setModelLanguage(existing, file.language);
      return existing;
    }
    const model = monaco.editor.createModel(file.content, file.language);
    models.set(file.path, model);
    return model;
  }
  async function syncModel() {
    if (!editor) return;
    const monaco = await loadMonaco();
    if (!active.value) {
      editor.setModel(null);
      return;
    }
    editor.setModel(modelFor(active.value, monaco));
    editor.updateOptions({ readOnly: !active.value.editable, wordWrap: props.wordWrap ? "on" : "off" });
  }
  function run(action: string) {
    void editor?.getAction(action)?.run();
  }
  function find() {
    void editor?.getAction("actions.find")?.run();
  }
  observe(
    () => props.activePath,
    () => void syncModel(),
  );
  observe(
    () => props.files.map((file) => `${file.path}:${file.language}:${file.editable}:${file.content}`).join("|"),
    () => {
      const open = new Set(props.files.map((file) => file.path));
      for (const [path, model] of models) {
        if (!open.has(path)) {
          model.dispose();
          models.delete(path);
        }
      }
      void syncModel();
    },
  );
  observe(
    () => props.wordWrap,
    (value) => editor?.updateOptions({ wordWrap: value ? "on" : "off" }),
  );
  mount(() => void ensureEditor());
  cleanupEffect(() => {
    editor?.dispose();
    for (const model of models.values()) model.dispose();
    models.clear();
  });
  ctx.expose({
    undo: () => run("undo"),
    redo: () => run("redo"),
    find,
    revealLine(line: number) {
      editor?.revealLineInCenter(line);
      editor?.setPosition({ lineNumber: line, column: 1 });
      editor?.focus();
    },
  });
  const bindings = { props, emit, host, languages, editor, models, applying, active };
  return ($slots) => {
    const { props, emit, host, languages, editor, models, applying, active } = viewValues(bindings);
    const { files, activePath, wordWrap, fullscreen } = props;
    return (
      <>
        <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#1b1b27] text-white">
          <div className="flex h-10 shrink-0 items-end gap-1 overflow-x-auto bg-[#16161f] px-2 pt-1">
            {each(files, (file, __index) => (
              <button
                key={file.path}
                className={cx(
                  "group flex h-9 max-w-[180px] items-center gap-1.5 rounded-t-md px-3 text-[12px]",
                  cx(
                    file.path === activePath
                      ? "bg-[#1b1b27] text-white"
                      : "bg-[#222230] text-white/70 hover:text-white",
                  ),
                )}
                onClick={($event: any) => {
                  emit("select", file.path);
                }}
              >
                <Dynamic
                  as={tabIcon(file)}
                  className={cx(
                    "size-3.5 shrink-0",
                    cx(file.language === "css" ? "text-sky-400" : "text-violet-300"),
                  )}
                />
                <span className="truncate">{file.name}</span>
                {file.dirty ? <span className="size-1.5 rounded-full bg-violet-400" /> : null}
                <span
                  className="rounded p-0.5 text-white/50 hover:bg-white/10 hover:text-white"
                  onClick={($event: any) => {
                    $event.stopPropagation();
                    emit("close", file.path);
                  }}
                >
                  <X className="size-3" />
                </span>
              </button>
            ))}
            <button
              className="mb-1 grid size-7 place-items-center rounded text-white/70 hover:bg-white/10"
              title="Open another file"
              onClick={($event: any) => {
                emit("add");
              }}
            >
              +
            </button>
          </div>
          <div className="flex h-10 shrink-0 items-center gap-1 border-b border-white/5 bg-[#1f1f2b] px-2">
            <button
              className="grid size-8 place-items-center rounded text-white/70 hover:bg-white/10"
              title="Undo"
              onClick={($event: any) => {
                run("undo");
              }}
            >
              <Undo2 className="size-4" />
            </button>
            <button
              className="grid size-8 place-items-center rounded text-white/70 hover:bg-white/10"
              title="Redo"
              onClick={($event: any) => {
                run("redo");
              }}
            >
              <Redo2 className="size-4" />
            </button>
            <button
              className="grid size-8 place-items-center rounded text-white/70 hover:bg-white/10"
              title="Search in file"
              onClick={find}
            >
              <Search className="size-4" />
            </button>
            <button
              className="grid size-8 place-items-center rounded text-white/70 hover:bg-white/10"
              title="Fullscreen"
              onClick={($event: any) => {
                emit("fullscreen");
              }}
            >
              <Maximize2 className="size-4" />
            </button>
            <div className="ml-auto flex items-center gap-3 pr-2">
              <select
                className="h-7 rounded-md border-0 bg-[#2a2a3a] px-2 text-[12px] text-white outline-none"
                value={active?.language ?? "plaintext"}
                disabled={!active}
                onChange={($event: any) => {
                  active && emit("language", active.path, ($event.target as HTMLSelectElement).value);
                }}
              >
                {each(languages, (language, __index) => (
                  <option key={language} value={language}>
                    {language === "twig"
                      ? "Twig"
                      : language === "plaintext"
                        ? "Plain Text"
                        : language.toUpperCase()}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-[12px] text-white/80">
                {" Word Wrap "}
                <button
                  type="button"
                  className={cx(
                    "relative h-5 w-9 rounded-full transition",
                    cx(wordWrap ? "bg-violet-600" : "bg-white/20"),
                  )}
                  onClick={($event: any) => {
                    emit("wrap", !wordWrap);
                  }}
                >
                  <span
                    className={cx(
                      "absolute top-0.5 size-4 rounded-full bg-white transition",
                      cx(wordWrap ? "left-[18px]" : "left-0.5"),
                    )}
                  />
                </button>
              </label>
            </div>
          </div>
          {active ? (
            <div className="flex h-7 shrink-0 items-center gap-1 bg-[#1b1b27] px-3 text-[11px] text-white/55">
              <span>{active.path.split("/").slice(0, -1).join(" / ") || "theme"}</span>
              <span>/</span>
              <span className="text-white/80">{active.name}</span>
            </div>
          ) : null}
          <div className="relative min-h-0 flex-1">
            {!active ? (
              <div className="grid h-full place-items-center text-sm text-white/50">
                Open a theme file to start editing.
              </div>
            ) : !active.text ? (
              <div className="grid h-full place-items-center px-6 text-center text-sm text-white/60">
                {" This file can be downloaded, and it is not edited as text. "}
              </div>
            ) : null}
            <div ref={scopeRef(bindings.host)} className={cx("h-full w-full", cx(active?.text ? "" : "hidden"))} />
          </div>
        </section>
      </>
    );
  };
});
export default ThemeFileEditor;
