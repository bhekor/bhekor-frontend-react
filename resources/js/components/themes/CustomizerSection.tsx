import { screen, viewValues, scopeRef, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import { afterRender, field, controlId, type Component } from "@/model";

const CustomizerSection = screen(function CustomizerSectionController(ctx) {
  const props = ctx.inputs<{ title: string; icon: Component; expanded: boolean; keepMounted?: boolean }>();
  const emit = ctx.emit;
  const id = controlId();
  const trigger = field<HTMLButtonElement>();
  async function toggle() {
    emit("toggle");
    await afterRender();
    // Closing a long section above this one can move the new heading offscreen.
    if (props.expanded) trigger.value?.scrollIntoView({ block: "nearest" });
  }
  const bindings = { props, emit, id, trigger };
  return ($slots) => {
    const { props, emit, id, trigger } = viewValues(bindings);
    const { title, icon, expanded, keepMounted } = props;
    return (
      <>
        <section
          className={cx("rounded-xl", cx(expanded && "bg-[#faf9fd] shadow-[0_3px_10px_rgba(40,26,72,0.06)]"))}
        >
          <h3>
            <button
              ref={scopeRef(bindings.trigger)}
              type="button"
              className={cx(
                "flex min-h-11 w-full scroll-mt-3 items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600",
                cx(
                  expanded
                    ? "rounded-b-none bg-[#eee6ff] text-[#4c1d95]"
                    : "bg-[#f5f5f9] text-[#29243c] hover:bg-[#efedf6]",
                ),
              )}
              aria-expanded={expanded}
              aria-controls={id}
              onClick={toggle}
            >
              <span
                className={cx(
                  "grid size-7 shrink-0 place-items-center rounded-lg bg-white",
                  cx(expanded ? "text-violet-700" : "text-[#645e78]"),
                )}
              >
                <Dynamic as={icon} className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 break-words">{title}</span>
              <ChevronDown
                className={cx("size-4 shrink-0 motion-safe:transition-transform", cx(expanded && "rotate-180"))}
                aria-hidden="true"
              />
            </button>
          </h3>
          <div style={{ display: expanded ? undefined : "none" }} id={id} className="px-1 pb-4 pt-3">
            {expanded || keepMounted ? ($slots.children ?? <></>) : null}
          </div>
        </section>
      </>
    );
  };
});
export default CustomizerSection;
