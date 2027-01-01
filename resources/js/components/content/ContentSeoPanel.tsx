import { screen, viewValues, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import InputError from "@/components/InputError";
import MediaPicker from "@/components/media/MediaPicker";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Textarea } from "@/components/controls";
import { mediaFileUrl } from "@/lib/media-api";
import type { ContentMediaAssociation } from "@/types/media";
import type { SeoMetadata } from "@/types/seo";
import { Check, Eye, FolderOpen, ImageIcon, Info, Lightbulb, Link2, Search, Share2, Tag } from "lucide-react";
import { derived, field } from "@/model";

const ContentSeoPanel = screen(function ContentSeoPanelController(ctx) {
  const props = ctx.inputs<{
    modelValue: SeoMetadata;
    contentTitle: string;
    contentExcerpt: string;
    siteName?: string;
    siteHost?: string;
    permalinkPath?: string;
    disabled?: boolean;
    errors?: Record<string, string>;
    /** Render without the outer card/title (the parent supplies its own section chrome). */
    bare?: boolean;
  }>();
  const emit = ctx.emit;
  const pickerOpen = field(false);
  function patch(partial: Partial<SeoMetadata>) {
    emit("update:modelValue", { ...props.modelValue, ...partial });
  }
  const previewTitle = derived(() => {
    const override = props.modelValue.title?.trim();
    if (override) return override;
    return props.contentTitle.trim() || "Untitled";
  });
  const previewDescription = derived(() => {
    const override = props.modelValue.description?.trim();
    if (override) return override;
    return (
      props.contentExcerpt.trim() || "A short description of your content will appear here in search results..."
    );
  });
  const socialTitle = derived(() => props.modelValue.og_title?.trim() || previewTitle.value);
  const socialDescription = derived(() => {
    const override = props.modelValue.og_description?.trim();
    if (override) return override;
    return (
      props.modelValue.description?.trim() ||
      props.contentExcerpt.trim() ||
      "A short description of your content will appear here..."
    );
  });
  const indexable = derived(() => props.modelValue.robots_index !== false);
  const followable = derived(() => props.modelValue.robots_follow !== false);
  const titleLength = derived(() => (props.modelValue.title ?? "").length);
  const descriptionLength = derived(() => (props.modelValue.description ?? "").length);
  const siteHostLabel = derived(() => {
    if (props.siteHost?.trim()) return props.siteHost.trim();
    return "yourwebsite.com";
  });
  const slugLabel = derived(() => {
    const path = props.permalinkPath?.replace(/^\//, "") || "";
    const segment = path.split("/").filter(Boolean).pop();
    return (
      segment ||
      (props.contentTitle.trim() ? props.contentTitle.trim().toLowerCase().replace(/\s+/g, "-") : "untitled")
    );
  });
  const searchPath = derived(() => `${siteHostLabel.value} › ${slugLabel.value}`);
  const socialImageUrl = derived(() =>
    props.modelValue.og_image_media_id ? mediaFileUrl(props.modelValue.og_image_media_id) : null,
  );
  const selectedMedia = derived<ContentMediaAssociation[]>(() =>
    props.modelValue.og_image_media_id
      ? [
          {
            id: props.modelValue.og_image_media_id,
            role: "attachment",
            sort_order: 0,
          },
        ]
      : [],
  );
  type Suggestion = { id: string; label: string; done: boolean };
  const suggestions = derived<Suggestion[]>(() => {
    const title = props.modelValue.title?.trim() || "";
    const description = props.modelValue.description?.trim() || "";
    const keyword = props.modelValue.focus_keyword?.trim() || "";
    return [
      {
        id: "title",
        label: "Add an SEO title (50 – 60 characters).",
        done: title.length >= 50 && title.length <= 60,
      },
      {
        id: "description",
        label: "Write a meta description (120 – 160 characters).",
        done: description.length >= 120 && description.length <= 160,
      },
      {
        id: "keyword",
        label: "Set a focus keyword for better relevance.",
        done: keyword.length > 0,
      },
      {
        id: "image",
        label: "Add a social sharing image (1200 x 630 px) for richer previews.",
        done: !!props.modelValue.og_image_media_id,
      },
    ];
  });
  function onMediaConfirm(items: ContentMediaAssociation[]) {
    const item = items[0];
    patch({ og_image_media_id: item?.id ?? null });
    pickerOpen.value = false;
  }
  function clearSocialImage() {
    patch({ og_image_media_id: null });
  }
  const bindings = {
    props,
    emit,
    pickerOpen,
    previewTitle,
    previewDescription,
    socialTitle,
    socialDescription,
    indexable,
    followable,
    titleLength,
    descriptionLength,
    siteHostLabel,
    slugLabel,
    searchPath,
    socialImageUrl,
    selectedMedia,
    suggestions,
  };
  return ($slots) => {
    const {
      props,
      emit,
      pickerOpen,
      previewTitle,
      previewDescription,
      socialTitle,
      socialDescription,
      indexable,
      followable,
      titleLength,
      descriptionLength,
      siteHostLabel,
      slugLabel,
      searchPath,
      socialImageUrl,
      selectedMedia,
      suggestions,
    } = viewValues(bindings);
    const { modelValue, contentTitle, contentExcerpt, siteName, siteHost, permalinkPath, disabled, errors, bare } =
      props;
    return (
      <>
        <section
          className={cx(
            bare
              ? "space-y-5"
              : "space-y-5 rounded-[13px] bg-white p-5 shadow-[0_1px_3px_rgba(42,33,72,0.05)] ring-1 ring-[#ebe7f2]/80",
          )}
        >
          {!bare ? (
            <div>
              <h2 className="text-[15px] font-bold tracking-[-0.01em] text-[#1B1730]">{"SEO & Sharing"}</h2>
              <p className="mt-1 text-[13px] text-[#6F6A80]">
                {" Control how this content appears in search results and when shared on social networks. "}
              </p>
            </div>
          ) : null}
          <div className="grid items-start gap-5 xl:grid-cols-2">
            <div className="space-y-5">
              <div className="overflow-hidden rounded-[14px] bg-[#faf9fd]">
                <header className="flex items-center gap-2.5 px-5 pb-1 pt-5">
                  <span className="flex size-8 items-center justify-center rounded-[10px] bg-[#f3ecff] text-[#7C3AED]">
                    <Search className="size-4" />
                  </span>
                  <h3 className="text-[15px] font-bold tracking-[-0.01em] text-[#1B1730]">Search Engine (SEO)</h3>
                </header>
                <div className="space-y-4 px-5 py-5">
                  <div className="grid gap-2">
                    <div className="flex items-center justify-between gap-3">
                      <Label htmlFor="seo-title" className="text-[13px] font-semibold text-[#3A3550]">
                        SEO Title
                      </Label>
                      <span
                        className={cx(
                          "text-[12px] font-medium tabular-nums",
                          cx(titleLength > 60 ? "text-amber-600" : "text-[#655F76]"),
                        )}
                      >
                        {titleLength}
                        {"/60 "}
                      </span>
                    </div>
                    <Input
                      id="seo-title"
                      modelValue={modelValue.title ?? ""}
                      className="h-11 rounded-[10px] border-[#ebe7f2] bg-white"
                      disabled={disabled}
                      placeholder="Default to content title"
                      onUpdateModelValue={($event: any) => {
                        patch({ title: String($event || "") || null });
                      }}
                    />
                    <p className="text-[12px] text-[#655F76]">Recommended: 50 – 60 characters</p>
                    <InputError message={errors?.["seo.title"]} />
                  </div>
                  <div className="grid gap-2">
                    <div className="flex items-center justify-between gap-3">
                      <Label htmlFor="seo-description" className="text-[13px] font-semibold text-[#3A3550]">
                        Meta Description
                      </Label>
                      <span
                        className={cx(
                          "text-[12px] font-medium tabular-nums",
                          cx(descriptionLength > 160 ? "text-amber-600" : "text-[#655F76]"),
                        )}
                      >
                        {descriptionLength}
                        {"/160 "}
                      </span>
                    </div>
                    <Textarea
                      id="seo-description"
                      modelValue={modelValue.description ?? ""}
                      className="min-h-[96px] rounded-[10px] border-[#ebe7f2] bg-white"
                      disabled={disabled}
                      rows={3}
                      placeholder="Enter a short description for search results..."
                      onUpdateModelValue={($event: any) => {
                        patch({ description: String($event || "") || null });
                      }}
                    />
                    <p className="text-[12px] text-[#655F76]">Recommended: 120 – 160 characters</p>
                    <InputError message={errors?.["seo.description"]} />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="seo-canonical" className="text-[13px] font-semibold text-[#3A3550]">
                      Canonical URL
                    </Label>
                    <div className="relative">
                      <Link2 className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#655F76]" />
                      <Input
                        id="seo-canonical"
                        modelValue={modelValue.canonical_url ?? ""}
                        className="h-11 rounded-[10px] border-[#ebe7f2] bg-white pl-10"
                        disabled={disabled}
                        placeholder="https://example.com/original-url"
                        onUpdateModelValue={($event: any) => {
                          patch({ canonical_url: String($event || "") || null });
                        }}
                      />
                    </div>
                    <InputError message={errors?.["seo.canonical_url"]} />
                  </div>
                  <div className="flex flex-wrap gap-x-6 gap-y-3 rounded-[10px] bg-white/70 px-3.5 py-3">
                    <label className="flex items-center gap-2.5 text-[13px] font-medium text-[#3A3550]">
                      <Checkbox
                        checked={indexable}
                        disabled={disabled}
                        onUpdateChecked={($event: any) => {
                          patch({ robots_index: $event === true ? null : false });
                        }}
                      />
                      {" Allow indexing (search engines can find this page) "}
                    </label>
                    <label className="flex items-center gap-2.5 text-[13px] font-medium text-[#3A3550]">
                      <Checkbox
                        checked={followable}
                        disabled={disabled}
                        onUpdateChecked={($event: any) => {
                          patch({ robots_follow: $event === true ? null : false });
                        }}
                      />
                      {" Follow links on this page "}
                    </label>
                  </div>
                  <div className="grid gap-2">
                    <div className="flex items-center gap-1.5">
                      <Label htmlFor="seo-focus-keyword" className="text-[13px] font-semibold text-[#3A3550]">
                        Focus Keyword
                      </Label>
                      <span
                        className="inline-flex text-[#655F76]"
                        title="The primary keyword you want this page to rank for in search results."
                      >
                        <Info className="size-3.5" />
                      </span>
                    </div>
                    <div className="relative">
                      <Tag className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#655F76]" />
                      <Input
                        id="seo-focus-keyword"
                        modelValue={modelValue.focus_keyword ?? ""}
                        className="h-11 rounded-[10px] border-[#ebe7f2] bg-white pl-10"
                        disabled={disabled}
                        placeholder="Enter your target keyword..."
                        onUpdateModelValue={($event: any) => {
                          patch({ focus_keyword: String($event || "") || null });
                        }}
                      />
                    </div>
                    <InputError message={errors?.["seo.focus_keyword"]} />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="seo-additional-meta" className="text-[13px] font-semibold text-[#3A3550]">
                      Additional Meta Tags
                    </Label>
                    <Input
                      id="seo-additional-meta"
                      modelValue={modelValue.additional_meta_tags ?? ""}
                      className="h-11 rounded-[10px] border-[#ebe7f2] bg-white"
                      disabled={disabled}
                      placeholder="Optional custom tags"
                      onUpdateModelValue={($event: any) => {
                        patch({ additional_meta_tags: String($event || "") || null });
                      }}
                    />
                    <InputError message={errors?.["seo.additional_meta_tags"]} />
                  </div>
                </div>
              </div>
              <div className="overflow-hidden rounded-[14px] bg-[#faf9fd]">
                <header className="flex items-center gap-2.5 px-5 pb-1 pt-5">
                  <span className="flex size-8 items-center justify-center rounded-[10px] bg-[#f3ecff] text-[#7C3AED]">
                    <Share2 className="size-4" />
                  </span>
                  <h3 className="text-[15px] font-bold tracking-[-0.01em] text-[#1B1730]">Social Sharing</h3>
                </header>
                <div className="space-y-3 px-5 py-5">
                  <Label className="text-[13px] font-semibold text-[#3A3550]">Social Sharing Image</Label>
                  <div className="flex items-center gap-4 rounded-[12px] bg-white p-3.5">
                    <div className="flex size-[72px] shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-[#f0e7ff] text-[#7C3AED]">
                      {socialImageUrl ? (
                        <img src={socialImageUrl} alt="Social sharing" className="size-full object-cover" />
                      ) : (
                        <ImageIcon className="size-7" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="h-9 rounded-[10px] border-[#e8e4f0] bg-[#faf9fd] px-3.5 text-[13px]"
                          disabled={disabled}
                          onClick={($event: any) => {
                            bindings.pickerOpen.value = true;
                          }}
                        >
                          <FolderOpen className="size-4" />
                          {" Select Media "}
                        </Button>
                        {modelValue.og_image_media_id ? (
                          <Button
                            type="button"
                            variant="ghost"
                            className="h-9 rounded-[10px] px-3 text-[13px]"
                            disabled={disabled}
                            onClick={clearSocialImage}
                          >
                            {" Remove "}
                          </Button>
                        ) : null}
                      </div>
                      <p className="text-[12px] leading-5 text-[#655F76]">
                        {" The image shown when this content is shared on social media. "}
                      </p>
                    </div>
                  </div>
                  <InputError message={errors?.["seo.og_image_media_id"]} />
                </div>
              </div>
            </div>
            <div className="space-y-5">
              <div className="overflow-hidden rounded-[14px] bg-[#faf9fd]">
                <header className="flex items-center gap-2.5 px-5 pb-1 pt-5">
                  <span className="flex size-8 items-center justify-center rounded-[10px] bg-[#f3ecff] text-[#7C3AED]">
                    <Eye className="size-4" />
                  </span>
                  <h3 className="text-[15px] font-bold tracking-[-0.01em] text-[#1B1730]">Preview</h3>
                </header>
                <div className="space-y-5 px-5 py-5">
                  <div className="space-y-1.5">
                    <p className="truncate text-[12px] text-[#5f6368]">{searchPath}</p>
                    <p className="truncate text-[18px] font-medium leading-snug text-[#1a0dab]">{previewTitle}</p>
                    <p className="line-clamp-2 text-[13px] leading-5 text-[#4d5156]">{previewDescription}</p>
                  </div>
                  <div className="overflow-hidden rounded-[12px] bg-white shadow-[0_2px_10px_rgba(42,33,72,0.06)]">
                    <div className="relative h-[140px] overflow-hidden bg-gradient-to-br from-[#c4b5fd] via-[#a78bfa] to-[#7c3aed]">
                      {socialImageUrl ? (
                        <img src={socialImageUrl} alt="" className="absolute inset-0 size-full object-cover" />
                      ) : (
                        <svg
                          className="absolute inset-0 size-full opacity-40"
                          viewBox="0 0 400 200"
                          preserveAspectRatio="xMidYMid slice"
                          aria-hidden="true"
                        >
                          <defs>
                            <linearGradient id="seo-social-sky" x1="0" y1="0" x2="1" y2="1">
                              <stop offset="0%" stopColor="#ddd6fe" />
                              <stop offset="100%" stopColor="#8b5cf6" />
                            </linearGradient>
                          </defs>
                          <rect width="400" height="200" fill="url(#seo-social-sky)" />
                          <path
                            d="M0 140 L80 90 L140 120 L220 70 L300 110 L400 60 L400 200 L0 200 Z"
                            fill="#6d28d9"
                            opacity="0.55"
                          />
                          <path
                            d="M0 160 L100 120 L180 145 L280 95 L400 130 L400 200 L0 200 Z"
                            fill="#4c1d95"
                            opacity="0.45"
                          />
                        </svg>
                      )}
                    </div>
                    <div className="space-y-1 px-4 py-3.5">
                      <p className="truncate text-[14px] font-bold text-[#1B1730]">{socialTitle}</p>
                      <p className="line-clamp-2 text-[12px] leading-5 text-[#6F6A80]">{socialDescription}</p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="overflow-hidden rounded-[14px] bg-[#faf9fd]">
                <header className="flex items-center gap-2.5 px-5 pb-1 pt-5">
                  <span className="flex size-8 items-center justify-center rounded-[10px] bg-[#f3ecff] text-[#7C3AED]">
                    <Lightbulb className="size-4" />
                  </span>
                  <h3 className="text-[15px] font-bold tracking-[-0.01em] text-[#1B1730]">SEO Suggestions</h3>
                </header>
                <ul className="space-y-3 px-5 py-5">
                  {each(suggestions, (item, __index) => (
                    <li key={item.id} className="flex items-start gap-3">
                      <span
                        className={cx(
                          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full",
                          cx(item.done ? "bg-[#7C3AED] text-white" : "bg-[#ebe7f2] text-transparent"),
                        )}
                      >
                        <Check className="size-3" strokeWidth="3" />
                      </span>
                      <span
                        className={cx(
                          "text-[13px] leading-5",
                          cx(item.done ? "text-[#3A3550]" : "text-[#6F6A80]"),
                        )}
                      >
                        {item.label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
          <MediaPicker
            open={pickerOpen}
            multiple={false}
            selected={selectedMedia}
            onUpdateOpen={($event: any) => {
              bindings.pickerOpen.value = $event;
            }}
            onConfirm={onMediaConfirm}
          />
        </section>
      </>
    );
  };
});
export default ContentSeoPanel;
