import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { mediaFileUrl } from "@/lib/media-api";
import type { RichTextAlign, RichTextBlock, RichTextBlockType } from "@/types/richtext";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronDown,
  ChevronUp,
  Code2,
  Columns2,
  Heading,
  Image as ImageIcon,
  List,
  ListOrdered,
  Minus,
  Quote,
  Trash2,
  Type,
} from "lucide-react";
import { derived, field } from "@/model";

const BlockSettingsPanel = screen(function BlockSettingsPanelController(ctx) {
  const props = ctx.inputs<{
    block: RichTextBlock | null;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
  }>();
  const emit = ctx.emit;
  const settingsOpen = field(true);
  const meta: Record<RichTextBlockType, { name: string; description: string; icon: typeof Type }> = {
    paragraph: { name: "Paragraph", description: "Start with the building block of all narrative.", icon: Type },
    heading: { name: "Heading", description: "Introduce new sections and organize content.", icon: Heading },
    bullet_list: { name: "List", description: "Create a bulleted list.", icon: List },
    ordered_list: { name: "Numbered list", description: "Create an ordered list.", icon: ListOrdered },
    quote: { name: "Quote", description: "Give quoted text visual emphasis.", icon: Quote },
    code: { name: "Code", description: "Display code snippets that respect your spacing.", icon: Code2 },
    image: { name: "Image", description: "Insert an image to make a visual statement.", icon: ImageIcon },
    horizontal_rule: { name: "Divider", description: "Create a break between ideas.", icon: Minus },
    columns: {
      name: "Columns",
      description: "Add a block that displays content in multiple columns.",
      icon: Columns2,
    },
  };
  const current = derived(() => (props.block ? meta[props.block.type] : null));
  const align = derived<RichTextAlign>(
    () => props.block?.align ?? (props.block?.type === "image" ? "center" : "left"),
  );
  const headingLevel = derived(() => Math.min(6, Math.max(1, props.block?.level ?? 2)));
  const columnCount = derived(() => props.block?.count ?? 2);
  const showAlign = derived(() => {
    const type = props.block?.type;
    return type === "paragraph" || type === "heading" || type === "quote" || type === "image";
  });
  const imageUrl = derived(() =>
    props.block?.type === "image" && props.block.media_id ? mediaFileUrl(props.block.media_id) : "",
  );
  const imageWidth = derived(() => {
    const width = props.block?.width;
    return width && width >= 25 && width <= 100 ? width : 100;
  });
  const languages = [
    { value: "", label: "Plain text" },
    { value: "html", label: "HTML" },
    { value: "css", label: "CSS" },
    { value: "javascript", label: "JavaScript" },
    { value: "typescript", label: "TypeScript" },
    { value: "php", label: "PHP" },
    { value: "python", label: "Python" },
    { value: "json", label: "JSON" },
    { value: "sql", label: "SQL" },
    { value: "bash", label: "Bash" },
  ];
  const aligns: { value: RichTextAlign; label: string; icon: typeof AlignLeft }[] = [
    { value: "left", label: "Align left", icon: AlignLeft },
    { value: "center", label: "Align center", icon: AlignCenter },
    { value: "right", label: "Align right", icon: AlignRight },
  ];
  const bindings = {
    props,
    emit,
    settingsOpen,
    meta,
    current,
    align,
    headingLevel,
    columnCount,
    showAlign,
    imageUrl,
    imageWidth,
    languages,
    aligns,
  };
  return ($slots) => {
    const {
      props,
      emit,
      settingsOpen,
      meta,
      current,
      align,
      headingLevel,
      columnCount,
      showAlign,
      imageUrl,
      imageWidth,
      languages,
      aligns,
    } = viewValues(bindings);
    const { block, canMoveUp, canMoveDown } = props;
    return (
      <>
        {!block || !current ? (
          <div className="p-4">
            <h2 className="text-[14px] font-bold text-[#1B1730]">Block Settings</h2>
            <p className="mt-2 text-[13px] leading-5 text-[#6F6A80]">
              Select a block in the editor to change its settings.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EEEBF4]">
            <div className="flex items-start gap-3 px-4 py-4">
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-[#F3EDFF] text-[#7C3AED]">
                <Dynamic as={current.icon} className="size-4 stroke-[1.75]" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[14px] font-bold text-[#1B1730]">{current.name}</h2>
                <p className="mt-0.5 text-[12px] leading-4 text-[#8A849B]">{current.description}</p>
              </div>
            </div>
            <section>
              <button
                type="button"
                className="flex h-11 w-full items-center px-4 text-left text-[14px] font-bold"
                onClick={($event: any) => {
                  bindings.settingsOpen.value = !settingsOpen;
                }}
              >
                {" Settings "}
                <ChevronDown
                  className={cx("ml-auto size-4 text-[#8B8699] transition", cx(settingsOpen ? "rotate-180" : ""))}
                />
              </button>
              {settingsOpen ? (
                <div className="space-y-4 px-4 pb-4">
                  {showAlign ? (
                    <div>
                      <p className="mb-2 text-[12px] font-semibold text-[#6F6A80]">Alignment</p>
                      <div className="inline-flex rounded-lg border border-[#E6E1EE] bg-white p-0.5">
                        {each(aligns, (item, __index) => (
                          <button
                            key={item.value}
                            type="button"
                            className={cx(
                              "grid size-8 place-items-center rounded-md text-[#3A3550] transition-colors hover:bg-[#F6F3FB]",
                              cx(align === item.value ? "bg-[#F3EDFF] text-[#7C3AED]" : ""),
                            )}
                            aria-label={item.label}
                            aria-pressed={align === item.value}
                            onClick={($event: any) => {
                              emit("patch", { align: item.value });
                            }}
                          >
                            <Dynamic as={item.icon} className="size-4 stroke-[1.75]" />
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {block.type === "image" ? (
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-[12px] font-semibold text-[#6F6A80]">Width</p>
                        <span className="text-[12px] font-semibold tabular-nums text-[#7C3AED]">
                          {imageWidth}%
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {each([25, 50, 75, 100], (size, __index) => (
                          <button
                            key={size}
                            type="button"
                            className={cx(
                              "h-8 rounded-md border text-[12px] font-semibold",
                              cx(
                                imageWidth === size
                                  ? "border-[#C4B5FD] bg-[#F3EDFF] text-[#7C3AED]"
                                  : "border-[#E6E1EE] bg-white text-[#3A3550] hover:bg-[#F6F3FB]",
                              ),
                            )}
                            onClick={($event: any) => {
                              emit("patch", { width: size });
                            }}
                          >
                            {size}
                            {"% "}
                          </button>
                        ))}
                      </div>
                      <input
                        type="range"
                        min="25"
                        max="100"
                        step="5"
                        aria-label="Image width"
                        className="mt-3 block h-2 w-full cursor-pointer appearance-none rounded-full bg-[#E6E1EE] accent-[#7C3AED]"
                        value={imageWidth}
                        onInput={($event: any) => {
                          emit("patch", { width: Number(($event.target as HTMLInputElement).value) });
                        }}
                      />
                    </div>
                  ) : null}
                  {block.type === "heading" ? (
                    <div>
                      <p className="mb-2 text-[12px] font-semibold text-[#6F6A80]">Level</p>
                      <div className="grid grid-cols-6 gap-1">
                        {each([1, 2, 3, 4, 5, 6], (level, __index) => (
                          <button
                            key={level}
                            type="button"
                            className={cx(
                              "h-8 rounded-md border text-[12px] font-semibold transition-colors",
                              cx(
                                headingLevel === level
                                  ? "border-[#C4B5FD] bg-[#F3EDFF] text-[#7C3AED]"
                                  : "border-[#E6E1EE] bg-white text-[#3A3550] hover:bg-[#F6F3FB]",
                              ),
                            )}
                            onClick={($event: any) => {
                              emit("setLevel", level);
                            }}
                          >
                            {" H"}
                            {level}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {block.type === "bullet_list" || block.type === "ordered_list" ? (
                    <div>
                      <p className="mb-2 text-[12px] font-semibold text-[#6F6A80]">List style</p>
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          className={cx(
                            "inline-flex h-9 items-center justify-center gap-1.5 rounded-md border text-[12px] font-semibold",
                            cx(
                              block.type === "bullet_list"
                                ? "border-[#C4B5FD] bg-[#F3EDFF] text-[#7C3AED]"
                                : "border-[#E6E1EE] bg-white text-[#3A3550] hover:bg-[#F6F3FB]",
                            ),
                          )}
                          onClick={($event: any) => {
                            emit("setListType", "bullet_list");
                          }}
                        >
                          <List className="size-4 stroke-[1.75]" />
                          {" Bulleted "}
                        </button>
                        <button
                          type="button"
                          className={cx(
                            "inline-flex h-9 items-center justify-center gap-1.5 rounded-md border text-[12px] font-semibold",
                            cx(
                              block.type === "ordered_list"
                                ? "border-[#C4B5FD] bg-[#F3EDFF] text-[#7C3AED]"
                                : "border-[#E6E1EE] bg-white text-[#3A3550] hover:bg-[#F6F3FB]",
                            ),
                          )}
                          onClick={($event: any) => {
                            emit("setListType", "ordered_list");
                          }}
                        >
                          <ListOrdered className="size-4 stroke-[1.75]" />
                          {" Numbered "}
                        </button>
                      </div>
                    </div>
                  ) : null}
                  {block.type === "code" ? (
                    <div>
                      <label
                        className="mb-2 block text-[12px] font-semibold text-[#6F6A80]"
                        htmlFor="block-language"
                      >
                        Language
                      </label>
                      <div className="relative">
                        <select
                          id="block-language"
                          className="h-8 w-full appearance-none rounded-md border border-[#E6E1EE] bg-white px-2 pr-7 text-[12px] outline-none"
                          value={block.language ?? ""}
                          onChange={($event: any) => {
                            emit("patch", { language: ($event.target as HTMLSelectElement).value || null });
                          }}
                        >
                          {each(languages, (lang, __index) => (
                            <option key={lang.value} value={lang.value}>
                              {lang.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-[#8B8699]" />
                      </div>
                    </div>
                  ) : null}
                  {block.type === "columns" ? (
                    <div>
                      <p className="mb-2 text-[12px] font-semibold text-[#6F6A80]">Columns</p>
                      <div className="grid grid-cols-3 gap-1">
                        {each([2, 3, 4], (count, __index) => (
                          <button
                            key={count}
                            type="button"
                            className={cx(
                              "inline-flex h-9 items-center justify-center gap-1.5 rounded-md border text-[12px] font-semibold",
                              cx(
                                columnCount === count
                                  ? "border-[#C4B5FD] bg-[#F3EDFF] text-[#7C3AED]"
                                  : "border-[#E6E1EE] bg-white text-[#3A3550] hover:bg-[#F6F3FB]",
                              ),
                            )}
                            aria-label={`${count} columns`}
                            onClick={($event: any) => {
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
                      </div>
                    </div>
                  ) : null}
                  {block.type === "image" ? (
                    <div className="space-y-3">
                      {imageUrl ? (
                        <div className="overflow-hidden rounded-xl border border-[#E6E1EE] bg-[#F8F6FC]">
                          <img src={imageUrl} alt={block.alt || ""} className="max-h-36 w-full object-cover" />
                        </div>
                      ) : null}
                      <button
                        type="button"
                        className="inline-flex h-8 items-center rounded-lg border border-[#DDD6EE] bg-white px-3 text-[12px] font-semibold text-[#4B445F] hover:bg-[#F6F3FB]"
                        onClick={($event: any) => {
                          emit("replaceImage");
                        }}
                      >
                        {block.media_id ? "Replace image" : "Select image"}
                      </button>
                      <div>
                        <label
                          className="mb-1.5 block text-[12px] font-semibold text-[#6F6A80]"
                          htmlFor="block-alt"
                        >
                          Alt text
                        </label>
                        <input
                          id="block-alt"
                          value={block.alt || ""}
                          className="h-8 w-full rounded-md border border-[#E6E1EE] bg-white px-2 text-[12px] outline-none"
                          placeholder="Describe the image"
                          onInput={($event: any) => {
                            emit("patch", { alt: ($event.target as HTMLInputElement).value });
                          }}
                        />
                        <p className="mt-1 text-[11px] leading-4 text-[#8A849B]">
                          Describe the purpose of the image. Leave empty if the image is decorative.
                        </p>
                      </div>
                    </div>
                  ) : null}
                  {block.type === "horizontal_rule" ? (
                    <p className="text-[13px] leading-5 text-[#6F6A80]">
                      {" The divider has no extra settings. Use it to separate sections of content. "}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </section>
            <div className="flex flex-wrap items-center gap-1 px-4 py-3">
              <button
                type="button"
                className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[12px] font-semibold text-[#3A3550] hover:bg-[#F6F3FB] disabled:opacity-30"
                disabled={!canMoveUp}
                onClick={($event: any) => {
                  emit("moveUp");
                }}
              >
                <ChevronUp className="size-3.5" />
                {" Move up "}
              </button>
              <button
                type="button"
                className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[12px] font-semibold text-[#3A3550] hover:bg-[#F6F3FB] disabled:opacity-30"
                disabled={!canMoveDown}
                onClick={($event: any) => {
                  emit("moveDown");
                }}
              >
                <ChevronDown className="size-3.5" />
                {" Move down "}
              </button>
              <button
                type="button"
                className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[12px] font-semibold text-[#B42318] hover:bg-[#FDECEC]"
                onClick={($event: any) => {
                  emit("remove");
                }}
              >
                <Trash2 className="size-3.5" />
                {" Remove "}
              </button>
            </div>
          </div>
        )}
      </>
    );
  };
});
export default BlockSettingsPanel;
