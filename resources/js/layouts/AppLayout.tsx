import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@inertiajs/react";
import { ChevronRight, Monitor, Moon, Sun, X } from "lucide-react";
import { useAppearance, setAppearance } from "../hooks/appearance";
import { type Admin } from "../hooks/useAdmin";
import { url } from "../lib/routes";
import { Topbar } from "../components/Topbar";
import "../../css/admin.css";
import { Popover } from "../components/Popover";

type Crumb = { title: string; href?: string };
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return items.length ? (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 px-5 pt-4 text-sm md:px-7">
      {items.map(({ title, href }, i) =>
        i < items.length - 1 && href ? (
          <Link className="flex items-center gap-2" key={href} href={href}>
            {title}
            <ChevronRight size={14} />
          </Link>
        ) : (
          <span key={title} aria-current="page">
            {title}
          </span>
        ),
      )}
    </nav>
  ) : null;
}
function active(current: string, href: string) {
  const page = new URL(current, location.origin),
    target = new URL(href, location.origin);
  if (target.searchParams.has("type"))
    return page.pathname === target.pathname && target.searchParams.get("type") === page.searchParams.get("type");
  return (
    page.pathname === target.pathname ||
    (!/\/(builder|themes)$/.test(target.pathname) && page.pathname.startsWith(target.pathname + "/"))
  );
}
function Sidebar({ admin, mini, close }: { admin: Admin; mini: boolean; close?: () => void }) {
  const mode = useAppearance();
  const { cms, groups, current } = admin;
  const options = [
    ["light", Sun],
    ["dark", Moon],
    ["system", Monitor],
  ] as const;
  return (
    <div className={"flex h-dvh flex-col bg-[#17142d] text-[#f0eef9] " + (mini ? "px-1" : "px-3")}>
      <div className="flex h-[62px] shrink-0 items-center justify-between">
        <Link href={url("dashboard")} className="flex min-w-0 items-center gap-2.5" aria-label="Dashboard">
          <img
            src={cms.favicon_url || "/branble-icon.svg"}
            onError={(e) => {
              if (!e.currentTarget.src.endsWith("/branble-icon.svg")) e.currentTarget.src = "/branble-icon.svg";
            }}
            alt=""
            className={"shrink-0 object-contain rounded-[10px] " + (mini ? "size-8" : "size-10")}
          />
          {!mini && <strong className="truncate text-[17px]">{cms.site_name || "Branble CMS"}</strong>}
        </Link>
        {close && (
          <button aria-label="Close sidebar" onClick={close}>
            <X />
          </button>
        )}
      </div>
      <nav
        aria-label="Administration"
        className={
          "admin-sidebar-scroll min-h-0 flex-1 divide-y divide-white/10 overflow-x-hidden overflow-y-auto " +
          (mini ? "-mr-1 pr-1" : "-mr-3 pr-3")
        }
        onClick={(e) => {
          if ((e.target as Element).closest("a")) close?.();
        }}
      >
        {groups.map((group) => (
          <section key={group.label} className="space-y-1 py-3">
            {!mini && <h2 className="px-3 pb-1 text-xs font-semibold text-[#b5b1ce]">{group.label}</h2>}
            {group.entries.map(({ href, icon: Icon, label }) => (
              <Link
                key={href}
                href={href}
                title={label}
                aria-label={label}
                aria-current={active(current, href) ? "page" : undefined}
                className={
                  "flex h-[38px] items-center gap-3 rounded-[9px] text-sm hover:bg-white/10 aria-[current=page]:bg-gradient-to-r aria-[current=page]:from-[#8b35f2] aria-[current=page]:to-[#711ee8] " +
                  (mini ? "justify-center" : "px-3")
                }
              >
                <Icon size={19} strokeWidth={1.8} />
                {!mini && label}
              </Link>
            ))}
          </section>
        ))}
      </nav>
      <footer className="space-y-2 py-3">
        <div className={"flex rounded-lg bg-white/5 p-1 " + (mini ? "flex-col" : "")}>
          {options.map(([value, Icon], i) =>
            mini && value !== mode ? null : (
              <button
                key={value}
                aria-label={mini ? "Switch to " + options[(i + 1) % 3][0] : value}
                aria-pressed={mode === value}
                className="flex flex-1 items-center justify-center gap-1 rounded-md py-2 text-xs capitalize aria-pressed:bg-white/15"
                onClick={() => setAppearance(mini ? options[(i + 1) % 3][0] : value)}
              >
                <Icon size={15} />
                {!mini && value}
              </button>
            ),
          )}
        </div>
        <div className="admin-runtime" data-compact={mini}>
          <Link
            className="admin-runtime-link"
            href={url("infrastructure.runtime")}
            aria-label="Runtime and system health"
            aria-current={active(current, url("infrastructure.runtime")) ? "page" : undefined}
            title="Runtime and system health"
            onClick={close}
          >
            <span className="admin-runtime-dot" aria-hidden="true" />
            {!mini && (
              <span className="min-w-0 leading-tight">
                <span className="block text-[13px] font-semibold text-white">Runtime</span>
                <span className="mt-0.5 block truncate text-[11px] text-[#c5c1d8]">
                  {cms.runtime_label || "Laravel PHP"}
                </span>
              </span>
            )}
          </Link>
          {!mini && (
            <Popover
              label="Show infrastructure links"
              className="admin-runtime-toggle"
              panel="bottom-full right-0 mb-2 w-48"
              trigger={<ChevronRight size={16} />}
            >
              <Link className="menu-item" href={url("infrastructure.runtime") + "#runtime-details"} onClick={close}>
                Runtime details
              </Link>
              <Link className="menu-item" href={url("infrastructure.runtime") + "#system-health"} onClick={close}>
                System health
              </Link>
            </Popover>
          )}
        </div>
      </footer>
    </div>
  );
}
export function AppLayout({
  admin,
  children,
  breadcrumbs = [],
}: {
  admin: Admin;
  children: ReactNode;
  breadcrumbs?: Crumb[];
}) {
  const [mini, collapse] = useState(() => document.cookie.split("; ").includes("sidebar:state=false"));
  const drawer = useRef<HTMLDialogElement>(null);
  const [mobile, setMobile] = useState(false);
  const [small, setSmall] = useState(() => window.innerWidth < 768);
  function toggle() {
    if (window.innerWidth < 768) {
      drawer.current?.showModal();
      setMobile(true);
      return;
    }
    document.cookie = "sidebar:state=" + mini + "; path=/; max-age=604800; SameSite=Lax";
    collapse(!mini);
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        if (drawer.current?.open) drawer.current.close();
        else toggle();
      }
    }
    function resize() {
      setSmall(window.innerWidth < 768);
      if (window.innerWidth >= 768) drawer.current?.close();
    }
    window.addEventListener("keydown", shortcut);
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("keydown", shortcut);
      window.removeEventListener("resize", resize);
    };
  }, [mini]);
  return (
    <div className="admin-shell flex min-h-svh bg-[#f8f7fb] dark:bg-[#100e20] dark:text-white">
      <aside className={"sticky top-0 hidden h-dvh shrink-0 transition-[width] duration-200 motion-reduce:transition-none md:block " + (mini ? "w-[3.25rem]" : "w-[16.25rem]")}>
        <Sidebar admin={admin} mini={mini} />
      </aside>
      <dialog
        aria-label="Mobile navigation"
        ref={drawer}
        onClose={() => setMobile(false)}
        onClick={(e) => {
          if (e.target === drawer.current) drawer.current.close();
        }}
        className="fixed inset-0 m-0 h-dvh max-h-none w-72 backdrop:bg-black/50"
      >
        {mobile && <Sidebar admin={admin} mini={false} close={() => drawer.current?.close()} />}
      </dialog>
      <div className="admin-dashboard-canvas flex min-h-svh min-w-0 flex-1 flex-col">
        <Topbar toggle={toggle} expanded={small ? mobile : !mini} admin={admin} />
        <Breadcrumbs items={breadcrumbs} />
        {children}
      </div>
    </div>
  );
}
