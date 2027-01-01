import { screen, viewValues, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import NotificationList from "@/components/inbox/NotificationList";
import { Button } from "@/components/controls";
import { ConfirmDialog } from "@/components/controls";
import { Pagination } from "@/components/controls";
import { Select } from "@/components/controls";
import { inboxApi, useInbox } from "@/composables/useInbox";
import AppLayout from "@/layouts/Administration";
import { apiData } from "@/lib/api";
import { Head } from "@inertiajs/react";

import { Bell, CheckCheck, Inbox, LockKeyhole, SlidersHorizontal, Trash2 } from "lucide-react";
import { derived, mount, field } from "@/model";

const Notifications = screen(function NotificationsController(ctx) {
  const {
    items,
    count,
    page,
    last,
    category,
    categories,
    status,
    loading,
    saving,
    error,
    refresh,
    change,
    open,
    go,
  } = useInbox();
  type Preference = { in_app: boolean; email: boolean; mandatory: boolean };
  const preferences = field<Record<string, Preference>>({}),
    busy = field(false),
    failed = field(false);
  async function settings(key?: string, field?: "email" | "in_app") {
    busy.value = true;
    failed.value = false;
    try {
      const body =
        key && field
          ? { category: key, ...preferences.value[key], [field]: !preferences.value[key][field] }
          : null;
      preferences.value = (
        await apiData<Record<string, Preference>>(
          inboxApi + "/preferences",
          body ? { method: "PUT", body: JSON.stringify(body) } : {},
        )
      ).data;
    } catch {
      failed.value = true;
    } finally {
      busy.value = false;
    }
  }
  const confirmClear = field(false);
  const tabs = [
    { value: "", label: "All" },
    { value: "unread", label: "Unread" },
    { value: "read", label: "Read" },
  ];
  const options = derived(() => [
    { value: "", label: "All categories" },
    ...categories.value.map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) })),
  ]);
  function filter(value: string) {
    status.value = value;
    go(1);
  }
  async function clearHistory() {
    await change("", "DELETE");
    confirmClear.value = false;
  }
  mount(() => settings());
  const bindings = {
    items,
    count,
    page,
    last,
    category,
    categories,
    status,
    loading,
    saving,
    error,
    refresh,
    change,
    open,
    go,
    preferences,
    busy,
    failed,
    confirmClear,
    tabs,
    options,
  };
  return ($slots) => {
    const {
      items,
      count,
      page,
      last,
      category,
      categories,
      status,
      loading,
      saving,
      error,
      refresh,
      change,
      open,
      go,
      preferences,
      busy,
      failed,
      confirmClear,
      tabs,
      options,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Notifications" />
        <AppLayout>
          <main className="mx-auto w-full max-w-[1700px] space-y-5 px-5 pb-8 pt-5 text-sm text-[#171626] md:px-7">
            <header className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#f0e7ff] text-violet-700">
                  <Bell className="size-[22px]" />
                </span>
                <div>
                  <h1 className="text-[22px] font-extrabold leading-tight tracking-[-0.03em] text-[#101126]">
                    Notifications
                  </h1>
                  <p className="mt-1 text-[15px] text-[#25243e]">
                    Review updates from your website and choose how you receive alerts.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="outline"
                  className="h-11 rounded-[10px] border-[#d9d5e7] bg-white text-[13px] hover:text-red-600"
                  disabled={saving || (!items.length && !category && !status)}
                  onClick={($event: any) => {
                    bindings.confirmClear.value = true;
                  }}
                >
                  <Trash2 className="size-4" />
                  Clear history
                </Button>
                <Button
                  className="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px] text-white"
                  disabled={!count || saving}
                  onClick={($event: any) => {
                    change("/read-all");
                  }}
                >
                  <CheckCheck className="size-4" />
                  Mark all as read
                </Button>
              </div>
            </header>
            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_370px]">
              <section className="min-w-0 space-y-5" aria-label="Notification history">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div
                    role="group"
                    aria-label="Read status"
                    className="flex max-w-full gap-1 overflow-x-auto rounded-[13px] border border-[#e3dfec]/80 bg-white/80 p-1"
                  >
                    {each(tabs, (tab, __index) => (
                      <button
                        key={tab.value}
                        aria-pressed={status === tab.value}
                        disabled={saving}
                        className={cx(
                          "flex h-[38px] shrink-0 items-center gap-2 rounded-[10px] px-3 font-semibold sm:px-4",
                          cx(
                            status === tab.value
                              ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                              : "hover:bg-violet-50",
                          ),
                        )}
                        onClick={($event: any) => {
                          filter(tab.value);
                        }}
                      >
                        {tab.label}
                        {tab.value === "unread" ? (
                          <span
                            className={cx(
                              "rounded-full px-2 py-0.5 text-[11px]",
                              cx(status === "unread" ? "bg-white/20" : "bg-[#f0e7ff] text-violet-700"),
                            )}
                          >
                            {count}
                          </span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                  <Select
                    modelValue={category}
                    onUpdateModelValue={($value: any) => {
                      bindings.category.value = $value;
                    }}
                    options={options}
                    disabled={saving}
                    aria-label="Category"
                    className="sm:w-48"
                    onChange={($event: any) => {
                      go(1);
                    }}
                  />
                </div>
                <div className="overflow-hidden rounded-[14px] border border-[#e2dfed]/80 bg-white shadow-[0_2px_8px_rgba(32,24,64,.035)]">
                  {!items.length && !loading && !error ? (
                    <div
                      className="flex min-h-80 flex-col items-center justify-center px-6 py-12 text-center"
                      role="status"
                    >
                      <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-[#f3edff] text-violet-700">
                        <Inbox className="size-7" />
                      </span>
                      <h2 className="text-lg font-bold">
                        {status || category ? "No notifications match your filters" : "No notifications yet"}
                      </h2>
                      <p className="mt-1.5 text-[#67657b]">
                        {status || category
                          ? "Try a different category or read status."
                          : "New updates from your website will appear here."}
                      </p>
                      {status || category ? (
                        <Button
                          variant="outline"
                          className="mt-5 rounded-[10px]"
                          onClick={($event: any) => {
                            bindings.category.value = "";
                            filter("");
                          }}
                        >
                          Reset filters
                        </Button>
                      ) : null}
                    </div>
                  ) : (
                    <NotificationList
                      {...{ items, loading, error, saving }}
                      full
                      onChange={change}
                      onOpen={open}
                      onRetry={refresh}
                    />
                  )}
                  {last > 1 ? (
                    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#efedf3] p-4 text-[13px] text-[#67657b]">
                      {" Page "}
                      {page}
                      {" of "}
                      {last}
                      <Pagination page={page} totalPages={last} disabled={loading || saving} onChange={go} />
                    </footer>
                  ) : null}
                </div>
              </section>
              <aside className="rounded-[14px] border border-[#e2dfed]/80 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.035)]">
                <header className="mb-4 flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-[10px] bg-[#f0e5ff] text-violet-700">
                    <SlidersHorizontal className="size-5" />
                  </span>
                  <h2 className="text-[18px] font-extrabold tracking-tight">Delivery preferences</h2>
                </header>
                {failed ? (
                  <p className="mb-3 text-red-700" role="alert">
                    {" Could not load or save preferences. "}
                    <button
                      className="underline"
                      onClick={($event: any) => {
                        settings();
                      }}
                    >
                      Reload
                    </button>
                  </p>
                ) : null}
                {busy && !Object.keys(preferences).length ? (
                  <p role="status">Loading preferences…</p>
                ) : (
                  <table className="w-full text-left text-[13px]" aria-busy={busy}>
                    <thead className="text-xs text-[#67657b]">
                      <tr>
                        <th className="pb-3 font-medium">Category</th>
                        <th className="w-16 pb-3 text-center font-medium">In-app</th>
                        <th className="w-16 pb-3 text-center font-medium">Email</th>
                      </tr>
                    </thead>
                    <tbody>
                      {each(preferences, (pref, key) => (
                        <tr key={key} className="h-11 border-t border-[#efedf3]">
                          <th scope="row" className="font-medium capitalize [overflow-wrap:anywhere]">
                            {key}{" "}
                            {pref.mandatory ? (
                              <LockKeyhole className="ml-1 inline size-3 text-[#77748a]" aria-label="Required" />
                            ) : null}
                          </th>
                          {each(["in_app", "email"] as const, (field, __index) => (
                            <td key={field} className="text-center">
                              <label className="inline-flex size-10 items-center justify-center">
                                <input
                                  type="checkbox"
                                  role="switch"
                                  className="peer sr-only"
                                  aria-label={key + " " + field}
                                  checked={pref[field]}
                                  disabled={busy || (field === "in_app" ? pref.mandatory : !pref.in_app)}
                                  onClick={($event: any) => {
                                    $event.preventDefault();
                                    settings(String(key), field);
                                  }}
                                />
                                <span className="h-5 w-9 cursor-pointer rounded-full bg-[#dcd9e6] p-[3px] transition-colors after:block after:size-3.5 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:bg-violet-600 peer-checked:after:translate-x-4 peer-focus-visible:ring-2 peer-focus-visible:ring-violet-400 peer-focus-visible:ring-offset-2 peer-disabled:cursor-not-allowed peer-disabled:opacity-50" />
                              </label>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <p className="mt-3 rounded-[10px] bg-[#f8f6fc] p-3 text-xs leading-5 text-[#615e76]">
                  {
                    " Security and system alerts always appear in your inbox. Email alerts require a verified address and in-app delivery. "
                  }
                </p>
              </aside>
            </div>
            <ConfirmDialog
              open={confirmClear}
              onUpdateOpen={($value: any) => {
                bindings.confirmClear.value = $value;
              }}
              title="Clear notification history?"
              description="This permanently deletes all your notifications, including those hidden by filters."
              confirmLabel="Clear history"
              variant="destructive"
              loading={saving}
              onConfirm={clearHistory}
            />
          </main>
        </AppLayout>
      </>
    );
  };
});
export default Notifications;
