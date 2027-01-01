import { screen, viewValues, each } from "@/model";
import { Input } from "@/components/controls";
import SettingsActions from "@/components/website-settings/SettingsActions";
import SettingsGroupForm from "@/components/website-settings/SettingsGroupForm";
import AppLayout from "@/layouts/Administration";
import { getAdminPath } from "@/lib/admin-url";
import type { SettingsGroup } from "@/types/settings";
import { Head } from "@inertiajs/react";

import { Link2, LockKeyhole, ShieldCheck, TriangleAlert } from "lucide-react";
import SettingsHeading from "./SettingsHeading";
import SettingsNav from "./SettingsNav";
import "./Security.css";

const Security = screen(function SecurityController(ctx) {
  const pathKey = "security.admin_path";
  const origin = window.location.origin;
  const destinations = [
    { label: "Sign in", suffix: "login" },
    { label: "Dashboard", suffix: "dashboard" },
  ];
  const confirmSave =
    "Change the admin URL now? The old sign-in and dashboard links will stop working. You will be redirected to the new address.";
  const confirmReset =
    "Reset the admin URL to its default now? This discards your edits and may change the sign-in and dashboard links.";
  function pathSetting(group: SettingsGroup) {
    return group.settings.find((item) => item.key === pathKey);
  }
  function segment(value: unknown) {
    return String(value ?? "")
      .trim()
      .replace(/^\/+|\/+$/g, "")
      .toLowerCase();
  }
  const bindings = { pathKey, origin, destinations, confirmSave, confirmReset };
  return ($slots) => {
    const { pathKey, origin, destinations, confirmSave, confirmReset } = viewValues(bindings);
    return (
      <>
        <Head title="Security" />
        <AppLayout>
          <SettingsGroupForm
            group="security"
            confirmOnSave={confirmSave}
            confirmOnReset={confirmReset}
            editor={(editor: any) => (
              <>
                <form
                  data-se6ee77c70=""
                  className="settings-editor text-[#171626]"
                  onSubmit={($event: any) => {
                    $event.preventDefault();
                    editor.dirty && editor.save();
                  }}
                >
                  <main
                    data-se6ee77c70=""
                    scroll-region=""
                    className="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7"
                  >
                    <SettingsHeading
                      title="Security"
                      description="Manage the address you use to sign in and access your admin console."
                    />
                    <div
                      data-se6ee77c70=""
                      className="grid items-start gap-4 xl:grid-cols-[268px_minmax(0,1fr)_minmax(0,0.70fr)]"
                    >
                      <SettingsNav
                        active="Security"
                        loading={editor.loading}
                        className="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3"
                      />
                      {editor.forbidden ? (
                        <div data-se6ee77c70="" role="alert" className="settings-surface rounded-xl bg-white p-4">
                          {" You do not have permission to view security settings. "}
                        </div>
                      ) : !editor.loading && !editor.groupData ? (
                        <div data-se6ee77c70="" role="alert" className="settings-surface rounded-xl bg-white p-4">
                          {editor.error}{" "}
                          <button
                            data-se6ee77c70=""
                            type="button"
                            className="ml-2 font-semibold text-violet-700"
                            onClick={($event: any) => {
                              editor.load();
                            }}
                          >
                            Retry
                          </button>
                        </div>
                      ) : editor.groupData && !editor.loading ? (
                        <>
                          <section data-se6ee77c70="" className="grid min-w-0 gap-3">
                            <article data-se6ee77c70="">
                              <header data-se6ee77c70="">
                                <span data-se6ee77c70="">
                                  <LockKeyhole />
                                </span>
                                <div data-se6ee77c70="">
                                  <h2 data-se6ee77c70="">Admin URL</h2>
                                  <p data-se6ee77c70="">Choose a unique path for your console.</p>
                                </div>
                              </header>
                              <label data-se6ee77c70="" htmlFor="admin-path" className="mb-2 block">
                                Admin path
                              </label>
                              <div data-se6ee77c70="" className="flex items-center gap-2">
                                <span data-se6ee77c70="" className="text-slate-500" aria-hidden="true">
                                  /
                                </span>
                                <Input
                                  id="admin-path"
                                  type="text"
                                  required
                                  minLength={3}
                                  maxLength={64}
                                  autoComplete="off"
                                  autocapitalize="none"
                                  spellCheck={false}
                                  disabled={!editor.canEdit || pathSetting(editor.groupData)?.read_only}
                                  modelValue={String(editor.values[pathKey] ?? "")}
                                  aria-invalid={!!editor.fieldErrors[pathKey]}
                                  aria-describedby="path-help path-error"
                                  onUpdateModelValue={($event: any) => {
                                    editor.setValue(pathKey, $event);
                                  }}
                                />
                              </div>
                              <p data-se6ee77c70="" id="path-help" className="mt-2">
                                {
                                  " Use 3–64 letters, numbers or single hyphens. Reserved paths include admin, backend and login. "
                                }
                              </p>
                              <div
                                data-se6ee77c70=""
                                id="path-error"
                                role="alert"
                                className="mt-2 text-red-700 empty:hidden"
                              >
                                {editor.fieldErrors[pathKey] || editor.error}
                              </div>
                              {!editor.canEdit && !editor.saving && !editor.resetting ? (
                                <p data-se6ee77c70="" className="mt-2">
                                  You have read-only access.
                                </p>
                              ) : null}
                              {editor.resetting ? (
                                <p data-se6ee77c70="" role="status">
                                  Resetting admin URL…
                                </p>
                              ) : null}
                            </article>
                            <article data-se6ee77c70="">
                              <header data-se6ee77c70="">
                                <span data-se6ee77c70="">
                                  <Link2 />
                                </span>
                                <div data-se6ee77c70="">
                                  <h2 data-se6ee77c70="">URL Preview</h2>
                                  <p data-se6ee77c70="">
                                    {editor.dirty
                                      ? "These addresses will take effect after you save."
                                      : "These are your current admin addresses."}
                                  </p>
                                </div>
                              </header>
                              <dl data-se6ee77c70="" className="grid gap-3">
                                {each(destinations, (destination, __index) => (
                                  <div data-se6ee77c70="" key={destination.suffix}>
                                    <dt data-se6ee77c70="" className="mb-1">
                                      {destination.label}
                                    </dt>
                                    <dd
                                      data-se6ee77c70=""
                                      className="break-all rounded-lg bg-[#f7f5fc] px-3 py-2.5 font-mono text-[13px] font-normal text-slate-600"
                                    >
                                      {origin}/
                                      <strong data-se6ee77c70="" className="text-violet-700">
                                        {segment(editor.values[pathKey]) || "…"}
                                      </strong>
                                      /{destination.suffix}
                                    </dd>
                                  </div>
                                ))}
                              </dl>
                            </article>
                          </section>
                          <section data-se6ee77c70="" className="grid min-w-0 gap-3">
                            <article data-se6ee77c70="">
                              <header data-se6ee77c70="">
                                <span data-se6ee77c70="">
                                  <TriangleAlert />
                                </span>
                                <div data-se6ee77c70="">
                                  <h2 data-se6ee77c70="">Before You Save</h2>
                                  <p data-se6ee77c70="">Changing the path affects everyone who signs in.</p>
                                </div>
                              </header>
                              <p data-se6ee77c70="" className="mb-3">
                                {" The current path "}
                                <code data-se6ee77c70="" className="font-semibold text-violet-700">
                                  /{getAdminPath()}
                                </code>
                                {" stops working immediately. You’ll be redirected to the new address. "}
                              </p>
                              <p data-se6ee77c70="">
                                {
                                  " Update your bookmarks and share the new sign-in link with your team. If your server caches Laravel routes, clear the route cache after saving. "
                                }
                              </p>
                            </article>
                            <aside data-se6ee77c70="">
                              <div data-se6ee77c70="" className="rounded-xl bg-[#f0e9ff] p-4">
                                <h2 data-se6ee77c70="" className="flex items-center gap-3">
                                  <ShieldCheck className="shrink-0 text-violet-700" />
                                  Security Tip
                                </h2>
                                <p data-se6ee77c70="" className="mt-2">
                                  {
                                    " A custom path can still be discovered. Protect the console with HTTPS, strong passwords, role permissions and sign-in rate limits. "
                                  }
                                </p>
                              </div>
                            </aside>
                          </section>
                        </>
                      ) : null}
                    </div>
                  </main>
                  {editor.groupData && !editor.forbidden ? (
                    <SettingsActions
                      disabled={editor.loading || editor.saving || editor.resetting}
                      resetDisabled={
                        !editor.canManage ||
                        !pathSetting(editor.groupData)?.is_set ||
                        pathSetting(editor.groupData)?.read_only
                      }
                      unchanged={!editor.dirty || !editor.canEdit}
                      saving={editor.saving}
                      onDiscard={($event: any) => {
                        editor.discard();
                      }}
                      onReset={($event: any) => {
                        editor.reset(pathKey);
                      }}
                    />
                  ) : null}
                </form>
              </>
            )}
          />
        </AppLayout>
      </>
    );
  };
});
export default Security;
