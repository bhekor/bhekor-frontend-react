import { screen, viewValues, scopeRef, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import type { RichTextBlock, RichTextBlockType } from "@/types/richtext";
import { outside } from "@/model";
import {
  ChevronDown,
  ChevronUp,
  Code2,
  Columns2,
  GripVertical,
  Heading,
  Image as ImageIcon,
  List,
  ListOrdered,
  Minus,
  Quote,
  Type,
} from "lucide-react";
import { derived, field } from "@/model";

const BlockInlineToolbar = screen(function BlockInlineToolbarController(ctx) {
  const props = ctx.inputs<{
    block: RichTextBlock;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
  }>();
  const emit = ctx.emit;
  const transformOpen = field(false);
  const headingOpen = field(false);
  const transformRoot = field<HTMLElement | null>(null);
  const headingRoot = field<HTMLElement | null>(null);
  outside(transformRoot, () => {
    transformOpen.value = false;
  });
  outside(headingRoot, () => {
    headingOpen.value = false;
  });
  const transforms: { type: RichTextBlockType; label: string; icon: typeof Type }[] = [
    { type: "paragraph", label: "Paragraph", icon: Type },
    { type: "heading", label: "Heading", icon: Heading },
    { type: "bullet_list", label: "List", icon: List },
    { type: "ordered_list", label: "Numbered list", icon: ListOrdered },
    { type: "quote", label: "Quote", icon: Quote },
    { type: "code", label: "Code", icon: Code2 },
    { type: "columns", label: "Columns", icon: Columns2 },
    { type: "image", label: "Image", icon: ImageIcon },
    { type: "horizontal_rule", label: "Divider", icon: Minus },
  ];
  const headingPreview: Record<number, string> = {
    1: "text-[22px] font-bold",
    2: "text-[18px] font-bold",
    3: "text-[16px] font-semibold",
    4: "text-[15px] font-semibold",
    5: "text-[13px] font-semibold",
    6: "text-[12px] font-semibold uppercase tracking-wide",
  };
  const currentTransform = derived(
    () => transforms.find((item) => item.type === props.block.type) ?? transforms[0],
  );
  const headingLevel = derived(() => Math.min(6, Math.max(1, props.block.level ?? 2)));
  const columnCount = derived(() => props.block.count ?? 2);
  function pickTransform(type: RichTextBlockType) {
    transformOpen.value = false;
    emit("transform", type);
  }
  const bindings = {
    props,
    emit,
    transformOpen,
    headingOpen,
    transformRoot,
    headingRoot,
    transforms,
    headingPreview,
    currentTransform,
    headingLevel,
    columnCount,
  };
  return ($slots) => {
    const {
      props,
      emit,
      transformOpen,
      headingOpen,
      transformRoot,
      headingRoot,
      transforms,
      headingPreview,
      currentTransform,
      headingLevel,
      columnCount,
    } = viewValues(bindings);
    const { block, canMoveUp, canMoveDown } = props;
    return (
      <>
        <div className="inline-flex h-11 items-center rounded-lg bg-white px-1 shadow-[0_0_0_1px_rgba(15,15,15,0.08),0_8px_24px_rgba(15,15,15,0.12)]">
          <button
            type="button"
            className="grid size-9 cursor-grab place-items-center rounded-md text-[#1e1e1e] hover:bg-[#f2f2f2] active:cursor-grabbing"
            aria-label="Drag to reorder"
            draggable
            onMouseDown={($event: any) => {
              $event.stopPropagation();
            }}
            onDragStart={($event: any) => {
              emit("dragStart", $event);
            }}
          >
            <GripVertical className="size-4 stroke-[1.75]" />
          </button>
          <button
            type="button"
            className="grid size-9 place-items-center rounded-md text-[#1e1e1e] hover:bg-[#f2f2f2] disabled:opacity-30"
            aria-label="Move up"
            disabled={!canMoveUp}
            onMouseDown={($event: any) => {
              $event.preventDefault();
            }}
            onClick={($event: any) => {
              $event.stopPropagation();
              emit("moveUp");
            }}
          >
            <ChevronUp className="size-4 stroke-[1.75]" />
          </button>
          <button
            type="button"
            className="grid size-9 place-items-center rounded-md text-[#1e1e1e] hover:bg-[#f2f2f2] disabled:opacity-30"
            aria-label="Move down"
            disabled={!canMoveDown}
            onMouseDown={($event: any) => {
              $event.preventDefault();
            }}
            onClick={($event: any) => {
              $event.stopPropagation();
              emit("moveDown");
            }}
          >
            <ChevronDown className="size-4 stroke-[1.75]" />
          </button>
          <span className="mx-1 h-6 w-px bg-[#ececec]" />
          <div
            ref={scopeRef(bindings.transformRoot)}
            className="relative"
            onMouseDown={($event: any) => {
              $event.preventDefault();
            }}
          >
            <button
              type="button"
              className={cx(
                "inline-flex h-9 items-center gap-1 rounded-md px-2.5 text-[#1e1e1e] transition-colors hover:bg-[#f2f2f2]",
                cx(transformOpen ? "bg-[#f2f2f2]" : ""),
              )}
              aria-expanded={transformOpen}
              aria-label="Change block type"
              onClick={($event: any) => {
                $event.stopPropagation();
                bindings.transformOpen.value = !transformOpen;
                bindings.headingOpen.value = false;
              }}
            >
              <Dynamic as={currentTransform.icon} className="size-4 stroke-[1.75]" />
              <ChevronDown className="size-3.5 text-[#6b6b6b]" />
            </button>
            {transformOpen ? (
              <div className="absolute left-0 top-[calc(100%+8px)] z-30 w-[248px] rounded-xl bg-white p-2 shadow-[0_0_0_1px_rgba(15,15,15,0.08),0_16px_40px_rgba(15,15,15,0.16)]">
                <p className="px-2 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#8a8a8a]">
                  Transform to
                </p>
                <div className="grid grid-cols-3 gap-1">
                  {each(transforms, (item, __index) => (
                    <button
                      key={item.type}
                      type="button"
                      className={cx(
                        "flex h-[76px] flex-col items-center justify-center gap-1.5 rounded-lg text-[11px] font-medium text-[#3a3a3a] transition-colors hover:bg-[#f6f3ff] hover:text-[#6D28D9]",
                        cx(item.type === block.type ? "bg-[#f3edff] text-[#6D28D9]" : ""),
                      )}
                      onClick={($event: any) => {
                        $event.stopPropagation();
                        pickTransform(item.type);
                      }}
                    >
                      <Dynamic as={item.icon} className="size-5 stroke-[1.6]" /> {item.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
          <div
            className="inline-flex items-center"
            onMouseDown={($event: any) => {
              $event.preventDefault();
            }}
          >
            <span className="mx-1 h-6 w-px bg-[#ececec]" />
            {block.type === "heading" ? (
              <>
                <div ref={scopeRef(bindings.headingRoot)} className="relative">
                  <button
                    type="button"
                    className={cx(
                      "inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-semibold text-[#1e1e1e] transition-colors hover:bg-[#f2f2f2]",
                      cx(headingOpen ? "bg-[#f2f2f2]" : ""),
                    )}
                    aria-expanded={headingOpen}
                    onClick={($event: any) => {
                      $event.stopPropagation();
                      bindings.headingOpen.value = !headingOpen;
                      bindings.transformOpen.value = false;
                    }}
                  >
                    {" H"}
                    {headingLevel} <ChevronDown className="size-3.5 text-[#6b6b6b]" />
                  </button>
                  {headingOpen ? (
                    <div className="absolute left-0 top-[calc(100%+8px)] z-30 w-[200px] overflow-hidden rounded-xl bg-white py-1.5 shadow-[0_0_0_1px_rgba(15,15,15,0.08),0_16px_40px_rgba(15,15,15,0.16)]">
                      {each([1, 2, 3, 4, 5, 6], (level, __index) => (
                        <button
                          key={level}
                          type="button"
                          className={cx(
                            "flex w-full items-center gap-3 px-3 py-1.5 text-left text-[#1e1e1e] hover:bg-[#f6f3ff]",
                            cx(headingLevel === level ? "bg-[#f3edff] text-[#6D28D9]" : ""),
                          )}
                          onClick={($event: any) => {
                            $event.stopPropagation();
                            emit("setLevel", level);
                            bindings.headingOpen.value = false;
                          }}
                        >
                          <span className="w-7 text-[11px] font-semibold text-[#8a8a8a]">H{level}</span>
                          <span className={cx(headingPreview[level])}>Heading</span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              </>
            ) : block.type === "bullet_list" || block.type === "ordered_list" ? (
              <>
                <button
                  type="button"
                  className={cx(
                    "grid size-9 place-items-center rounded-md transition-colors hover:bg-[#f2f2f2]",
                    cx(block.type === "bullet_list" ? "bg-[#f3edff] text-[#6D28D9]" : "text-[#1e1e1e]"),
                  )}
                  aria-label="Bulleted list"
                  onClick={($event: any) => {
                    $event.stopPropagation();
                    emit("setListType", "bullet_list");
                  }}
                >
                  <List className="size-4 stroke-[1.75]" />
                </button>
                <button
                  type="button"
                  className={cx(
                    "grid size-9 place-items-center rounded-md transition-colors hover:bg-[#f2f2f2]",
                    cx(block.type === "ordered_list" ? "bg-[#f3edff] text-[#6D28D9]" : "text-[#1e1e1e]"),
                  )}
                  aria-label="Numbered list"
                  onClick={($event: any) => {
                    $event.stopPropagation();
                    emit("setListType", "ordered_list");
                  }}
                >
                  <ListOrdered className="size-4 stroke-[1.75]" />
                </button>
              </>
            ) : block.type === "columns" ? (
              <>
                {each([2, 3, 4], (count, __index) => (
                  <button
                    key={count}
                    type="button"
                    className={cx(
                      "inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium transition-colors hover:bg-[#f2f2f2]",
                      cx(columnCount === count ? "bg-[#f3edff] text-[#6D28D9]" : "text-[#3a3a3a]"),
                    )}
                    aria-label={`${count} columns`}
                    onClick={($event: any) => {
                      $event.stopPropagation();
                      emit("setColumnCount", count);
                    }}
                  >
                    <span className="flex h-3.5 items-stretch gap-px">
                      {each(count, (n, __index) => (
                        <span key={n} className="w-[5px] rounded-[1px] bg-current opacity-80" />
                      ))}
                    </span>{" "}
                    {count}
                  </button>
                ))}
              </>
            ) : null}
          </div>
        </div>
      </>
    );
  };
});
export default BlockInlineToolbar;
