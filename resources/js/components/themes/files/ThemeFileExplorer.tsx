import { screen, viewValues, each } from "@/model";
import CustomizerSidebar from "@/components/themes/CustomizerSidebar";
import ThemeFileTreeNode from "@/components/themes/files/ThemeFileTreeNode";
import type { ThemeFileNode, ThemeFileWorkspace } from "@/lib/theme-files-api";
import { Search } from "lucide-react";
import { derived, field, observe } from "@/model";

const ThemeFileExplorer = screen(function ThemeFileExplorerController(ctx) {
  const props = ctx.inputs<{
    workspace: ThemeFileWorkspace | null;
    selectedPath: string;
    loading: boolean;
    error: string;
  }>();
  const emit = ctx.emit;
  ctx.expose({
    reveal(path: string) {
      const parts = path.split("/");
      const next: Record<string, boolean> = { ...expanded.value, "": true };
      let built = "";
      for (const part of parts.slice(0, -1)) {
        built = built ? `${built}/${part}` : part;
        next[built] = true;
      }
      expanded.value = next;
    },
  });
  const query = field("");
  const expanded = field<Record<string, boolean>>({ "": true });
  observe(
    () => props.workspace?.tree?.[0]?.path,
    () => {
      expanded.value = { ...expanded.value, "": true };
    },
  );
  function matches(node: ThemeFileNode, needle: string): boolean {
    if (!needle) return true;
    if (node.name.toLowerCase().includes(needle) || node.path.toLowerCase().includes(needle)) return true;
    return (node.children ?? []).some((child) => matches(child, needle));
  }
  const visibleTree = derived(() => {
    const needle = query.value.trim().toLowerCase();
    const filter = (nodes: ThemeFileNode[]): ThemeFileNode[] =>
      nodes
        .filter((node) => matches(node, needle))
        .map((node) => ({
          ...node,
          children: node.children ? filter(node.children) : undefined,
        }));
    return filter(props.workspace?.tree ?? []);
  });
  function toggle(path: string) {
    expanded.value = { ...expanded.value, [path]: !isOpen(path) };
  }
  function isOpen(path: string) {
    return query.value.trim() !== "" || expanded.value[path] === true || path === "";
  }
  const bindings = { props, emit, query, expanded, visibleTree };
  return ($slots) => {
    const { props, emit, query, expanded, visibleTree } = viewValues(bindings);
    const { workspace, selectedPath, loading, error } = props;
    return (
      <>
        <CustomizerSidebar
          title="Theme Files"
          theme={workspace?.theme}
          thumbnail={workspace?.theme.thumbnail_url}
          onCollapse={($event: any) => {
            emit("collapse");
          }}
          onClose={($event: any) => {
            emit("close");
          }}
        >
          <label className="sticky top-0 z-10 mb-2 block bg-white">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-[#9a94aa]" />
            <input
              value={query ?? ""}
              onChange={($event: any) => {
                bindings.query.value = $event.target.value;
              }}
              className="h-9 w-full rounded-lg border border-[#e6e2ee] bg-white pl-8 pr-3 text-[12px] outline-none focus:border-violet-300"
              placeholder="Search files..."
            />
          </label>
          <div className="pb-3">
            {loading ? (
              <p className="px-2 py-3 text-[12px] text-[#6d687c]">Loading theme files…</p>
            ) : error ? (
              <p className="mx-1 rounded-lg bg-red-50 px-2 py-2 text-[12px] text-red-700">{error}</p>
            ) : !visibleTree.length ? (
              <p className="px-2 py-3 text-[12px] text-[#6d687c]">No files match this search.</p>
            ) : (
              <ul className="space-y-0.5">
                {each(visibleTree, (node, __index) => (
                  <ThemeFileTreeNode
                    key={node.path || node.name}
                    node={node}
                    depth={0}
                    selectedPath={selectedPath}
                    expanded={expanded}
                    forceOpen={query.trim() !== ""}
                    onToggle={toggle}
                    onOpen={($event: any) => {
                      emit("open", $event);
                    }}
                  />
                ))}
              </ul>
            )}
          </div>
        </CustomizerSidebar>
      </>
    );
  };
});
export default ThemeFileExplorer;
