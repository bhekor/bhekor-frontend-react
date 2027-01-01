import { Head, Link, router } from "@inertiajs/react";
import { ChevronDown, FileText, Image, LayoutGrid, Menu, Pencil, Plus, Sparkles, Settings2 } from "lucide-react";
import { AppLayout } from "../layouts/AppLayout";
import { Popover } from "../components/Popover";
import { useAdmin } from "../hooks/useAdmin";
import { url } from "../lib/routes";
import type { DashboardData } from "../dashboard/types";
import { Website, Statistics, Status, Overview } from "../dashboard/Panels";

import "../../css/dashboard.css";

export default function Dashboard(data: DashboardData) {
  const admin = useAdmin();
  const { can, auth, developer } = admin;
  const { site, stats, systemStatus, recentActivity } = data;
  const builder = developer && can("builder.view");
  const templates = developer && can("builder.view_templates");
  const actions = (
    [
      ["Create Page", Plus, can("content.create"), "content.create", "page", true],
      ["Create Post", Pencil, can("content.create"), "content.create", "post", true],
      ["Upload Media", Image, can("media.view") && can("media.upload"), "media.index", null, true],
      ["Manage Menus", Menu, can("navigation.view"), "navigation.index"],
      ["Install Plugin", Sparkles, can("extensions.install"), "extensions.install"],
      ["Browse Themes", LayoutGrid, can("themes.view"), "themes.index"],
    ] as const
  )
    .filter((item) => item[2])
    .map(([label, Icon, , route, type, create]) => ({
      label,
      Icon,
      href: url(route, type ? { type } : {}),
      create,
    }));
  const create = actions.filter((a) => a.create);
  return (
    <AppLayout admin={admin}>
      <Head title="Dashboard" />
      <div className="dashboard-page flex-1 text-slate-950">
        {!site || !stats || !systemStatus || !Array.isArray(recentActivity) ? (
          <div role="alert" className="p-6">
            Dashboard data is unavailable. <button onClick={() => router.reload()}>Retry</button>
          </div>
        ) : (
          <main className="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-6 md:px-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-[22px] font-bold tracking-tight">Welcome, {auth.user?.name || "there"}! 👋</h1>
                <p className="text-[15px] text-[#55536a]">
                  Here's what's happening with {site.name || "your website"} today.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {!!create.length && (
                  <Popover
                    label="Create New"
                    className="dash-button border bg-white"
                    trigger={
                      <>
                        <Plus size={17} /> Create New <ChevronDown size={15} />
                      </>
                    }
                  >
                    {create.map(({ label, href, Icon }) => (
                      <Link key={label} className="menu-item" href={href}>
                        <Icon size={16} />
                        {label}
                      </Link>
                    ))}
                  </Popover>
                )}
                {builder && (
                  <Link href={url("builder.index")} className="primary-button dash-button text-white">
                    <Pencil size={17} />
                    Edit Website
                  </Link>
                )}
              </div>
            </div>
            <section className="grid gap-5 xl:grid-cols-[minmax(0,2.15fr)_minmax(300px,0.85fr)]">
              <div className="dashboard-hero relative flex min-h-[265px] overflow-hidden rounded-[13px] bg-[#321071]">
                <img
                  src="/images/dashboard-wave.jpg"
                  className="absolute inset-0 size-full object-cover opacity-80"
                  alt=""
                />
                <div className="relative flex w-full items-center justify-between gap-5 p-7 md:px-8">
                  <div className="max-w-[470px] text-white">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-violet-200">
                      Your creative workspace
                    </p>
                    <h2 className="text-[28px] font-bold leading-[1.12] tracking-[-0.03em] md:text-[32px]">
                      Build, Design and Grow
                      <br className="hidden sm:block" /> Your Website
                    </h2>
                    <p className="mt-3 max-w-[410px] text-[15px] leading-6 text-violet-100">
                      Create stunning pages, design your theme, manage content and extend your site with plugins
                      and more.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2">
                      {(builder || can("content.view")) && (
                        <Link
                          className="dash-button bg-white text-[#5b21b6]"
                          href={builder ? url("builder.index") : url("content.index", { type: "page" })}
                        >
                          {builder ? (
                            <>
                              <Pencil size={16} />
                              Open Page Builder
                            </>
                          ) : (
                            <>
                              <FileText size={16} />
                              Manage Pages
                            </>
                          )}
                        </Link>
                      )}
                      {(templates || can("themes.view")) && (
                        <Link
                          className="dash-button border border-white/65 bg-white/5 hover:bg-white/15"
                          href={url(templates ? "builder.templates.index" : "themes.index")}
                        >
                          <LayoutGrid size={16} />
                          {templates ? "Open Theme Builder" : "Manage Themes"}
                        </Link>
                      )}
                    </div>
                  </div>
                  <img
                    src="/images/dashboard-editor.png"
                    alt="Website design editor preview"
                    className="hidden w-[42%] max-w-[390px] object-contain lg:block"
                  />
                </div>
              </div>
              <Website site={site} editLatest={builder && can("builder.update")} />
            </section>
            <Statistics stats={stats} />
            <section className="grid gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(280px,1fr)_minmax(270px,0.92fr)]">
              <article className="panel">
                <h2>Website Traffic</h2>
                <p className="mt-6 text-sm text-slate-500">
                  Visitor tracking is unavailable. There are no measured page views to display.
                </p>
              </article>
              <article className="panel">
                <div className="flex items-center justify-between">
                  <h2>Quick Actions</h2>
                  <Settings2 className="size-4 text-slate-400" />
                </div>
                {actions.length ? (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {actions.map(({ label, Icon, href }) => (
                      <Link
                        key={label}
                        className="flex min-h-[68px] flex-col items-center justify-center gap-1 rounded-[10px] border bg-[#fbfaff] p-1.5 text-center text-[10px] font-semibold hover:bg-violet-50"
                        href={href}
                      >
                        <span className="grid size-8 place-items-center rounded-[9px] bg-[#f0e8ff] text-violet-700">
                          <Icon size={18} />
                        </span>
                        {label}
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-sm">No quick actions are available for your role.</p>
                )}
              </article>
              <Status systemStatus={systemStatus} />
            </section>
            <Overview data={data} viewAll={can("identity.view_users", "identity.view_roles", "settings.manage")} />
          </main>
        )}
      </div>
    </AppLayout>
  );
}
