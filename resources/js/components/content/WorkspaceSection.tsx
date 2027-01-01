import { screen, viewValues, Dynamic } from "@/model";
import type { Component } from "@/model";

const WorkspaceSection = screen(function WorkspaceSectionController(ctx) {
  const inputProps = ctx.inputs<{
    title: string;
    description?: string;
    icon?: Component;
  }>();
  const bindings = {};
  return ($slots) => {
    const { title, description, icon } = inputProps;
    return (
      <>
        <section className="overflow-hidden rounded-[13px] bg-white text-[#171626] shadow-[0_1px_3px_rgba(42,33,72,0.05)] ring-1 ring-[#ebe7f2]/80">
          <header className="flex items-start justify-between gap-4 px-5 pb-1 pt-5">
            <div className="flex min-w-0 items-start gap-3">
              {icon ? (
                <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700">
                  <Dynamic as={icon} className="size-5" />
                </span>
              ) : null}
              <div className="min-w-0">
                <h2 className="text-[17px] font-bold leading-tight tracking-[-0.02em]">{title}</h2>
                {description ? <p className="mt-1 text-[13px] leading-5 text-[#55536a]">{description}</p> : null}
              </div>
            </div>
            {$slots.actions ? (
              <div className="flex shrink-0 items-center gap-2">{$slots.actions ?? <></>}</div>
            ) : null}
          </header>
          <div className="px-5 py-5">{$slots.children ?? <></>}</div>
          {$slots.footer ? (
            <footer className="flex flex-wrap items-center justify-between gap-3 bg-[#fbfaff] px-5 py-3.5">
              {$slots.footer ?? <></>}
            </footer>
          ) : null}
        </section>
      </>
    );
  };
});
export default WorkspaceSection;
