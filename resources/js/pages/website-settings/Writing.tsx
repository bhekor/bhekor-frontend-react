import { screen, viewValues, each, cssStyle, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Input } from "@/components/controls";
import { Textarea } from "@/components/controls";
import SettingsActions from "@/components/website-settings/SettingsActions";
import SettingsSelect from "@/components/website-settings/SettingsSelect";
import SettingsSwitch from "@/components/website-settings/SettingsSwitch";
import AppLayout from "@/layouts/Administration";
import { listTerms } from "@/lib/taxonomy-api";
import { toast } from "@core/notifications/index";
import { Head } from "@inertiajs/react";

import { CalendarDays, Feather, FileText, Info, Pencil } from "lucide-react";
import { mount, field } from "@/model";
import SettingsHeading from "./SettingsHeading";
import SettingsNav from "./SettingsNav";
import { usePreferences } from "./usePreferences";
import "./Writing.css";

const Writing = screen(function WritingController(ctx) {
  const columns = [
    [
      {
        title: "Writing Settings",
        description: "Set default options for creating and editing content.",
        icon: Pencil,
        switches: [
          ["autosave", "Enable autosave when writing", true],
          ["revisions", "Enable revision history", true],
          ["word_count", "Enable word count in editor", false],
        ],
        fields: [
          ["format", "Default post format", ["Standard", "Gallery", "Video", "Audio"]],
          ["editor", "Default editor", ["Block Editor (Branble)", "Classic Editor"]],
          ["category", "Default category", ["Uncategorized"]],
        ],
      },
      {
        title: "Content Defaults",
        description: "Set default values for new posts and pages.",
        icon: FileText,
        switches: [],
        fields: [],
      },
    ],
    [
      {
        title: "Publishing Settings",
        description: "Configure how content is published and scheduled.",
        icon: CalendarDays,
        switches: [
          ["schedule", "Allow scheduled publishing", true],
          ["authors", "Allow authors to publish content", true],
          ["review", "Require editorial review before publishing", false],
        ],
        fields: [
          ["status", "Default post status", ["Draft", "Pending review", "Published"]],
          ["expiration", "Post expiration", ["Do not expire", "After 7 days", "After 30 days"]],
        ],
      },
      {
        title: "Writing Enhancements",
        description: "Additional writing and formatting options.",
        icon: Feather,
        switches: [
          ["patterns", "Enable text patterns (e.g. /heading, /list)", true],
          ["embeds", "Enable media embeds (e.g. YouTube, Vimeo, etc.)", true],
          ["markdown", "Enable Markdown shortcuts", true],
          ["suggest", "Suggest categories and tags while writing", false],
          ["focus", "Enable distraction-free writing mode", false],
        ],
        fields: [],
      },
    ],
  ] as const;
  const categories = field([{ label: "Uncategorized", value: "" }]);
  mount(async () => {
    try {
      const result = await listTerms("category", { per_page: 100, sort: "name" });
      categories.value.push(...result.items.map((t) => ({ label: t.name, value: t.id })));
    } catch {
      toast.info("Could not load categories.");
    }
  });
  function defaults() {
    const data: Record<string, string | boolean | number> = { title: "", content: "", length: 55 };
    for (const column of columns)
      for (const card of column) {
        for (const [key, , v] of card.switches) data[key] = v;
        for (const [key, , opts] of card.fields) data[key] = key === "category" ? "" : opts[0];
      }
    return { ...data, title: "", content: "", length: 55 } as typeof data & {
      title: string;
      content: string;
      length: number;
    };
  }
  const { form, loading, saving, disabled, save, discard, reset, error, load, ready } = usePreferences(
    "writing",
    defaults(),
  );
  const bindings = {
    columns,
    categories,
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
  };
  return ($slots) => {
    const { columns, categories, form, loading, saving, disabled, save, discard, reset, error, load, ready } =
      viewValues(bindings);
    return (
      <>
        <Head title={"Writing & Publishing"} />
        <AppLayout>
          <form
            data-s7dfbae866=""
            onSubmit={($event: any) => {
              $event.preventDefault();
              (save as Function)($event);
            }}
            className="settings-editor text-[#171626]"
          >
            {error ? (
              <div data-s7dfbae866="" role="alert" className="p-3 text-red-700">
                {error}{" "}
                {!ready ? (
                  <button data-s7dfbae866="" type="button" onClick={load}>
                    Retry
                  </button>
                ) : null}
              </div>
            ) : null}
            {saving ? (
              <div data-s7dfbae866="" role="status">
                Saving…
              </div>
            ) : null}
            <main data-s7dfbae866="" scroll-region="" className="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
              <SettingsHeading
                title={"Writing & Publishing"}
                description="Configure the writing experience, content creation defaults, and publishing options."
              />
              <div data-s7dfbae866="" className="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)_minmax(0,1.11fr)]">
                <SettingsNav
                  loading={loading}
                  className="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3"
                  active={"Writing & Publishing"}
                />
                <fieldset data-s7dfbae866="" style={cssStyle("display: contents")} disabled={disabled}>
                  {each(columns, (column, index) => (
                    <section data-s7dfbae866="" key={index} className="flex min-w-0 flex-col gap-3.5">
                      {each<(typeof columns)[number][number]>(column, (card, __index) => (
                        <article
                          data-s7dfbae866=""
                          key={card.title}
                          className={cx("flex flex-col", cx({ grow: !card.switches.length }))}
                        >
                          <header data-s7dfbae866="">
                            <span
                              data-s7dfbae866=""
                              className="grid size-[46px] shrink-0 place-items-center rounded-xl bg-[#f0e8ff] text-violet-700"
                            >
                              <Dynamic as={card.icon} className="size-6" />
                            </span>
                            <div data-s7dfbae866="">
                              <h2 data-s7dfbae866="">{card.title}</h2>
                              <p data-s7dfbae866="">{card.description}</p>
                            </div>
                          </header>
                          {card.fields.length ? (
                            <div
                              data-s7dfbae866=""
                              className={cx("grid gap-2", cx(index ? "order-last mt-2" : "mb-3"))}
                            >
                              {each<(typeof card.fields)[number]>(card.fields, ([key, label, options]) => (
                                <label
                                  data-s7dfbae866=""
                                  key={label}
                                  className={cx("row", cx({ publishing: index }))}
                                >
                                  {label}{" "}
                                  <SettingsSelect
                                    modelValue={String(form[key])}
                                    onUpdateModelValue={($event: any) => {
                                      form[key] = $event ?? false;
                                    }}
                                    label={label}
                                    options={key === "category" ? categories : options}
                                  />
                                </label>
                              ))}
                            </div>
                          ) : null}
                          {card.switches.length ? (
                            <div
                              data-s7dfbae866=""
                              className={cx("grid", cx(card.fields.length ? "gap-2.5" : "gap-1.5"))}
                            >
                              {each<(typeof card.switches)[number]>(card.switches, ([key, label]) => (
                                <label
                                  data-s7dfbae866=""
                                  key={label}
                                  className="flex cursor-pointer items-center gap-4"
                                >
                                  <SettingsSwitch
                                    modelValue={Boolean(form[key])}
                                    onUpdateModelValue={($event: any) => {
                                      form[key] = $event ?? false;
                                    }}
                                  />
                                  {label}
                                </label>
                              ))}
                            </div>
                          ) : (
                            <div data-s7dfbae866="" className="defaults grid gap-2 pb-3">
                              <label data-s7dfbae866="" className="row">
                                Default post title
                                <Input
                                  modelValue={form.title}
                                  onUpdateModelValue={($value: any) => {
                                    form.title = $value;
                                  }}
                                  placeholder="Enter default post title (optional)"
                                />
                              </label>
                              <label data-s7dfbae866="" className="row">
                                <span data-s7dfbae866="" className="self-start pt-1">
                                  Default post content
                                </span>
                                <Textarea
                                  modelValue={form.content}
                                  onUpdateModelValue={($value: any) => {
                                    form.content = $value;
                                  }}
                                  placeholder="Enter default content (optional)"
                                />
                              </label>
                              <label data-s7dfbae866="" className="mt-2 flex flex-wrap items-center gap-3">
                                Default excerpt length
                                <Input
                                  modelValue={form.length}
                                  onUpdateModelValue={($value: any) => {
                                    form.length = $value;
                                  }}
                                  type="number"
                                  min="0"
                                />
                                <span data-s7dfbae866="" className="font-normal">
                                  words
                                </span>
                              </label>
                            </div>
                          )}
                        </article>
                      ))}
                      {index ? (
                        <aside data-s7dfbae866="">
                          <div data-s7dfbae866="" className="rounded-xl bg-[#f0e9ff] px-4 py-2">
                            <h2 data-s7dfbae866="" className="mb-1.5 flex items-center gap-4">
                              <Info className="size-6 text-violet-700" />
                              {"Writing & Publishing Tip "}
                            </h2>
                            <p data-s7dfbae866="">
                              {
                                " Use these settings to customize the writing experience, set defaults for new content, and control how and when content is published. "
                              }
                            </p>
                          </div>
                        </aside>
                      ) : null}
                    </section>
                  ))}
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
export default Writing;
