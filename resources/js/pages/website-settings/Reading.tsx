import { screen, viewValues, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Input } from "@/components/controls";
import type { SelectOption } from "@/components/controls";
import SettingsActions from "@/components/website-settings/SettingsActions";
import SettingsSelect from "@/components/website-settings/SettingsSelect";
import SettingsSwitch from "@/components/website-settings/SettingsSwitch";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { listContents } from "@/lib/content-api";
import { notifyApiError } from "@core/notifications/index";
import { Head } from "@inertiajs/react";

import { House, Info, Layers, Rss, Search } from "lucide-react";
import { derived, field, observe } from "@/model";
import SettingsHeading from "./SettingsHeading";
import SettingsNav from "./SettingsNav";
import { usePreferences } from "./usePreferences";
import "./Reading.css";

const Reading = screen(function ReadingController(ctx) {
  const { canViewContent } = useCmsPermissions();
  const defaults = {
    staticPage: false,
    home: "",
    blog: "",
    posts: 10,
    layout: "List (Full Content)",
    excerpt: 55,
    image: true,
    author: false,
    items: 10,
    feed: "Full text",
    feedImage: true,
    pages: true,
    custom: false,
    results: 10,
  };
  const { form, loading, saving, disabled, save, discard, reset, error, load, ready } = usePreferences(
    "reading",
    defaults,
    {
      staticPage: "reading.homepage_display",
      posts: "reading.posts_per_page",
    },
  );
  const pages = field<SelectOption[]>([]);
  const loadingPages = field(false);
  const pagePlaceholder = derived(() => {
    if (!form.value.staticPage) return "Select a page...";
    if (!canViewContent.value) return "Pages unavailable";
    if (loadingPages.value) return "Loading pages…";
    return pages.value.length ? "Select a page..." : "No published pages";
  });
  observe(
    () => form.value.staticPage,
    async (enabled) => {
      if (!enabled || !canViewContent.value || loadingPages.value || pages.value.length) return;
      loadingPages.value = true;
      try {
        const choices: SelectOption[] = [];
        for (let page = 1; ; page++) {
          const result = await listContents({ content_type: "page", status: "published", per_page: 100, page });
          choices.push(...result.items.map((item) => ({ value: item.id, label: item.title || "Untitled" })));
          if (!result.items.length || page >= result.meta.total_pages) break;
        }
        pages.value = [{ label: "None", value: "" }, ...choices];
      } catch (error) {
        notifyApiError(error, { fallback: "Unable to load published pages." });
      } finally {
        loadingPages.value = false;
      }
    },
  );
  const bindings = {
    canViewContent,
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
    pages,
    loadingPages,
    pagePlaceholder,
  };
  return ($slots) => {
    const {
      canViewContent,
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
      pages,
      loadingPages,
      pagePlaceholder,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Reading" />
        <AppLayout>
          <form
            data-s153ccab33=""
            onSubmit={($event: any) => {
              $event.preventDefault();
              (save as Function)($event);
            }}
            className="settings-editor text-[#171626]"
          >
            {error ? (
              <div data-s153ccab33="" role="alert" className="p-3 text-red-700">
                {error}{" "}
                {!ready ? (
                  <button data-s153ccab33="" type="button" onClick={load}>
                    Retry
                  </button>
                ) : null}
              </div>
            ) : null}
            {saving ? (
              <div data-s153ccab33="" role="status">
                Saving…
              </div>
            ) : null}
            <main data-s153ccab33="" scroll-region="" className="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
              <SettingsHeading
                title="Reading"
                description="Configure how your site's content is displayed and read by your visitors."
              />
              <div data-s153ccab33="" className="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)_minmax(0,0.985fr)]">
                <SettingsNav
                  loading={loading}
                  className="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3"
                  active="Reading"
                />
                <fieldset data-s153ccab33="" disabled={disabled} className="grid min-w-0 content-start gap-4">
                  <article data-s153ccab33="">
                    <header data-s153ccab33="">
                      <span data-s153ccab33="">
                        <House className="size-6" />
                      </span>
                      <div data-s153ccab33="">
                        <h2 data-s153ccab33="">Your Homepage</h2>
                        <p data-s153ccab33="">Choose what visitors see when they visit your site's homepage.</p>
                      </div>
                    </header>
                    {each([false, true], (choice, __index) => (
                      <label
                        data-s153ccab33=""
                        key={String(choice)}
                        className={cx(
                          "flex min-h-14 cursor-pointer items-center gap-7 rounded-xl px-3 py-1",
                          cx({ "bg-[#f3edff]": form.staticPage === choice }),
                        )}
                      >
                        <input
                          data-s153ccab33=""
                          type="radio"
                          name="homepage"
                          checked={form.staticPage === choice}
                          onChange={($event: any) => {
                            form.staticPage = choice;
                          }}
                          value={String(choice)}
                        />
                        <span data-s153ccab33="">
                          {choice ? "A static page" : "Your latest posts"}
                          <span
                            data-s153ccab33=""
                            className="block text-[13px] font-normal leading-4 text-[#28265a]"
                          >
                            {choice
                              ? "Choose a specific page to use as your homepage."
                              : "Display your most recent posts on the homepage."}
                          </span>
                        </span>
                      </label>
                    ))}
                    <div data-s153ccab33="" className="page-fields mt-2 grid gap-3 font-normal">
                      <label data-s153ccab33="" className="field">
                        Homepage
                        <SettingsSelect
                          modelValue={form.home}
                          onUpdateModelValue={($value: any) => {
                            form.home = $value;
                          }}
                          label="Homepage"
                          options={pages}
                          disabled={disabled || !form.staticPage || !pages.length}
                          placeholder={pagePlaceholder}
                        />
                      </label>
                      <label data-s153ccab33="" className="field">
                        Posts page
                        <SettingsSelect
                          modelValue={form.blog}
                          onUpdateModelValue={($value: any) => {
                            form.blog = $value;
                          }}
                          label="Posts page"
                          options={pages}
                          disabled={disabled || !form.staticPage || !pages.length}
                          placeholder={pagePlaceholder}
                        />
                      </label>
                    </div>
                  </article>
                  <article data-s153ccab33="">
                    <header data-s153ccab33="">
                      <span data-s153ccab33="">
                        <Layers className="size-6" />
                      </span>
                      <div data-s153ccab33="">
                        <h2 data-s153ccab33="">Blog Pages</h2>
                        <p data-s153ccab33="">Control how your posts are displayed in list views.</p>
                      </div>
                    </header>
                    <div data-s153ccab33="" className="grid gap-2">
                      <label data-s153ccab33="" className="field">
                        Posts per page
                        <span data-s153ccab33="" className="flex items-center gap-3">
                          <Input
                            type="number"
                            min="1"
                            required
                            max="100"
                            modelValue={form.posts}
                            onUpdateModelValue={($value: any) => {
                              form.posts = $value;
                            }}
                          />
                        </span>
                      </label>
                      <label data-s153ccab33="" className="field">
                        Blog page layout
                        <SettingsSelect
                          modelValue={form.layout}
                          onUpdateModelValue={($value: any) => {
                            form.layout = $value;
                          }}
                          label="Blog page layout"
                          options={["List (Full Content)", "List (Excerpt)", "Grid"]}
                          disabled={disabled}
                        />
                      </label>
                      <label data-s153ccab33="" className="field">
                        Post excerpt length
                        <span data-s153ccab33="" className="flex items-center gap-3">
                          <Input
                            type="number"
                            min="1"
                            required
                            modelValue={form.excerpt}
                            onUpdateModelValue={($value: any) => {
                              form.excerpt = $value;
                            }}
                          />
                          words
                        </span>
                      </label>
                      <label data-s153ccab33="" className="flex items-center gap-3.5">
                        <SettingsSwitch
                          modelValue={form.image}
                          onUpdateModelValue={($value: any) => {
                            form.image = $value;
                          }}
                        />
                        Show featured image in posts list
                      </label>
                      <label data-s153ccab33="" className="flex items-center gap-3.5">
                        <SettingsSwitch
                          modelValue={form.author}
                          onUpdateModelValue={($value: any) => {
                            form.author = $value;
                          }}
                        />
                        Show post author
                      </label>
                    </div>
                  </article>
                </fieldset>
                <fieldset data-s153ccab33="" disabled={disabled} className="grid min-w-0 content-start gap-3.5">
                  <article data-s153ccab33="">
                    <header data-s153ccab33="">
                      <span data-s153ccab33="">
                        <Rss className="size-6" />
                      </span>
                      <div data-s153ccab33="">
                        <h2 data-s153ccab33="">Syndication (RSS)</h2>
                        <p data-s153ccab33="">Configure your RSS feed settings.</p>
                      </div>
                    </header>
                    <div data-s153ccab33="" className="grid gap-2">
                      <label data-s153ccab33="" className="field">
                        Items per feed
                        <span data-s153ccab33="" className="flex items-center gap-3">
                          <Input
                            type="number"
                            min="1"
                            required
                            modelValue={form.items}
                            onUpdateModelValue={($value: any) => {
                              form.items = $value;
                            }}
                          />
                        </span>
                      </label>
                      <label data-s153ccab33="" className="field">
                        Feed content
                        <SettingsSelect
                          modelValue={form.feed}
                          onUpdateModelValue={($value: any) => {
                            form.feed = $value;
                          }}
                          label="Feed content"
                          options={["Full text", "Summary"]}
                          disabled={disabled}
                        />
                      </label>
                      <label data-s153ccab33="" className="flex items-center gap-3.5">
                        <SettingsSwitch
                          modelValue={form.feedImage}
                          onUpdateModelValue={($value: any) => {
                            form.feedImage = $value;
                          }}
                        />
                        Include featured image in feed
                      </label>
                    </div>
                  </article>
                  <article data-s153ccab33="">
                    <header data-s153ccab33="">
                      <span data-s153ccab33="">
                        <Search className="size-6" />
                      </span>
                      <div data-s153ccab33="">
                        <h2 data-s153ccab33="">Search</h2>
                        <p data-s153ccab33="">Configure how search works on your site.</p>
                      </div>
                    </header>
                    <div data-s153ccab33="" className="grid gap-3">
                      <label data-s153ccab33="" className="flex items-center gap-3.5">
                        <SettingsSwitch
                          modelValue={form.pages}
                          onUpdateModelValue={($value: any) => {
                            form.pages = $value;
                          }}
                        />
                        Include pages in search results
                      </label>
                      <label data-s153ccab33="" className="flex items-center gap-3.5">
                        <SettingsSwitch
                          modelValue={form.custom}
                          onUpdateModelValue={($value: any) => {
                            form.custom = $value;
                          }}
                        />
                        Include custom post types
                      </label>
                      <label data-s153ccab33="" className="field">
                        Search results per page
                        <span data-s153ccab33="" className="flex items-center gap-3">
                          <Input
                            type="number"
                            min="1"
                            required
                            modelValue={form.results}
                            onUpdateModelValue={($value: any) => {
                              form.results = $value;
                            }}
                          />
                        </span>
                      </label>
                    </div>
                  </article>
                  <aside data-s153ccab33="">
                    <div data-s153ccab33="" className="rounded-xl bg-[#f2ebff] px-5 py-3">
                      <h2 data-s153ccab33="" className="mb-2 flex items-center gap-3">
                        <Info className="size-6 text-violet-700" />
                        Reading Tip
                      </h2>
                      <p data-s153ccab33="">
                        {" Use the "}
                        <strong data-s153ccab33="">Reading</strong>
                        {" settings to control your homepage, blog display, RSS feeds, and search behaviour. "}
                      </p>
                    </div>
                  </aside>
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
export default Reading;
