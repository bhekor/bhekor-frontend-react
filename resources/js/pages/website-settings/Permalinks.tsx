import { screen, viewValues, each, cssStyle, Dynamic } from "@/model";
import { Input } from "@/components/controls";
import SettingsActions from "@/components/website-settings/SettingsActions";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { apiData } from "@/lib/api";
import { clearWebsiteCache } from "@/lib/settings-api";
import { notifyApiError, toast } from "@core/notifications/index";
import { Head } from "@inertiajs/react";

import { ChevronRight, ExternalLink, Globe, Info, Lightbulb, Link2, RefreshCcw, Trash2, Zap } from "lucide-react";
import { derived, field } from "@/model";
import SettingsHeading from "./SettingsHeading";
import SettingsNav from "./SettingsNav";
import { usePreferences } from "./usePreferences";
import "./Permalinks.css";

const Permalinks = screen(function PermalinksController(ctx) {
  const actions = [
    ["Regenerate Rewrite Rules", RefreshCcw],
    ["Clear Permalink Cache", Trash2],
  ] as const;
  const origin = window.location.origin;
  const tags = {
    year: "2026",
    monthnum: "01",
    day: "20",
    hour: "12",
    minute: "30",
    second: "00",
    post_id: "123",
    postname: "sample-post",
    category: "news",
    author: "admin",
  };
  const structures = [
    ["Default", "/posts/%postname%"],
    ["Plain", "/?p=%post_id%"],
    ["Day and name", "/%year%/%monthnum%/%day%/%postname%/"],
    ["Month and name", "/%year%/%monthnum%/%postname%/"],
    ["Numeric", "/archives/%post_id%"],
    ["Post name", "/%postname%/"],
    ["Custom structure", ""],
  ] as const;
  const defaults = { choice: "Default", custom: "/archives/%post_id%" };
  const { form, loading, saving, disabled, save, discard, reset, error, load, ready, dirty } = usePreferences(
    "permalinks",
    defaults,
  );
  const { canManageSettings } = useCmsPermissions();
  const running = field(false);
  async function runAction(action: string) {
    if (running.value || !canManageSettings.value) return;
    running.value = true;
    try {
      if (action === "Regenerate Rewrite Rules") {
        if (dirty.value) {
          toast.info("Save permalink changes before regenerating rules.");
          return;
        }
        const { data } = await apiData<{ pattern: string }>("/api/v1/settings/rebuild-permalinks", {
          method: "POST",
        });
        toast.success("Rebuilt the post URL rule for " + data.pattern);
      } else if (await clearWebsiteCache()) toast.success("Permalink and page caches cleared.");
    } catch (error) {
      notifyApiError(error, { fallback: "Unable to update permalink rules." });
    } finally {
      running.value = false;
    }
  }
  function example(path: string, page = false) {
    const values = page ? { ...tags, post_id: "456", postname: "sample-page" } : tags;
    return (
      origin +
      "/" +
      path
        .replace(/^\/+/, "")
        .replace(/%(\w+)%/g, (match, key: keyof typeof tags) => (Object.hasOwn(values, key) ? values[key] : match))
    );
  }
  const previews = derived(() => {
    const path = structures.find(([name]) => name === form.value.choice)?.[1] || form.value.custom;
    const base = origin;
    return {
      Post: example(path),
      Page: origin + "/pages/sample-page",
      Category: base + "/category/news",
      Author: base + "/author/admin",
    };
  });
  function appendTag(tag: string) {
    form.value.choice = "Custom structure";
    form.value.custom = form.value.custom.replace(/\/*$/, "") + "/%" + tag + "%";
  }
  const bindings = {
    actions,
    origin,
    tags,
    structures,
    defaults,
    form,
    loading,
    saving,
    disabled,
    save,
    discard,
    reset,
    error,
    load,
    ready,
    dirty,
    canManageSettings,
    running,
    previews,
  };
  return ($slots) => {
    const {
      actions,
      origin,
      tags,
      structures,
      defaults,
      form,
      loading,
      saving,
      disabled,
      save,
      discard,
      reset,
      error,
      load,
      ready,
      dirty,
      canManageSettings,
      running,
      previews,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Permalinks" />
        <AppLayout>
          <form
            data-sd2224fe86=""
            onSubmit={($event: any) => {
              $event.preventDefault();
              (save as Function)($event);
            }}
            className="settings-editor text-[#171626]"
          >
            {error ? (
              <div data-sd2224fe86="" role="alert" className="p-3 text-red-700">
                {error}{" "}
                {!ready ? (
                  <button data-sd2224fe86="" type="button" onClick={load}>
                    Retry
                  </button>
                ) : null}
              </div>
            ) : null}
            {saving ? (
              <div data-sd2224fe86="" role="status">
                Saving…
              </div>
            ) : null}
            <main data-sd2224fe86="" scroll-region="" className="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
              <SettingsHeading
                title="Permalinks"
                description="Configure the URL structure for your posts, pages, and other content types."
              />
              <div data-sd2224fe86="" className="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)_minmax(0,0.70fr)]">
                <SettingsNav
                  loading={loading}
                  className="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3"
                  active="Permalinks"
                />
                <fieldset data-sd2224fe86="" style={cssStyle("display: contents")} disabled={disabled}>
                  <section data-sd2224fe86="" className="grid min-w-0 content-start gap-3">
                    <article data-sd2224fe86="">
                      <header data-sd2224fe86="">
                        <span data-sd2224fe86="">
                          <Info />
                        </span>
                        <div data-sd2224fe86="">
                          <h2 data-sd2224fe86="">Permalink Structure</h2>
                          <p data-sd2224fe86="">
                            Choose how your site URLs are structured. This will apply to posts, pages, and
                            archives.
                          </p>
                        </div>
                      </header>
                      {each(structures, ([name, path]) => (
                        <label data-sd2224fe86="" key={name} className="choice">
                          <input
                            data-sd2224fe86=""
                            type="radio"
                            name="structure"
                            checked={form.choice === name}
                            onChange={($event: any) => {
                              form.choice = name;
                            }}
                            value={name}
                          />
                          <span data-sd2224fe86="">
                            <strong data-sd2224fe86="">{name}</strong>
                            <span data-sd2224fe86="" className="block text-[#303055]">
                              {path
                                ? "Example: " + example(path)
                                : "Create a custom URL structure using available tags."}
                            </span>
                          </span>
                        </label>
                      ))}
                      <div data-sd2224fe86="" className="mt-1 flex flex-wrap gap-1 rounded-lg sm:ml-12">
                        <span data-sd2224fe86="" className="rounded-l-lg bg-[#eeeeFA] px-3 py-2 text-[#454569]">
                          {origin}
                        </span>
                        <Input
                          modelValue={form.custom}
                          onUpdateModelValue={($value: any) => {
                            form.custom = $value;
                          }}
                          aria-label="Custom permalink structure"
                          className="min-w-0 flex-1 basis-40 rounded-lg px-3 py-2"
                          onFocus={($event: any) => {
                            form.choice = "Custom structure";
                          }}
                        />
                      </div>
                    </article>
                    <article data-sd2224fe86="">
                      <header data-sd2224fe86="">
                        <span data-sd2224fe86="">
                          <Globe />
                        </span>
                        <div data-sd2224fe86="">
                          <h2 data-sd2224fe86="">Available Tags</h2>
                          <p data-sd2224fe86="">Use these tags to build your custom URL structure.</p>
                        </div>
                      </header>
                      <div data-sd2224fe86="" className="flex flex-wrap gap-2">
                        {each(tags, (_, tag) => (
                          <button
                            data-sd2224fe86=""
                            key={tag}
                            type="button"
                            className="rounded-[10px] bg-[#efe6ff] px-3 py-1.5 font-semibold text-[#480bde] hover:bg-violet-200"
                            onClick={($event: any) => {
                              appendTag(tag);
                            }}
                          >
                            {" %"}
                            {tag}
                            {"% "}
                          </button>
                        ))}
                      </div>
                    </article>
                  </section>
                  <section data-sd2224fe86="" className="grid min-w-0 content-start gap-3.5">
                    <article data-sd2224fe86="">
                      <header data-sd2224fe86="">
                        <span data-sd2224fe86="">
                          <Link2 />
                        </span>
                        <div data-sd2224fe86="">
                          <h2 data-sd2224fe86="">Permalink Preview</h2>
                          <p data-sd2224fe86="">See how your URLs will look with the current setup.</p>
                        </div>
                      </header>
                      {each(previews, (url, label) => (
                        <div
                          data-sd2224fe86=""
                          key={label}
                          className="grid min-h-[42px] grid-cols-[20%_1fr_auto] items-center gap-1 rounded-lg px-2 even:bg-[#f7f6fb]"
                        >
                          <strong data-sd2224fe86="">{label}</strong>
                          <a
                            data-sd2224fe86=""
                            className="break-all font-medium text-[#5100ff] hover:underline"
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {url}
                          </a>
                          <ExternalLink className="size-4 text-[#5100ff]" />
                        </div>
                      ))}
                    </article>
                    <article data-sd2224fe86="" className="actions">
                      <header data-sd2224fe86="">
                        <span data-sd2224fe86="">
                          <Zap />
                        </span>
                        <h2 data-sd2224fe86="">Quick Actions</h2>
                      </header>
                      <div data-sd2224fe86="" className="grid gap-1">
                        {each(actions, ([label, icon]) => (
                          <button
                            data-sd2224fe86=""
                            key={label}
                            type="button"
                            className="flex min-h-10 w-full items-center gap-5 rounded-lg px-3 font-semibold hover:bg-violet-50"
                            disabled={running || !canManageSettings}
                            onClick={($event: any) => {
                              runAction(label);
                            }}
                          >
                            <Dynamic as={icon} className="size-5" />
                            {label}
                            <ChevronRight className="ml-auto size-4" />
                          </button>
                        ))}
                      </div>
                    </article>
                    <aside data-sd2224fe86="">
                      <div data-sd2224fe86="" className="rounded-xl bg-[#f0e9ff] px-3 py-3">
                        <h2 data-sd2224fe86="" className="flex items-center gap-4">
                          <Lightbulb className="size-8 text-violet-700" />
                          Permalinks Tip
                        </h2>
                        <p data-sd2224fe86="" className="mt-1 px-5">
                          {" A clean, descriptive URL structure (like "}
                          <strong data-sd2224fe86="">Post name</strong>
                          {") is recommended for better SEO and a more user-friendly experience. "}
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
export default Permalinks;
