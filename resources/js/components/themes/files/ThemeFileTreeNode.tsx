import { screen, viewValues, each, cssStyle, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import type { ThemeFileNode } from "@/lib/theme-files-api";
import { ChevronDown, ChevronRight, FileCode2, FileJson, FileText, Folder, Image } from "lucide-react";

const ThemeFileTreeNode = screen(function ThemeFileTreeNodeController(ctx) {
  const props = ctx.inputs<{
    node: ThemeFileNode;
    depth: number;
    selectedPath: string;
    expanded: Record<string, boolean>;
    forceOpen: boolean;
  }>();
  const emit = ctx.emit;
  function isOpen(path: string) {
    return props.forceOpen || props.expanded[path] === true || path === "";
  }
  function fileIcon(node: ThemeFileNode) {
    const ext = node.extension ?? "";
    if (["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(ext)) return Image;
    if (ext === "json" || ext === "map") return FileJson;
    if (["js", "mjs", "css", "html", "twig"].includes(ext)) return FileCode2;
    return FileText;
  }
  function fileTint(node: ThemeFileNode) {
    const ext = node.extension ?? "";
    if (ext === "json") return "text-violet-600";
    if (ext === "css") return "text-sky-600";
    if (ext === "js" || ext === "mjs") return "text-amber-600";
    if (["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(ext)) return "text-emerald-600";
    return "text-[#6d687c]";
  }
  const bindings = { props, emit };
  return ($slots) => {
    const { props, emit } = viewValues(bindings);
    const { node, depth, selectedPath, expanded, forceOpen } = props;
    return (
      <>
        <li>
          {node.type === "folder" ? (
            <button
              className={cx(
                "flex h-8 w-full items-center gap-1.5 rounded-md pr-1.5 text-left text-[12px] text-[#2f2a43] hover:bg-[#f6f4fb]",
                cx(depth === 0 ? "font-semibold" : ""),
              )}
              style={cssStyle({ paddingLeft: `${6 + depth * 14}px` })}
              onClick={($event: any) => {
                emit("toggle", node.path);
              }}
            >
              <Dynamic
                as={isOpen(node.path) ? ChevronDown : ChevronRight}
                className="size-3.5 shrink-0 text-[#8a84a0]"
              />
              <Folder className="size-3.5 shrink-0 fill-[#f5c451] text-[#e0a825]" />
              <span className="truncate">{node.name}</span>
              {depth === 0 ? (
                <ChevronDown
                  className={cx("ml-auto size-3.5 text-[#b0abbd]", cx(isOpen(node.path) ? "" : "-rotate-90"))}
                />
              ) : null}
            </button>
          ) : (
            <button
              className={cx(
                "flex h-8 w-full items-center gap-1.5 rounded-md pr-1.5 text-left text-[12px]",
                cx(
                  selectedPath === node.path
                    ? "bg-[#efe6ff] font-semibold text-[#5b21b6]"
                    : "text-[#2f2a43] hover:bg-[#f6f4fb]",
                ),
              )}
              style={cssStyle({ paddingLeft: `${20 + depth * 14}px` })}
              onClick={($event: any) => {
                emit("open", node.path);
              }}
            >
              <Dynamic as={fileIcon(node)} className={cx("size-3.5 shrink-0", cx(fileTint(node)))} />
              <span className="truncate">{node.name}</span>
              {node.customized ? (
                <span className="ml-auto size-1.5 shrink-0 rounded-full bg-violet-500" title="Customized" />
              ) : null}
            </button>
          )}
          {node.type === "folder" && isOpen(node.path) ? (
            <ul className="space-y-0.5">
              {each(node.children ?? [], (child, __index) => (
                <ThemeFileTreeNode
                  key={child.path || child.name}
                  node={child}
                  depth={depth + 1}
                  selectedPath={selectedPath}
                  expanded={expanded}
                  forceOpen={forceOpen}
                  onToggle={($event: any) => {
                    emit("toggle", $event);
                  }}
                  onOpen={($event: any) => {
                    emit("open", $event);
                  }}
                />
              ))}
            </ul>
          ) : null}
        </li>
      </>
    );
  };
});
export default ThemeFileTreeNode;
