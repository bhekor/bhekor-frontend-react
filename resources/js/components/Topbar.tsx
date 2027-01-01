import { Link, router } from "@inertiajs/react";
import {
  Search,
  Settings,
  LogOut,
  CodeXml,
  Command,
  ChevronDown,
  CircleHelp,
  ExternalLink,
  Monitor,
  Menu,
  PanelLeft,
  Sparkles,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type Admin, type Entry } from "../hooks/useAdmin";
import { url } from "../lib/routes";
import { Popover } from "./Popover";
import { NotificationBell } from "./NotificationBell";
function Finder({ entries }: { entries: Entry[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [query, set] = useState("");
  const [index, select] = useState(0);
  const [open, show] = useState(false);
  const hits = entries.filter((e) => e.label.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8);
  useEffect(() => {
    function focus(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
        show(true);
      }
    }
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);
  return (
    <div
      className="relative min-w-0 max-w-[420px] flex-1"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false);
      }}
    >
      <label className="dashboard-search flex h-10 items-center gap-2 rounded-[10px] border border-[#d9d5e7] bg-white px-2 text-sm text-slate-500 focus-within:ring-2 focus-within:ring-violet-400 lg:gap-3 lg:px-3.5">
        <Search size={18} className="shrink-0" />
        <input
          ref={input}
          aria-label="Search Branble CMS"
          placeholder="Search Branble CMS..."
          className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[14px] text-slate-800 outline-none placeholder:text-slate-600 focus:ring-0"
          value={query}
          onFocus={() => show(true)}
          onChange={(e) => {
            set(e.target.value);
            select(0);
            show(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              show(false);
              input.current?.blur();
            }
            if (e.key === "Enter" && open && query.trim() && hits[index]) {
              router.visit(hits[index].href);
              show(false);
            }
            if (hits.length && ["ArrowDown", "ArrowUp"].includes(e.key)) {
              e.preventDefault();
              select((index + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length);
            }
          }}
        />
        <span className="hidden items-center gap-1 rounded border border-[#e5e1ed] px-1.5 py-0.5 text-xs text-slate-500 lg:flex">
          <Command size={12} /> K
        </span>
      </label>
      {open && query.trim() && (
        <div className="admin-popup left-0 top-full mt-2 w-full min-w-56">
          {hits.map(({ label, href, icon: Icon }, i) => (
            <Link key={href} className={"menu-item " + (i === index ? "bg-violet-500/15" : "")} href={href}>
              <Icon size={16} />
              {label}
            </Link>
          ))}
          {!hits.length && <p className="p-3">No matching dashboard pages</p>}
        </div>
      )}
    </div>
  );
}
export function Topbar({ admin, toggle, expanded }: { admin: Admin; toggle: () => void; expanded: boolean }) {
  const {
    auth: { user, primary_role },
    cms,
    groups,
  } = admin;
  return (
    <header className="dashboard-topbar sticky top-0 z-30 flex h-[62px] shrink-0 items-center gap-1 bg-[#faf9fd]/95 px-2 shadow-[0_1px_0_rgb(22_18_42_/_4%)] backdrop-blur-sm lg:gap-4 sm:px-5 lg:px-7">
      <button
        type="button"
        className="sidebar-toggle"
        title={expanded ? "Collapse sidebar" : "Expand sidebar"}
        aria-label="Toggle sidebar"
        aria-expanded={expanded}
        onClick={toggle}
      >
        <Menu size={20} className="md:hidden" />
        <PanelLeft size={19} className="hidden md:block" />
      </button>
      <Finder entries={groups.flatMap((g) => g.entries)} />
      <div className="ml-auto flex items-center gap-0 text-sm text-slate-700 lg:gap-3">
        <Link
          href={url("ai-chat.index")}
          aria-label="AI Chat"
          className="rounded-lg p-2 text-violet-700 hover:bg-violet-50"
        >
          <Sparkles size={19} />
        </Link>
        <span aria-hidden="true" className="hidden h-7 border-l border-[#e4e0ec] lg:block" />
        <a
          className="hidden shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 font-semibold hover:bg-white lg:flex"
          href={cms.site_url || "/"}
          target="_blank"
          rel="noreferrer"
          aria-label="View Site"
        >
          <Monitor size={18} />
          <span className="hidden lg:block">View Site</span>
          <ExternalLink size={13} className="hidden lg:block" />
        </a>
        <span aria-hidden="true" className="hidden h-7 border-l border-[#e4e0ec] lg:block" />
        <NotificationBell />
        <Popover
          label="Help"
          className="rounded-lg p-2 hover:bg-white"
          trigger={<CircleHelp size={19} />}
          panel="right-0 top-full mt-2 w-64 space-y-2"
        >
          <strong>Dashboard shortcuts</strong>
          <p>
            Press Ctrl or ⌘ + K to find a dashboard page. Use the arrow keys to choose a result and Enter to
            open it.
          </p>
          <p>Open the bell to review site activity. Select your name for account settings and logout.</p>
        </Popover>
        <span aria-hidden="true" className="hidden h-7 border-l border-[#e4e0ec] lg:block" />
        {user && (
          <Popover
            label="Account menu"
            panel="account-popover right-0 top-full mt-2"
            className="flex shrink-0 items-center gap-2 rounded-lg px-1.5 py-1 text-left hover:bg-white"
            trigger={
              <>
                <span className="grid size-9 place-items-center rounded-full bg-violet-100 font-bold text-violet-800">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden max-w-32 truncate text-[13px] font-semibold leading-tight text-slate-900 lg:block">
                  {user.name}
                  <small className="block text-xs font-normal text-slate-500">
                    {primary_role || "Administrator"}
                  </small>
                </span>
                <ChevronDown size={16} className="hidden lg:block" />
              </>
            }
          >
            <div className="account-summary">
              <span className="account-avatar" aria-hidden="true">
                {user.name.slice(0, 1).toUpperCase()}
                {user.avatar && (
                  <img
                    src={user.avatar}
                    alt=""
                    onError={(e) => {
                      e.currentTarget.hidden = true;
                    }}
                  />
                )}
              </span>
              <span className="min-w-0">
                <strong className="block truncate">{user.name}</strong>
                <span className="account-email">{user.email}</span>
              </span>
            </div>
            <Link className="account-action" href={url("profile.edit")}>
              <Settings size={17} aria-hidden="true" /> Settings
            </Link>
            <button
              type="button"
              className="account-action"
              aria-pressed={admin.developer}
              onClick={admin.toggleDeveloper}
            >
              <CodeXml size={17} aria-hidden="true" /> Developer mode
              <span className="account-mode">{admin.developer ? "On" : "Off"}</span>
            </button>
            <div className="account-divider" />
            <Link className="account-action account-logout" as="button" method="post" href={url("logout")}>
              <LogOut size={17} aria-hidden="true" /> Log out
            </Link>
          </Popover>
        )}
      </div>
    </header>
  );
}
