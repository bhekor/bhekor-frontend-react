import { Link } from "@inertiajs/react";
import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { apiData } from "@core/lib/api";
import { Popover } from "./Popover";
import { url } from "../lib/routes";
const endpoint = "/api/v1/notifications";
const changed = "branble:inbox-changed";
type Notice = {
  id: string;
  title: string;
  message: string;
  read_at: string | null;
  action_url: string | null;
  created_at: string;
};
function Notices({ count, update }: { count: number; update: (count: number) => void }) {
  const [items, set] = useState<Notice[]>();
  const [error, fail] = useState("");
  const [saving, busy] = useState(false);
  const [revision, reload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fail("");
    apiData<Notice[]>(endpoint + "?page=1&per_page=6", {
      signal: controller.signal,
    })
      .then(({ data, meta }) => {
        if (!controller.signal.aborted) {
          set(data);
          update(Number(meta.unread_count));
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) fail("Could not load notifications.");
      });
    return () => controller.abort();
  }, [revision, update]);
  async function mark(item?: Notice) {
    busy(true);
    try {
      const { data } = await apiData<{ unread_count: number }>(
        endpoint + (item ? "/" + item.id + "/read" : "/read-all"),
        { method: "PATCH" },
      );
      update(data.unread_count);
      window.dispatchEvent(new Event(changed));
      reload((n) => n + 1);
      if (item?.action_url && /^\/(?!\/)[a-zA-Z0-9_/-]*$/.test(item.action_url))
        location.assign(item.action_url);
    } catch {
      fail("Could not update notifications.");
    } finally {
      busy(false);
    }
  }
  return (
    <>
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2.5">
        <strong>
          Notifications <span className="text-xs font-normal text-muted-foreground">{count} unread</span>
        </strong>
        <button
          disabled={!items || saving || !count}
          onClick={() => mark()}
          className="shrink-0 text-xs font-medium text-violet-600 disabled:opacity-50 dark:text-violet-300"
        >
          Mark all as read
        </button>
      </div>
      {error ? (
        <p role="alert" className="p-3 text-left">
          {error} <button onClick={() => reload((n) => n + 1)}>Retry</button>
        </p>
      ) : !items ? (
        <div role="status" className="animate-pulse bg-violet-500/10 p-5">
          Loading notifications…
        </div>
      ) : !items.length ? (
        <p className="px-3 py-5 text-left text-muted-foreground">No notifications yet.</p>
      ) : (
        items.map((item) => (
          <button
            className={
              "flex w-full items-start gap-3 rounded-lg px-3 py-3 text-left hover:bg-violet-500/10 " +
              (!item.read_at ? "bg-violet-500/5" : "")
            }
            key={item.id}
            disabled={saving}
            onClick={() => mark(item)}
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-300">
              <Bell size={16} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 text-left">
              <span className={item.read_at ? "block font-medium" : "block font-semibold"}>{item.title}</span>
              <span className="mt-1 line-clamp-2 text-muted-foreground">{item.message}</span>
              <time className="mt-1 block text-xs text-muted-foreground" dateTime={item.created_at}>
                {new Date(item.created_at).toLocaleString()}
              </time>
            </span>
          </button>
        ))
      )}
      <Link
        className="menu-item border-t font-medium text-violet-600 dark:text-violet-300"
        href={url("notifications.index")}
      >
        View all notifications
      </Link>
    </>
  );
}
export function NotificationBell() {
  const [count, update] = useState(0);
  useEffect(() => {
    let active: AbortController | undefined;
    function poll() {
      active?.abort();
      if (document.hidden) return;
      const controller = (active = new AbortController());
      apiData<{ unread_count: number }>(endpoint + "/unread-count", {
        signal: controller.signal,
      })
        .then(({ data }) => {
          if (!controller.signal.aborted) update(data.unread_count);
        })
        .catch(() => {
          /* Keep the last known count until the next poll. */
        });
    }
    poll();
    const timer = setInterval(poll, 30000);
    document.addEventListener("visibilitychange", poll);
    window.addEventListener(changed, poll);
    return () => {
      clearInterval(timer);
      active?.abort();
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener(changed, poll);
    };
  }, []);
  return (
    <Popover
      label={"Notifications, " + count + " unread"}
      className="rounded-lg p-2 hover:bg-white"
      panel="right-0 top-full mt-2 w-96 max-h-[75vh] overflow-auto text-left"
      trigger={
        <>
          <Bell size={19} />
          {count > 0 && (
            <span className="absolute -right-1 -top-1 rounded-full bg-violet-600 px-1 text-xs text-white">
              {count > 99 ? "99+" : count}
            </span>
          )}
        </>
      }
    >
      <Notices count={count} update={update} />
    </Popover>
  );
}
