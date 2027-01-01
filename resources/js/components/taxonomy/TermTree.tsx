import { screen, viewValues, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Button } from "@/components/controls";
import type { TermItem } from "@/types/taxonomy";
import { ChevronRight, Pencil, Trash2 } from "lucide-react";

const TermTree = screen(function TermTreeController(ctx) {
  const inputProps = ctx.inputs<{
    terms: TermItem[];
    depth?: number;
    canUpdate?: boolean;
    canDelete?: boolean;
  }>();
  const emit = ctx.emit;
  const bindings = { emit };
  return ($slots) => {
    const { emit } = viewValues(bindings);
    const { terms, depth, canUpdate, canDelete } = inputProps;
    return (
      <>
        <ul className={cx("space-y-1.5", cx((depth ?? 0) > 0 ? "ml-3 border-l border-[#e8e1f4] pl-3" : ""))}>
          {each(terms, (term, __index) => (
            <li key={term.id} className="space-y-1.5">
              <div className="group flex items-start justify-between gap-3 rounded-[12px] border border-transparent bg-white px-3 py-2.5 transition hover:border-[#e8e1f4] hover:bg-[#fbf8ff]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-[13px] font-extrabold text-[#171626]">{term.name}</p>
                    {term.children?.length ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-[#f1eff7] px-2 py-0.5 text-[10px] font-bold text-[#5b5674]">
                        <ChevronRight className="size-3" /> {term.children.length}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 truncate text-[12px] text-[#8a859f]">
                    <code className="rounded bg-[#f1eff7] px-1.5 py-0.5 text-[11px]">{term.slug}</code>
                    {term.description ? <span className="ml-2">{term.description}</span> : null}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1 opacity-100 sm:opacity-0 sm:transition sm:group-hover:opacity-100">
                  {canUpdate ? (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8 rounded-[8px] text-[#5b5674] hover:bg-violet-50 hover:text-violet-700"
                      aria-label="Edit term"
                      onClick={($event: any) => {
                        emit("edit", term);
                      }}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                  ) : null}
                  {canDelete ? (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8 rounded-[8px] text-[#5b5674] hover:bg-red-50 hover:text-red-600"
                      aria-label="Delete term"
                      onClick={($event: any) => {
                        emit("remove", term);
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  ) : null}
                </div>
              </div>
              {term.children?.length ? (
                <TermTree
                  terms={term.children}
                  depth={(depth ?? 0) + 1}
                  canUpdate={canUpdate}
                  canDelete={canDelete}
                  onEdit={($event: any) => {
                    emit("edit", $event);
                  }}
                  onRemove={($event: any) => {
                    emit("remove", $event);
                  }}
                />
              ) : null}
            </li>
          ))}
        </ul>
      </>
    );
  };
});
export default TermTree;
