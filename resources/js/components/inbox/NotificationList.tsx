import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import type { Notice } from "@/composables/useInbox";
import { relativeTime } from "@/model";
import { ArrowUpRight, Bell, FileText, Shield, Trash2, User } from "lucide-react";

const NotificationList = screen(function NotificationListController(ctx) {
  function relative(date: string) {
    return relativeTime(new Date(date));
  }
  const inputProps = ctx.inputs<{
    items: Notice[];
    loading: boolean;
    error: string;
    saving: boolean;
    full?: boolean;
  }>();
  const icons = new Map([
    ["content", FileText],
    ["security", Shield],
    ["users", User],
  ]);
  const bindings = { icons };
  return ($slots) => {
    const { icons } = viewValues(bindings);
    const { items, loading, error, saving, full } = inputProps;
    return (
      <>
        <div aria-busy={loading} className="text-sm">
          {error ? (
            <div role="alert" className="p-5 text-center">
              {error}{" "}
              <button
                className="underline"
                onClick={($event: any) => {
                  ctx.emit("retry");
                }}
              >
                Retry
              </button>
            </div>
          ) : !items.length ? (
            <div className="py-10 text-center text-muted-foreground" role="status">
              <Bell className="mx-auto mb-3 size-6" />
              {loading ? "Loading notifications…" : "No notifications here"}
            </div>
          ) : (
            <ul className="divide-y">
              {each(items, (item, __index) => (
                <li
                  key={item.id}
                  className={cx([!item.read_at && "bg-violet-500/5", full && "lg:flex lg:items-center"])}
                >
                  <button
                    className="flex w-full min-w-0 gap-3 p-4 text-left hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset"
                    disabled={saving}
                    onClick={($event: any) => {
                      ctx.emit("open", item);
                    }}
                  >
                    {item.image ? (
                      <img src={item.image} alt="" className="size-9 rounded-full object-cover" />
                    ) : (
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-violet-500/10 text-violet-600">
                        <Dynamic as={icons.get(item.icon || item.category) || Bell} className="size-4" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <span className={cx("block font-medium", cx(!item.read_at && "font-semibold"))}>
                        {item.title} {item.action_url ? <ArrowUpRight className="inline size-3" /> : null}
                      </span>
                      <span className={cx("mt-1 text-muted-foreground", cx(full ? "block" : "line-clamp-2"))}>
                        {item.message}
                      </span>
                      {full ? (
                        <span className="mr-2 mt-2 inline-block rounded-md bg-[#f0eef6] px-2 py-0.5 text-[11px] font-medium capitalize text-[#57536c]">
                          {item.category}
                        </span>
                      ) : null}
                      <time
                        dateTime={item.created_at}
                        title={new Date(item.created_at).toLocaleString()}
                        className={cx(cx(full ? "inline-block" : "block"), "mt-2 text-xs text-muted-foreground")}
                      >
                        {relative(item.created_at)}
                      </time>
                    </span>
                    {!item.read_at ? (
                      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-violet-600">
                        <span className="sr-only">Unread</span>
                      </span>
                    ) : null}
                  </button>
                  {full ? (
                    <div className="flex shrink-0 items-center gap-4 pb-4 pl-16 text-xs font-medium lg:p-5">
                      <button
                        disabled={saving}
                        className="text-violet-700 hover:underline"
                        onClick={($event: any) => {
                          ctx.emit("change", "/" + item.id + (item.read_at ? "/unread" : "/read"));
                        }}
                      >
                        {" Mark as "}
                        {item.read_at ? "unread" : "read"}
                      </button>
                      <button
                        disabled={saving}
                        className="flex items-center gap-1 text-red-600"
                        onClick={($event: any) => {
                          ctx.emit("change", "/" + item.id, "DELETE");
                        }}
                      >
                        <Trash2 className="size-3.5" />
                        {"Delete "}
                      </button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </>
    );
  };
});
export default NotificationList;
