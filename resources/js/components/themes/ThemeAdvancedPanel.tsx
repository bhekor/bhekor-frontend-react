import { Checkbox } from "@/components/ui/checkbox/Checkbox";
import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import CustomizerSection from "@/components/themes/CustomizerSection";
import CustomizerSidebar from "@/components/themes/CustomizerSidebar";
import { loadMonaco, type MonacoEditor, type MonacoModel } from "@/lib/monaco";
import { runIsolatedScript } from "@/lib/theme-script-preview";
import type { AdvancedTheme } from "@/lib/themes-api";
import { CodeXml, Hash, Info, Maximize2, Minimize2, RotateCcw, SlidersHorizontal, Wrench } from "lucide-react";
import { derived, cleanupEffect, field, observe } from "@/model";
import CustomizePanelSkeleton from "./CustomizePanelSkeleton";
import "./ThemeAdvancedPanel.css";

const ThemeAdvancedPanel = screen(function ThemeAdvancedPanelController(ctx) {
  const props = ctx.inputs<{
    theme: { name: string; version: string; is_active: boolean } | null;
    advanced: AdvancedTheme | null;
    css: string;
    baseline: { settings: Record<string, unknown>; script: string | null; enabled: boolean } | null;
    canEdit: boolean;
    busy: boolean;
    loading: boolean;
  }>();
  const emit = ctx.emit;
  const sections = [
    { name: "Custom Code", icon: CodeXml },
    { name: "Features", icon: SlidersHorizontal },
    { name: "Developer Tools", icon: Wrench },
    { name: "Reset", icon: RotateCcw },
  ];
  const opened = field("Custom Code");
  const script = field(false);
  const full = field(false);
  const help = field(false);
  const host = field<HTMLElement>();
  function bindHost(el: unknown) {
    host.value = el instanceof HTMLElement ? el : undefined;
  }
  const bytes = (text: string) => new TextEncoder().encode(text).length;
  const output = field("");
  const failure = field("");
  const cssChanged = derived(() => props.css !== (props.baseline?.settings["custom_code.css"] ?? ""));
  const scriptChanged = derived(() => props.advanced?.script !== props.baseline?.script);
  const dirty = derived(
    () => cssChanged.value || scriptChanged.value || props.advanced?.enabled !== props.baseline?.enabled,
  );
  const locked = derived(() => props.busy || (script.value ? props.advanced?.script == null : !props.canEdit));
  let editor: MonacoEditor | undefined;
  let models: MonacoModel[] = [];
  let cancel: (() => void) | undefined;
  let syncing = false;
  function sync() {
    if (!editor) return;
    syncing = true;
    const model = models[script.value ? 1 : 0];
    if (model) {
      const value = script.value ? (props.advanced?.script ?? "") : props.css;
      if (model.getValue() !== value) model.setValue(value);
    }
    editor.setModel(model ?? null);
    editor.updateOptions({ readOnly: locked.value });
    syncing = false;
  }
  function dispose() {
    cancel?.();
    editor?.dispose();
    editor = undefined;
    models.forEach((model) => model.dispose());
    models = [];
  }
  cleanupEffect(dispose);
  observe([script, () => props.advanced?.script, () => props.css, locked], sync);
  observe([script, () => props.advanced?.script], () => {
    cancel?.();
    output.value = "";
  });
  observe(host, async (el) => {
    dispose();
    failure.value = "";
    if (!el) return;
    try {
      const m = await loadMonaco();
      if (host.value !== el) return;
      m.editor.defineTheme("branble-advanced", {
        base: "vs-dark",
        inherit: true,
        rules: [
          { token: "comment", foreground: "73C63F" },
          { token: "tag", foreground: "FFD160" },
          { token: "attribute.name", foreground: "79FFFF" },
          { token: "attribute.value", foreground: "FFA8C5" },
          { token: "number", foreground: "FF92AE" },
          { token: "string", foreground: "FFA8C5" },
        ],
        colors: {
          "editor.background": "#191C32",
          "editorLineNumber.foreground": "#C3C5D6",
          "editorLineNumber.activeForeground": "#FFFFFF",
        },
      });
      models = [m.editor.createModel(props.css, "css")];
      if (props.advanced?.script != null)
        models.push(
          m.editor.createModel(props.advanced.script, "typescript", m.Uri.parse("inmemory://advanced/theme.ts")),
        );
      models.forEach((model) => model.updateOptions({ tabSize: 2, insertSpaces: true }));
      editor = m.editor.create(el, {
        model: null,
        theme: "branble-advanced",
        automaticLayout: true,
        minimap: { enabled: false },
        fontSize: 13,
        colorDecorators: false,
        lineDecorationsWidth: 16,
        lineHeight: 20,
        fontFamily: "Consolas, monospace",
        lineNumbersMinChars: 4,
        folding: false,
        wordWrap: "on",
        scrollBeyondLastLine: false,
        renderLineHighlight: "none",
        padding: { top: 10 },
        stickyScroll: { enabled: false },
        fixedOverflowWidgets: true,
      });
      sync();
      editor.onDidChangeModelContent(() => {
        if (!editor || syncing || locked.value) return;
        emit("edit", script.value ? { script: editor.getValue() } : { css: editor.getValue() });
      });
      editor.addCommand(m.KeyMod.CtrlCmd | m.KeyCode.KeyS, () => emit("save"));
      editor.addCommand(m.KeyMod.Alt | m.KeyCode.F11, () => (full.value = !full.value));
    } catch {
      failure.value = "Unable to load the code editor.";
    }
  });
  async function preview() {
    const model = models[1];
    if (!model) return;
    cancel?.();
    output.value = "Compiling…";
    const version = model.getVersionId();
    try {
      const m = await loadMonaco();
      const worker = await (await m.typescript.getTypeScriptWorker())(model.uri);
      const path = model.uri.toString();
      const errors = await worker.getSyntacticDiagnostics(path);
      const result = await worker.getEmitOutput(path);
      if (!script.value || model.isDisposed() || version !== model.getVersionId()) return;
      const js = result.outputFiles.find((file) => file.name.endsWith(".js"));
      if (errors.length || !js) {
        output.value = String(errors[0]?.messageText ?? "Could not compile script.");
        return;
      }
      output.value = "Running…";
      cancel = runIsolatedScript(js.text, (text) => (output.value = text));
    } catch (error) {
      output.value = "Script preview unavailable. " + String(error);
    }
  }
  function restore(reset: boolean) {
    if (!props.baseline) return;
    const change: Partial<AdvancedTheme> = {};
    if (props.canEdit) {
      change.css = reset ? "" : String(props.baseline.settings["custom_code.css"] ?? "");
      change.enabled = reset || props.baseline.enabled;
    }
    if (props.advanced?.script != null) change.script = reset ? "" : props.baseline.script;
    emit("edit", change);
  }
  const bindings = {
    props,
    emit,
    sections,
    opened,
    script,
    full,
    help,
    host,
    bytes,
    output,
    failure,
    cssChanged,
    scriptChanged,
    dirty,
    locked,
    editor,
    models,
    cancel,
    syncing,
  };
  return ($slots) => {
    const {
      props,
      emit,
      sections,
      opened,
      script,
      full,
      help,
      host,
      bytes,
      output,
      failure,
      cssChanged,
      scriptChanged,
      dirty,
      locked,
      editor,
      models,
      cancel,
      syncing,
    } = viewValues(bindings);
    const { theme, advanced, css, baseline, canEdit, busy, loading } = props;
    return (
      <>
        <CustomizerSidebar
          title="Advanced"
          style={ctx.attributes.style}
          theme={theme}
          thumbnail={advanced?.thumbnail}
          onCollapse={($event: any) => {
            emit("collapse");
          }}
          onClose={($event: any) => {
            emit("close");
          }}
          tools={
            <>
              <button
                data-sf3472a63d=""
                aria-label="Editor shortcuts"
                aria-expanded={help}
                onClick={($event: any) => {
                  bindings.help.value = !help;
                }}
              >
                <Info size={16} />
              </button>
            </>
          }
        >
          <div data-sf3472a63d="" className="space-y-2">
            {help ? (
              <p data-sf3472a63d="" className="note">
                Ctrl/Cmd+F to find, Ctrl/Cmd+S to save, Alt+F11 for fullscreen. Use the toolbar to change preview
                size.
              </p>
            ) : null}
            {loading ? (
              <CustomizePanelSkeleton />
            ) : !advanced || !theme ? (
              <p data-sf3472a63d="" className="note">
                Advanced settings could not be loaded. Reload the Customizer to retry.
              </p>
            ) : (
              <>
                {each(sections, (item, __index) => (
                  <CustomizerSection
                    key={item.name}
                    title={item.name}
                    icon={item.icon}
                    expanded={opened === item.name}
                    keepMounted={item.name === "Custom Code"}
                    onToggle={($event: any) => {
                      bindings.opened.value = opened === item.name ? "" : item.name;
                    }}
                  >
                    <div data-sf3472a63d="" className="text-xs">
                      {item.name === "Custom Code" ? (
                        <>
                          <div
                            data-sf3472a63d=""
                            className="mx-1 grid grid-cols-[1fr_2fr] gap-2 text-xs font-semibold"
                          >
                            <button
                              data-sf3472a63d=""
                              className="code-tab"
                              aria-pressed={!script}
                              onClick={($event: any) => {
                                bindings.script.value = false;
                              }}
                            >
                              <Hash size={19} />
                              CSS
                              {cssChanged ? " •" : ""}
                            </button>
                            <button
                              data-sf3472a63d=""
                              className="code-tab"
                              aria-pressed={script}
                              onClick={($event: any) => {
                                bindings.script.value = true;
                              }}
                            >
                              {" JavaScript / TypeScript"}
                              {scriptChanged ? " •" : ""}
                            </button>
                          </div>
                          <div
                            data-sf3472a63d=""
                            className={cx(
                              cx(full ? "fixed inset-0 z-[100]" : "relative mx-1 mt-3 h-[300px] rounded-[10px]"),
                              "overflow-hidden bg-[#191c32] text-white",
                            )}
                            onKeyDown={($event: any) => {
                              if ($event.key !== "Escape") return;
                              bindings.full.value = false;
                            }}
                          >
                            <div data-sf3472a63d="" ref={bindHost} className="h-full" />
                            {failure || (script && advanced.script === null) ? (
                              <p data-sf3472a63d="" className="absolute inset-0 bg-[#191c32] p-5">
                                {failure || "Theme development and update permissions are required."}
                              </p>
                            ) : null}
                            <button
                              data-sf3472a63d=""
                              className="absolute right-3 top-2 rounded bg-[#191c32] p-1"
                              aria-label={full ? "Exit fullscreen" : "Fullscreen editor"}
                              onClick={($event: any) => {
                                bindings.full.value = !full;
                              }}
                            >
                              <Dynamic as={full ? Minimize2 : Maximize2} size={19} />
                            </button>
                          </div>
                          <div data-sf3472a63d="" className="note flex gap-2">
                            <Info className="mt-0.5 shrink-0" size={17} />
                            <div data-sf3472a63d="">
                              {script ? (
                                <p data-sf3472a63d="">
                                  {
                                    " Saved scripts remain drafts pending approval and deployment. Isolated preview supports console output without DOM or network access. "
                                  }
                                </p>
                              ) : (
                                <p data-sf3472a63d="">
                                  {advanced.enabled
                                    ? "Add custom CSS to override or extend your theme styles. Changes are previewed live until you save."
                                    : "Custom CSS is disabled. Enable it under Features to preview styles."}
                                </p>
                              )}
                              <strong data-sf3472a63d="">
                                {dirty ? "Unsaved changes" : "Saved"}
                                {!script && !canEdit ? " · Read only" : ""}
                              </strong>
                            </div>
                          </div>
                          {script && advanced.script !== null ? (
                            <div data-sf3472a63d="" className="p-3">
                              <button
                                data-sf3472a63d=""
                                className="action"
                                disabled={!advanced.script || busy}
                                onClick={preview}
                              >
                                Run isolated preview
                              </button>
                              {output ? (
                                <pre
                                  data-sf3472a63d=""
                                  className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap break-all"
                                >
                                  {output}
                                </pre>
                              ) : null}
                            </div>
                          ) : null}
                        </>
                      ) : item.name === "Features" ? (
                        <div data-sf3472a63d="" className="px-2">
                          <label data-sf3472a63d="" className="flex items-center gap-2">
                            <Checkbox
                              data-sf3472a63d=""
                              checked={advanced.enabled}
                              disabled={busy || !canEdit}
                              onChange={($event: any) => {
                                emit("edit", { enabled: !advanced.enabled });
                              }}
                            />
                            Apply this theme’s custom CSS
                          </label>
                        </div>
                      ) : item.name === "Developer Tools" ? (
                        <div data-sf3472a63d="" className="space-y-2 px-2">
                          <p data-sf3472a63d="">
                            {"CSS size · "}
                            {bytes(css)}
                            {" / 51,200 bytes"}
                          </p>
                          {advanced.script !== null ? (
                            <p data-sf3472a63d="">
                              {" Script draft · "}
                              {bytes(advanced.script)}
                              {" / 51,200 bytes "}
                            </p>
                          ) : null}
                          <button
                            data-sf3472a63d=""
                            className="action"
                            onClick={($event: any) => {
                              emit("refresh");
                            }}
                          >
                            Reload theme preview
                          </button>
                        </div>
                      ) : (
                        <div data-sf3472a63d="" className="space-y-3 px-2">
                          <p data-sf3472a63d="">
                            Clear editable code and restore defaults. Save Changes to apply the reset.
                          </p>
                          <button
                            data-sf3472a63d=""
                            className="action mr-3"
                            disabled={busy || (!canEdit && advanced.script === null)}
                            onClick={($event: any) => {
                              restore(true);
                            }}
                          >
                            {" Reset Advanced "}
                          </button>
                          <button
                            data-sf3472a63d=""
                            className="action"
                            disabled={busy || !dirty}
                            onClick={($event: any) => {
                              restore(false);
                            }}
                          >
                            Discard edits
                          </button>
                        </div>
                      )}
                    </div>
                  </CustomizerSection>
                ))}
              </>
            )}
          </div>
        </CustomizerSidebar>
      </>
    );
  };
});
export default ThemeAdvancedPanel;
