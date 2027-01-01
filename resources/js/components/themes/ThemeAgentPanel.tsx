import { screen, viewValues } from "@/model";
import { cn as cx } from "@/lib/utils";
import { adminUrl } from "@/lib/admin-url";
import { Sparkles, X } from "lucide-react";

const ThemeAgentPanel = screen(function ThemeAgentPanelController(ctx) {
  const inputProps = ctx.inputs<{ theme?: { name: string; version: string } | null; pageTitle?: string }>();
  const bindings = {};
  return ($slots) => {
    const { theme, pageTitle } = inputProps;
    return (
      <>
        <aside
          aria-label="AI Agent"
          style={ctx.attributes.style}
          className={cx(
            cx(pageTitle ? "w-full" : "w-[336px]"),
            "agent flex min-h-0 shrink-0 flex-col border-r border-[#e2dfeb] bg-[#fcfcff] text-[#17142c]",
          )}
        >
          <header className="flex h-11 shrink-0 items-center border-b border-[#e9e8fa] bg-white">
            <button
              className="grid h-full w-10 place-items-center border-r border-[#e9e8fa]"
              aria-label="Collapse panel"
              onClick={($event: any) => {
                ctx.emit("collapse");
              }}
            >
              <X size={17} />
            </button>
            <Sparkles className="mx-2.5 text-violet-700" size={19} />
            <h2 className="flex-1 text-sm font-extrabold">AI Agent</h2>
          </header>
          <div className="m-3 space-y-3 rounded-xl border bg-white p-4 text-sm">
            <h3 className="font-bold">{pageTitle || theme?.name || "Branble AI"}</h3>
            <p>AI editing is unavailable here. You can ask for advice in AI Chat and apply changes yourself.</p>
            <a
              className="inline-block font-semibold text-violet-700"
              href={adminUrl("/ai-chat")}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open AI Chat in a new tab
            </a>
          </div>
        </aside>
      </>
    );
  };
});
export default ThemeAgentPanel;
