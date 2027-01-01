import { Link } from "@inertiajs/react";
import {
  Activity,
  ArrowUp,
  ArrowDown,
  Check,
  ExternalLink,
  FileText,
  Image,
  Pencil,
  Users,
} from "lucide-react";
import { adminUrl } from "../../../../../packages/admin-core/src/lib/admin-url";
import { url } from "../lib/routes";
import type { DashboardData } from "./types";
const format = new Intl.NumberFormat().format;
const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
function ago(value: string | null) {
  return value && Number.isFinite(Date.parse(value))
    ? relative.format(
        -Math.max(1, Math.round((Date.now() - Date.parse(value)) / 60000)),
        "minute",
      )
    : "Recently";
}
export function Website({
  site,
  editLatest,
}: Pick<DashboardData, "site"> & { editLatest: boolean }) {
  return (
    <article className="panel">
      <div className="flex items-center justify-between">
        <h2>Your Website</h2>
        <span
          className={
            "flex items-center gap-1 rounded-full px-2 py-1 text-xs capitalize " +
            (site.status === "online"
              ? "bg-[#e2f7eb] text-green-800"
              : "bg-amber-100 text-amber-800")
          }
        >
          {site.status === "online" && <Check size={14} />}
          {site.status}
        </span>
      </div>
      <a
        className="website-preview mt-4 block overflow-hidden rounded-[10px] border border-[#ded9eb] bg-[#f2effb]"
        href={site.url}
        target="_blank"
        rel="noreferrer"
      >
        <div className="flex h-6 items-center bg-white px-3 text-[7px] font-semibold text-violet-700">
          ▣ {site.name || "Branble"}
        </div>
        <div className="relative flex h-[112px] items-center overflow-hidden bg-gradient-to-br from-[#fbf8ff] via-[#eee6ff] to-[#cbc0fa] px-4">
          <div className="relative z-[1]">
            <p className="max-w-[135px] text-[17px] font-extrabold leading-[1.05] tracking-tight">
              {site.name || site.host}
            </p>
            <p className="mt-1 max-w-[150px] text-[8px] text-slate-600">
              {site.tagline}
            </p>
            <span className="mt-2 inline-block rounded bg-violet-700 px-2 py-1 text-[7px] font-semibold text-white">
              Explore more
            </span>
          </div>
          <div className="absolute -right-3 bottom-[-25px] h-24 w-[58%] rotate-[-8deg] rounded-t-[60%] bg-gradient-to-br from-[#a779ff] to-[#4b24cc]" />
          <div className="absolute -bottom-8 -right-2 h-[82px] w-[45%] rotate-[8deg] rounded-t-[60%] bg-gradient-to-br from-[#b9a9fb] to-[#7c67da]" />
        </div>
      </a>
      <a
        href={site.url}
        target="_blank"
        rel="noreferrer"
        className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#3f3b78]"
      >
        {site.host}
        <ExternalLink size={14} />
      </a>
      {/* Laravel currently returns the most recently edited builder page. */}
      {editLatest && site.homepage_builder_id && (
        <Link
          className="ml-3 text-xs font-semibold text-violet-700"
          href={url("builder.edit", { id: site.homepage_builder_id })}
        >
          Edit latest page
        </Link>
      )}
      <p className="text-xs text-slate-500">
        Updated{" "}
        {site.updated_at && Number.isFinite(Date.parse(site.updated_at))
          ? new Date(site.updated_at).toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            })
          : "No updates yet"}
      </p>
    </article>
  );
}
export function Statistics({ stats }: Pick<DashboardData, "stats">) {
  const cards = [
    ["Media files", Image, "violet", { value: stats.media, trend: null }],
    ["Users", Users, "green", stats.users],
    ["Pages", FileText, "blue", stats.pages],
    ["Posts", Pencil, "pink", stats.posts],
  ] as const;
  return (
    <section aria-label="Statistics" className="dashboard-stat-grid grid gap-4">
      {cards.map(([label, Icon, tone, { value, trend }]) => (
        <article
          key={label}
          className="flex min-h-[124px] min-w-0 gap-4 rounded-[15px] border bg-white px-5 py-3"
        >
          <span
            className={
              "grid size-[54px] shrink-0 place-items-center rounded-[13px] tone-" +
              tone
            }
          >
            <Icon size={27} />
          </span>
          <div>
            <p className="text-[13px] font-medium text-slate-700">{label}</p>
            <p className="mt-1 text-[25px] font-bold leading-7 tracking-tight">
              {format(value)}
            </p>
            {trend !== null && (
              <>
                <p
                  className={
                    "mt-2 flex items-center text-xs font-semibold " +
                    (trend >= 0 ? "text-green-600" : "text-red-600")
                  }
                >
                  {trend >= 0 ? (
                    <>
                      <ArrowUp size={14} />+
                    </>
                  ) : (
                    <ArrowDown size={14} />
                  )}
                  {trend}%
                </p>
                <p className="mt-1 text-[10px] text-slate-700">
                  new vs. previous 30 days
                </p>
              </>
            )}
          </div>
        </article>
      ))}
    </section>
  );
}
export function Status({
  systemStatus: s,
}: Pick<DashboardData, "systemStatus">) {
  const rows = [
    ["Website", s.website, s.website_healthy],
    ["Runtime", s.runtime, null],
    ["Database", s.database, s.database_healthy],
    ["Cache", s.cache, null],
    ["Queue", s.queue, null],
  ] as const;
  return (
    <article className="panel">
      <h2>System Status</h2>
      <dl className="mt-1.5 divide-y divide-[#efedf3]">
        {rows.map(([label, value, healthy]) => (
          <div
            key={label}
            className="flex min-h-[34px] items-center gap-2 text-xs"
          >
            <dt className="flex items-center gap-2">{healthy !== null && (
              <span
                role="img" aria-label={healthy ? "Healthy" : "Unhealthy"}
                className={
                  "size-2 rounded-full " +
                  (healthy ? "bg-green-500" : "bg-red-500")
                }
              />
            )}
            {label}</dt>
            <dd className="ml-auto font-semibold">{value || "Unavailable"}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
export function Overview({
  data,
  viewAll,
}: {
  data: DashboardData;
  viewAll: boolean;
}) {
  const { site, stats, recentActivity, systemStatus: s } = data;
  const rows = [
    ["Media files", format(stats.media)],
    ["Builder pages", format(stats.builder_pages)],
    ["Active extensions", format(s.active_extensions)],
    ["PHP version", s.php_version],
  ];
  return (
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
      <article className="panel">
        <div className="flex justify-between">
          <h2>Recent Activity</h2>
          {viewAll && (
            <Link
              href={url("activity.index")}
              className="text-sm font-semibold text-violet-700"
            >
              View all
            </Link>
          )}
        </div>
        <p className="text-sm text-slate-500">
          The latest changes across your website.
        </p>
        {recentActivity.length ? (
          <div className="mt-4 divide-y divide-[#efedf3]">
            {recentActivity.slice(0, 5).map((event) => (
              <Link
                key={event.id}
                className="flex items-center gap-3 py-3"
                href={adminUrl(event.href)}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-violet-50 text-violet-700">
                  <Activity size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-sm">
                    {event.title}
                  </strong>
                  <span className="block truncate text-xs text-slate-500">
                    {event.actor} {event.action}
                  </span>
                </span>
                <span className="text-xs text-slate-500">
                  {ago(event.timestamp)}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-5 rounded-lg bg-slate-50 p-5 text-sm text-slate-500">
            Your recent content and site activity will appear here.
          </p>
        )}
      </article>
      <article className="panel">
        <div className="flex items-center justify-between">
          <h2>Workspace</h2>
          <span className="rounded-full bg-violet-50 px-3 py-1 text-xs text-violet-700">
            {site.active_theme}
          </span>
        </div>
        <p className="mt-2 text-sm text-slate-500">Your site at a glance</p>
        <dl className="mt-4 grid grid-cols-2 gap-3">
          {rows.map(([label, value]) => (
            <div key={label} className="rounded-lg bg-[#faf9fc] p-3">
              <dt className="text-xs text-slate-500">{label}</dt>
              <dd className="mt-1 text-xl font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </article>
    </section>
  );
}
