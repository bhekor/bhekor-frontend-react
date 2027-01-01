import { screen, viewValues } from "@/model";
import NavigatorNode from "@/components/builder/editor/NavigatorNode";
import type { BuilderElement } from "@/types/builder-document";
import { field, observe } from "@/model";

const NavigatorPanel = screen(function NavigatorPanelController(ctx) {
  const props = ctx.inputs<{
    root: BuilderElement;
    selectedId: string | null;
  }>();
  const emit = ctx.emit;
  const expanded = field<Set<string>>(new Set([props.root.id]));
  observe(
    () => props.root.id,
    (id) => {
      expanded.value = new Set([id]);
    },
  );
  function toggle(id: string) {
    const next = new Set(expanded.value);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    expanded.value = next;
  }
  const bindings = { props, emit, expanded };
  return ($slots) => {
    const { props, emit, expanded } = viewValues(bindings);
    const { root, selectedId } = props;
    return (
      <>
        <div className="p-2">
          <NavigatorNode
            element={root}
            depth={0}
            selectedId={selectedId}
            expanded={expanded}
            onSelect={($event: any) => {
              emit("select", $event);
            }}
            onToggle={toggle}
          />
        </div>
      </>
    );
  };
});
export default NavigatorPanel;
