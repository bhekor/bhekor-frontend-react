import { screen, viewValues, each } from "@/model";
import MediaPicker from "@/components/media/MediaPicker";
import { Input } from "@/components/controls";
import { Textarea } from "@/components/controls";
import SettingsActions from "@/components/website-settings/SettingsActions";
import SettingsSelect from "@/components/website-settings/SettingsSelect";
import SettingsSwitch from "@/components/website-settings/SettingsSwitch";
import { usePreferences } from "./usePreferences";
import AppLayout from "@/layouts/Administration";
import { mediaFileUrl } from "@/lib/media-api";
import type { ContentMediaAssociation } from "@/types/media";
import { Head } from "@inertiajs/react";

import { House, Layers, SearchX, Share2, ShieldCheck, SlidersHorizontal, Upload, X } from "lucide-react";
import { field } from "@/model";
import SettingsHeading from "./SettingsHeading";
import SettingsNav from "./SettingsNav";
import "./Seo.css";

const Seo = screen(function SeoController(ctx) {
  const services = [
    ["google", "Google Search Console", "Google"],
    ["bing", "Bing Webmaster Tools", "Bing"],
    ["yandex", "Yandex Webmaster", "Yandex"],
  ] as const;
  const sample = "A powerful, flexible CMS and visual website builder for modern websites.";
  function defaults() {
    return {
      title: "",
      description: "",
      indexable: true,
      image: null as string | null,
      keywords: "",
      home: "",
      intro: "",
      google: "",
      bing: "",
      yandex: "",
      graph: true,
      cards: true,
      fallback: true,
      schema: true,
      type: "Organization",
      strip: false,
      canonical: true,
    };
  }
  const picker = field(false);
  const keys = {
    title: "seo.meta_title",
    description: "seo.meta_description",
    indexable: "seo.indexable",
    image: "seo.social_image_media_id",
  } as const;
  const { form, loading, saving, disabled, save, discard, reset, error, load, ready, writable } = usePreferences(
    "seo",
    defaults(),
    keys,
  );
  function chooseImage(items: ContentMediaAssociation[]) {
    form.value.image = items[0]?.id ?? null;
    picker.value = false;
  }
  const bindings = {
    services,
    sample,
    picker,
    keys,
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
    writable,
  };
  return ($slots) => {
    const {
      services,
      sample,
      picker,
      keys,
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
      writable,
    } = viewValues(bindings);
    return (
      <>
        <Head title="SEO" />
        <AppLayout>
          <form
            data-s42d450449=""
            onSubmit={($event: any) => {
              $event.preventDefault();
              (save as Function)($event);
            }}
            className="settings-editor text-[#171626]"
          >
            {error ? (
              <div data-s42d450449="" role="alert" className="p-3 text-red-700">
                {error}{" "}
                {!ready ? (
                  <button data-s42d450449="" type="button" onClick={load}>
                    Retry
                  </button>
                ) : null}
              </div>
            ) : null}
            {saving ? (
              <div data-s42d450449="" role="status">
                Saving…
              </div>
            ) : null}
            <main data-s42d450449="" scroll-region="" className="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
              <SettingsHeading
                title="SEO"
                description="Optimize your site for search engines and improve your site’s visibility."
              />
              <div data-s42d450449="" className="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)]">
                <SettingsNav
                  loading={loading}
                  className="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3"
                  active="SEO"
                />
                <fieldset data-s42d450449="" disabled={disabled} className="panels">
                  <article data-s42d450449="">
                    <header data-s42d450449="">
                      <span data-s42d450449="">
                        <SearchX />
                      </span>
                      <div data-s42d450449="">
                        <h2 data-s42d450449="">General SEO</h2>
                        <p data-s42d450449="">Basic SEO settings for your entire site.</p>
                      </div>
                    </header>
                    <div data-s42d450449="" className="fields">
                      <label data-s42d450449="">
                        Site title
                        <Input
                          modelValue={form.title}
                          onUpdateModelValue={($value: any) => {
                            form.title = $value;
                          }}
                          placeholder="Branble CMS"
                          disabled={!writable.has(keys.title)}
                        />
                      </label>
                      <label data-s42d450449="">
                        <span data-s42d450449="" className="self-start pt-1">
                          Meta description
                        </span>
                        <span data-s42d450449="">
                          <Textarea
                            modelValue={form.description}
                            onUpdateModelValue={($value: any) => {
                              form.description = $value;
                            }}
                            placeholder={sample}
                            disabled={!writable.has(keys.description)}
                          />
                          <small data-s42d450449="">
                            {form.description.length}
                            {" / 160 characters"}
                          </small>
                        </span>
                      </label>
                      <label data-s42d450449="">
                        Meta keywords
                        <Input
                          modelValue={form.keywords}
                          onUpdateModelValue={($value: any) => {
                            form.keywords = $value;
                          }}
                        />
                      </label>
                      <label data-s42d450449="" className="switch">
                        <SettingsSwitch
                          modelValue={form.indexable}
                          onUpdateModelValue={($value: any) => {
                            form.indexable = $value;
                          }}
                          disabled={!writable.has(keys.indexable)}
                        />
                        Allow search engines to index this site
                      </label>
                    </div>
                  </article>
                  <article data-s42d450449="">
                    <header data-s42d450449="">
                      <span data-s42d450449="">
                        <House />
                      </span>
                      <div data-s42d450449="">
                        <h2 data-s42d450449="">Homepage SEO</h2>
                        <p data-s42d450449="">Customize the SEO for your homepage.</p>
                      </div>
                    </header>
                    <div data-s42d450449="" className="fields homepage">
                      <label data-s42d450449="">
                        Homepage title
                        <Input
                          modelValue={form.home}
                          onUpdateModelValue={($value: any) => {
                            form.home = $value;
                          }}
                        />
                      </label>
                      <label data-s42d450449="">
                        <span data-s42d450449="" className="self-start pt-4">
                          Homepage description
                        </span>
                        <span data-s42d450449="">
                          <Textarea
                            modelValue={form.intro}
                            onUpdateModelValue={($value: any) => {
                              form.intro = $value;
                            }}
                            className="!h-[92px]"
                          />
                          <small data-s42d450449="">
                            {form.intro.length}
                            {" / 160 characters"}
                          </small>
                        </span>
                      </label>
                    </div>
                  </article>
                  <article data-s42d450449="">
                    <header data-s42d450449="">
                      <span data-s42d450449="">
                        <ShieldCheck />
                      </span>
                      <div data-s42d450449="">
                        <h2 data-s42d450449="">Site Verification</h2>
                        <p data-s42d450449="">Verify your site with search engines and other services.</p>
                      </div>
                    </header>
                    <div data-s42d450449="" className="fields verification">
                      {each(services, ([key, label, brand]) => (
                        <label data-s42d450449="" key={key}>
                          <span data-s42d450449="" className="flex items-center gap-4">
                            {key === "google" ? (
                              <svg
                                data-s42d450449=""
                                viewBox="0 0 20 20"
                                className="size-5 shrink-0"
                                aria-hidden="true"
                              >
                                <path data-s42d450449="" d="M16 5A8 8 0 0 0 3 6" stroke="#ea4335" />
                                <path data-s42d450449="" d="M3 6Q1 10 3 14" stroke="#fbbc05" />
                                <path data-s42d450449="" d="M3 14A8 8 0 0 0 16 15" stroke="#34a853" />
                                <path data-s42d450449="" d="M16 15Q18 13 18 10H10" stroke="#4285f4" />
                              </svg>
                            ) : key === "bing" ? (
                              <svg
                                data-s42d450449=""
                                viewBox="0 0 20 20"
                                className="size-5 shrink-0"
                                aria-hidden="true"
                              >
                                <path
                                  data-s42d450449=""
                                  fill="#008093"
                                  d="M3 0L7 2V15L13 12L10 11L8 6L17 10V14L7 20L3 18Z"
                                />
                              </svg>
                            ) : (
                              <span
                                data-s42d450449=""
                                className="grid size-5 shrink-0 place-items-center rounded-full bg-red-600 text-white"
                              >
                                Y
                              </span>
                            )}
                            {label}
                          </span>
                          <Input
                            modelValue={form[key]}
                            onUpdateModelValue={($value: any) => {
                              form[key] = $value;
                            }}
                            placeholder={"Enter " + brand + " verification code"}
                          />
                        </label>
                      ))}
                    </div>
                  </article>
                  <article data-s42d450449="">
                    <header data-s42d450449="">
                      <span data-s42d450449="">
                        <Share2 />
                      </span>
                      <div data-s42d450449="">
                        <h2 data-s42d450449="">Social Sharing (Open Graph)</h2>
                        <p data-s42d450449="">Control how your site looks when shared on social media.</p>
                      </div>
                    </header>
                    <div data-s42d450449="" className="social">
                      <div data-s42d450449="" className="grid content-start gap-3">
                        <label data-s42d450449="" className="switch">
                          <SettingsSwitch
                            modelValue={form.graph}
                            onUpdateModelValue={($value: any) => {
                              form.graph = $value;
                            }}
                          />
                          Enable Open Graph (Facebook, LinkedIn, etc.)
                        </label>
                        <label data-s42d450449="" className="switch">
                          <SettingsSwitch
                            modelValue={form.cards}
                            onUpdateModelValue={($value: any) => {
                              form.cards = $value;
                            }}
                          />
                          Enable X (Twitter) cards
                        </label>
                        <label data-s42d450449="" className="switch">
                          <SettingsSwitch
                            modelValue={form.fallback}
                            onUpdateModelValue={($value: any) => {
                              form.fallback = $value;
                            }}
                          />
                          Use site title and description as default
                        </label>
                      </div>
                      <div data-s42d450449="" className="relative text-[13px]">
                        <button
                          data-s42d450449=""
                          type="button"
                          className="relative mb-1 block h-[82px] w-full overflow-hidden rounded-lg bg-violet-200"
                          aria-label="Choose default social share image"
                          disabled={!writable.has(keys.image)}
                          onClick={($event: any) => {
                            bindings.picker.value = true;
                          }}
                        >
                          {form.image ? (
                            <img
                              data-s42d450449=""
                              src={mediaFileUrl(form.image)}
                              className="size-full object-cover"
                              alt=""
                            />
                          ) : (
                            <svg
                              data-s42d450449=""
                              viewBox="0 0 170 82"
                              preserveAspectRatio="none"
                              className="size-full"
                              aria-hidden="true"
                            >
                              <defs data-s42d450449="">
                                <linearGradient data-s42d450449="" id="seo-sky" x2="1" y2="1">
                                  <stop data-s42d450449="" stopColor="#e5cfff" />
                                  <stop data-s42d450449="" offset="1" stopColor="#b78fff" />
                                </linearGradient>
                              </defs>
                              <path data-s42d450449="" fill="url(#seo-sky)" d="M0 0H170V66H0Z" />
                              <circle data-s42d450449="" cx="113" cy="21" r="9" fill="#faf5ff" />
                              <path
                                data-s42d450449=""
                                fill="#9251ff"
                                d="M0 66L29 39Q35 33 42 39L72 66ZM70 66L116 21Q121 15 127 21L170 64V66Z"
                              />
                              <path data-s42d450449="" fill="#7937f6" d="M30 66L73 23Q80 16 87 23L130 66Z" />
                            </svg>
                          )}
                          <span
                            data-s42d450449=""
                            className="absolute bottom-1.5 right-2 rounded-md bg-white p-2 shadow"
                          >
                            <Upload className="size-4" />
                          </span>
                        </button>
                        {form.image && writable.has(keys.image) ? (
                          <button
                            data-s42d450449=""
                            type="button"
                            aria-label="Remove social image"
                            className="absolute right-2 top-1 rounded bg-white p-1"
                            onClick={($event: any) => {
                              form.image = null;
                            }}
                          >
                            <X className="size-4" />
                          </button>
                        ) : null}
                        {" Default social share image "}
                        <p data-s42d450449="">Recommended: 1200 × 630 px</p>
                      </div>
                    </div>
                  </article>
                  <article data-s42d450449="">
                    <header data-s42d450449="">
                      <span data-s42d450449="">
                        <Layers />
                      </span>
                      <div data-s42d450449="">
                        <h2 data-s42d450449="">Structured Data</h2>
                        <p data-s42d450449="">
                          Add structured data to help search engines understand your content.
                        </p>
                      </div>
                    </header>
                    <div data-s42d450449="" className="fields schema">
                      <label data-s42d450449="" className="switch">
                        <SettingsSwitch
                          modelValue={form.schema}
                          onUpdateModelValue={($value: any) => {
                            form.schema = $value;
                          }}
                        />
                        Enable structured data (Schema.org)
                      </label>
                      <label data-s42d450449="">
                        Default schema type
                        <SettingsSelect
                          modelValue={form.type}
                          onUpdateModelValue={($value: any) => {
                            form.type = $value;
                          }}
                          label="Default schema type"
                          options={["Organization", "Person", "WebSite"]}
                          disabled={disabled}
                        />
                      </label>
                    </div>
                  </article>
                  <article data-s42d450449="">
                    <header data-s42d450449="">
                      <span data-s42d450449="">
                        <SlidersHorizontal />
                      </span>
                      <div data-s42d450449="">
                        <h2 data-s42d450449="">Advanced SEO</h2>
                        <p data-s42d450449="">Additional SEO and indexing options.</p>
                      </div>
                    </header>
                    <div data-s42d450449="" className="grid gap-3">
                      <label data-s42d450449="" className="switch">
                        <SettingsSwitch
                          modelValue={form.strip}
                          onUpdateModelValue={($value: any) => {
                            form.strip = $value;
                          }}
                        />
                        <span data-s42d450449="" className="self-start">
                          Remove category and tag base from URLs
                          <span data-s42d450449="" className="block font-normal text-[#292953]">
                            (e.g. /category/news → /news)
                          </span>
                        </span>
                      </label>
                      <label data-s42d450449="" className="switch">
                        <SettingsSwitch
                          modelValue={form.canonical}
                          onUpdateModelValue={($value: any) => {
                            form.canonical = $value;
                          }}
                        />
                        Add canonical URL to all pages
                      </label>
                    </div>
                  </article>
                </fieldset>
              </div>
            </main>
            <SettingsActions disabled={disabled} onReset={reset} onDiscard={discard} />
          </form>
          <MediaPicker
            open={picker}
            onUpdateOpen={($value: any) => {
              bindings.picker.value = $value;
            }}
            multiple={false}
            initialCategory="image"
            selected={form.image ? [{ id: form.image, role: "attachment", sort_order: 0 }] : []}
            onConfirm={chooseImage}
          />
        </AppLayout>
      </>
    );
  };
});
export default Seo;
