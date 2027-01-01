import { screen, viewValues, Dynamic } from "@/model";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import type { BreadcrumbItem } from "@/types";
import { Head, Link } from "@inertiajs/react";

import { ChevronLeft, LayoutTemplate, Plus } from "lucide-react";
import "./TemplateWorkspace.css";

const TemplateWorkspace = screen(function TemplateWorkspaceController(ctx) {
  const inputProps = ctx.inputs<{
    title: string;
    subtitle: string;
    breadcrumbs: BreadcrumbItem[];
    creating?: boolean;
  }>();
  const bindings = {};
  return ($slots) => {
    const { title, subtitle, breadcrumbs, creating } = inputProps;
    return (
      <>
        <Head title={title} />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="template-workspace min-h-full bg-[#f8f7fb] text-[#171626]">
            <main className="mx-auto max-w-[1700px] space-y-5 px-5 pb-10 pt-6 md:px-7">
              <header className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                  <Link
                    href={adminUrl("/builder/templates")}
                    aria-label="Back to theme templates"
                    className="grid size-11 shrink-0 place-items-center rounded-[10px] border border-[#ded9ec] bg-white text-slate-700 hover:bg-violet-50 hover:text-violet-700"
                  >
                    <ChevronLeft className="size-5" />
                  </Link>
                  <span className="hidden size-11 shrink-0 place-items-center rounded-xl bg-[#f0e7ff] text-violet-700 sm:grid">
                    <Dynamic as={creating ? Plus : LayoutTemplate} className="size-[22px]" />
                  </span>
                  <div className="min-w-0">
                    <h1 className="break-words text-[22px] font-bold leading-tight tracking-[-0.03em]">{title}</h1>
                    <p className="mt-1 text-[15px] text-[#55536a]">{subtitle}</p>
                  </div>
                </div>
                {$slots.actions ? <div className="flex flex-wrap gap-2">{$slots.actions ?? <></>}</div> : null}
              </header>
              {$slots.feedback ?? <></>}
              {$slots.sidebar ? (
                <div className="template-columns">
                  <div className="min-w-0 space-y-4">{$slots.children ?? <></>}</div>
                  <aside className="min-w-0 space-y-4">{$slots.sidebar ?? <></>}</aside>
                </div>
              ) : (
                ($slots.children ?? <></>)
              )}
            </main>
          </div>
        </AppLayout>
      </>
    );
  };
});
export default TemplateWorkspace;
