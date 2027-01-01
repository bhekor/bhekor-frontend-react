import { screen, viewValues, each, cssStyle } from "@/model";
import { Input } from "@/components/controls";
import { Textarea } from "@/components/controls";
import SettingsActions from "@/components/website-settings/SettingsActions";
import SettingsSelect from "@/components/website-settings/SettingsSelect";
import SettingsSwitch from "@/components/website-settings/SettingsSwitch";
import AppLayout from "@/layouts/Administration";
import { usePreferences } from "./usePreferences";
import { Head } from "@inertiajs/react";

import { Info, Layers, MessageCircleMore, ShieldCheck, User } from "lucide-react";
import SettingsHeading from "./SettingsHeading";
import SettingsNav from "./SettingsNav";
import "./Discussion.css";

const Discussion = screen(function DiscussionController(ctx) {
  const options = [
    ["posts", "Allow comments on new posts"],
    ["pages", "Allow comments on pages"],
    ["approval", "Require comment approval"],
    ["identity", "Comment author must fill in name and email"],
    ["cookies", "Show comment cookies opt-in checkbox"],
  ] as const;
  function defaults() {
    return {
      posts: true,
      pages: false,
      approval: true,
      identity: true,
      cookies: true,
      queue: "URL, http, https, www.",
      trash: "spam, buy now, casino",
      perPage: 20,
      order: "Oldest first",
      threaded: true,
      depth: 3,
      avatars: true,
      avatar: "Gravatar (Global)",
      size: 64,
    };
  }
  const { form, loading, saving, disabled, save, discard, reset, error, load, ready } = usePreferences(
    "discussion",
    defaults(),
  );
  const bindings = { options, form, loading, saving, disabled, save, discard, reset, error, load, ready };
  return ($slots) => {
    const { options, form, loading, saving, disabled, save, discard, reset, error, load, ready } =
      viewValues(bindings);
    return (
      <>
        <Head title="Discussion" />
        <AppLayout>
          <form
            data-s37bbac7e0=""
            onSubmit={($event: any) => {
              $event.preventDefault();
              (save as Function)($event);
            }}
            className="settings-editor text-[#171626]"
          >
            {error ? (
              <div data-s37bbac7e0="" role="alert" className="p-3 text-red-700">
                {error}{" "}
                {!ready ? (
                  <button data-s37bbac7e0="" type="button" onClick={load}>
                    Retry
                  </button>
                ) : null}
              </div>
            ) : null}
            {saving ? (
              <div data-s37bbac7e0="" role="status">
                Saving…
              </div>
            ) : null}
            <main data-s37bbac7e0="" scroll-region="" className="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
              <SettingsHeading
                title="Discussion"
                description="Control comments, feedback, and user discussions on your site."
              />
              <div data-s37bbac7e0="" className="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)_minmax(0,1.065fr)]">
                <SettingsNav
                  loading={loading}
                  className="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3"
                  active="Discussion"
                />
                <fieldset data-s37bbac7e0="" style={cssStyle("display: contents")} disabled={disabled}>
                  <section data-s37bbac7e0="" className="grid min-w-0 content-start gap-4">
                    <article data-s37bbac7e0="">
                      <header data-s37bbac7e0="">
                        <span data-s37bbac7e0="">
                          <MessageCircleMore />
                        </span>
                        <h2 data-s37bbac7e0="">Comment Settings</h2>
                      </header>
                      <div data-s37bbac7e0="" className="grid gap-3">
                        {each(options, ([key, label]) => (
                          <label data-s37bbac7e0="" key={key} className="switch">
                            <SettingsSwitch
                              modelValue={form[key]}
                              onUpdateModelValue={($value: any) => {
                                form[key] = $value;
                              }}
                            />
                            {label}
                          </label>
                        ))}
                      </div>
                    </article>
                    <article data-s37bbac7e0="">
                      <header data-s37bbac7e0="">
                        <span data-s37bbac7e0="">
                          <ShieldCheck />
                        </span>
                        <h2 data-s37bbac7e0="">Comment Moderation</h2>
                      </header>
                      <div data-s37bbac7e0="" className="grid gap-3">
                        <label data-s37bbac7e0="">
                          Hold a comment in the queue if it contains
                          <Textarea
                            modelValue={form.queue}
                            onUpdateModelValue={($value: any) => {
                              form.queue = $value;
                            }}
                            aria-describedby="terms-help"
                          />
                        </label>
                        <label data-s37bbac7e0="">
                          Move a comment to trash if it contains
                          <Textarea
                            modelValue={form.trash}
                            onUpdateModelValue={($value: any) => {
                              form.trash = $value;
                            }}
                            aria-describedby="terms-help"
                          />
                        </label>
                        <p data-s37bbac7e0="" id="terms-help" className="-mt-1">
                          Separate multiple words or phrases with commas.
                        </p>
                      </div>
                    </article>
                  </section>
                  <section data-s37bbac7e0="" className="grid min-w-0 content-start gap-3.5">
                    <article data-s37bbac7e0="">
                      <header data-s37bbac7e0="">
                        <span data-s37bbac7e0="">
                          <Layers />
                        </span>
                        <h2 data-s37bbac7e0="">Comment Display</h2>
                      </header>
                      <div data-s37bbac7e0="" className="fields">
                        <label data-s37bbac7e0="" className="row">
                          Comments per page
                          <Input
                            type="number"
                            min="1"
                            modelValue={form.perPage}
                            onUpdateModelValue={($value: any) => {
                              form.perPage = $value;
                            }}
                          />
                        </label>
                        <label data-s37bbac7e0="" className="row">
                          Comments order
                          <SettingsSelect
                            modelValue={form.order}
                            onUpdateModelValue={($value: any) => {
                              form.order = $value;
                            }}
                            label="Comments order"
                            options={["Oldest first", "Newest first"]}
                          />
                        </label>
                        <label data-s37bbac7e0="" className="switch mt-1.5">
                          <SettingsSwitch
                            modelValue={form.threaded}
                            onUpdateModelValue={($value: any) => {
                              form.threaded = $value;
                            }}
                          />
                          Enable threaded (nested) comments
                        </label>
                        <label data-s37bbac7e0="" className="row text-[#5c5970]">
                          <span data-s37bbac7e0="" className="nested">
                            Maximum reply depth
                          </span>
                          <Input
                            type="number"
                            min="1"
                            modelValue={form.depth}
                            onUpdateModelValue={($value: any) => {
                              form.depth = $value;
                            }}
                            disabled={!form.threaded}
                          />
                        </label>
                      </div>
                    </article>
                    <article data-s37bbac7e0="">
                      <header data-s37bbac7e0="">
                        <span data-s37bbac7e0="">
                          <User />
                        </span>
                        <div data-s37bbac7e0="">
                          <h2 data-s37bbac7e0="">Avatars</h2>
                          <p data-s37bbac7e0="">Display profile pictures next to comments.</p>
                        </div>
                      </header>
                      <div data-s37bbac7e0="" className="fields">
                        <label data-s37bbac7e0="" className="switch">
                          <SettingsSwitch
                            modelValue={form.avatars}
                            onUpdateModelValue={($value: any) => {
                              form.avatars = $value;
                            }}
                          />
                          Show avatars
                        </label>
                        <label data-s37bbac7e0="" className="row">
                          <span data-s37bbac7e0="" className="indent">
                            Default avatar
                          </span>
                          <SettingsSelect
                            modelValue={form.avatar}
                            onUpdateModelValue={($value: any) => {
                              form.avatar = $value;
                            }}
                            label="Default avatar"
                            options={["Gravatar (Global)", "Blank", "Initials"]}
                            disabled={!form.avatars}
                          />
                        </label>
                        <label data-s37bbac7e0="" className="row">
                          <span data-s37bbac7e0="" className="indent">
                            Avatar size
                          </span>
                          <span data-s37bbac7e0="" className="relative">
                            <Input
                              type="number"
                              min="1"
                              modelValue={form.size}
                              onUpdateModelValue={($value: any) => {
                                form.size = $value;
                              }}
                              disabled={!form.avatars}
                              aria-label="Avatar size in pixels"
                            />
                            <span
                              data-s37bbac7e0=""
                              className="pointer-events-none absolute top-2"
                              style={cssStyle({ left: String(form.size).length + 0.5 + "ch", marginLeft: "14px" })}
                            >
                              px
                            </span>
                          </span>
                        </label>
                      </div>
                    </article>
                    <aside data-s37bbac7e0="">
                      <div data-s37bbac7e0="" className="rounded-xl bg-[#f1eaff] px-5 py-2.5">
                        <h2 data-s37bbac7e0="" className="mb-2 flex items-center gap-3">
                          <Info className="size-6 text-violet-700" />
                          Discussion Tip
                        </h2>
                        <p data-s37bbac7e0="">
                          {
                            " Use the Discussion settings to manage comments, reduce spam, and control how discussions appear on your site. "
                          }
                        </p>
                      </div>
                    </aside>
                  </section>
                </fieldset>
              </div>
            </main>
            <SettingsActions disabled={disabled} onReset={reset} onDiscard={discard} />
          </form>
        </AppLayout>
      </>
    );
  };
});
export default Discussion;
