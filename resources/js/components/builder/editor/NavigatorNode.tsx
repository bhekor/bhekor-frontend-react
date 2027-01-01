import { screen, viewValues, each, cssStyle } from "@/model";
import { cn as cx } from "@/lib/utils";
import type { BuilderElement } from "@/types/builder-document";
import { ChevronDown, ChevronRight } from "lucide-react";
import { derived } from "@/model";

const NavigatorNode = screen(function NavigatorNodeController(ctx) {
  const props = ctx.inputs<{
    element: BuilderElement;
    depth: number;
    selectedId: string | null;
    expanded: Set<string>;
  }>();
  const emit = ctx.emit;
  const hasChildren = derived(() => (props.element.children?.length ?? 0) > 0);
  const isOpen = derived(() => props.expanded.has(props.element.id));
  const isSelected = derived(() => props.selectedId === props.element.id);
  const label = derived(() => {
    const short = props.element.type.replace(/^core\./, "");
    if (props.element.type === "core.heading" || props.element.type === "core.text") {
      const text = String(props.element.settings?.text ?? "");
      return text ? `${short}: ${text.slice(0, 24)}` : short;
    }
    return short;
  });
  const bindings = { props, emit, hasChildren, isOpen, isSelected, label };
  return ($slots) => {
    const { props, emit, hasChildren, isOpen, isSelected, label } = viewValues(bindings);
    const { element, depth, selectedId, expanded } = props;
    return (
      <>
        <div>
          <button
            type="button"
            className={cx(
              "flex w-full items-center gap-1 rounded-md px-2 py-1 text-left text-sm",
              cx(isSelected ? "bg-muted font-medium" : "hover:bg-muted/60"),
            )}
            style={cssStyle({ paddingLeft: `${8 + depth * 12}px` })}
            onClick={($event: any) => {
              emit("select", element.id);
            }}
          >
            {hasChildren ? (
              <span
                className="inline-flex size-4 items-center justify-center"
                onClick={($event: any) => {
                  $event.stopPropagation();
                  emit("toggle", element.id);
                }}
              >
                {isOpen ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
              </span>
            ) : (
              <span className="inline-block size-4" />
            )}
            <span className="truncate">{label}</span>
          </button>
          {hasChildren && isOpen ? (
            <div>
              {each(element.children, (child, __index) => (
                <NavigatorNode
                  key={child.id}
                  element={child}
                  depth={depth + 1}
                  selectedId={selectedId}
                  expanded={expanded}
                  onSelect={($event: any) => {
                    emit("select", $event);
                  }}
                  onToggle={($event: any) => {
                    emit("toggle", $event);
                  }}
                />
              ))}
            </div>
          ) : null}
        </div>
      </>
    );
  };
});
export default NavigatorNode;
