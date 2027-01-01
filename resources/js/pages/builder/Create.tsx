import { screen, viewValues } from "@/model";
import { cn as cx } from "@/lib/utils";
import InputError from "@/components/InputError";
import { Button } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Select, type SelectOption } from "@/components/controls";
import { Textarea } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import { createBuilderDocument } from "@/lib/builder-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BuilderDocumentType } from "@/types/builder";
import { Head, Link, router } from "@inertiajs/react";

import {
  Boxes,
  ChevronDown,
  ChevronLeft,
  FileText,
  LayoutGrid,
  LayoutTemplate,
  Plus,
  Sparkles,
} from "lucide-react";
import { derived, field } from "@/model";
import "./Create.css";

const Create = screen(function CreateController(ctx) {
  const { canCreateBuilder, canCreateContent, canUpdateBuilder } = useCmsPermissions();
  const DEFAULT_DOCUMENT = {
    format_version: "1.0.0",
    styles: {},
    root: {
      id: "root",
      type: "core.container",
      settings: { tag: "div" },
      children: [],
    },
  };
  const type = field<BuilderDocumentType>("page");
  const title = field("");
  const description = field("");
  const templateKind = field("");
  const documentJson = field(JSON.stringify(DEFAULT_DOCUMENT, null, 2));
  const showAdvanced = field(false);
  const saving = field(false);
  const error = field<string | null>(null);
  const fieldErrors = field<Record<string, string>>({});
  const showTemplateKind = derived(() => type.value === "template");
  const typeOptions: SelectOption[] = [
    { value: "page", label: "Page" },
    { value: "template", label: "Template" },
    { value: "reusable_component", label: "Reusable component" },
  ];
  const templateKindOptions: SelectOption[] = [
    { value: "", label: "None" },
    { value: "header", label: "Header" },
    { value: "footer", label: "Footer" },
    { value: "homepage", label: "Homepage" },
    { value: "single", label: "Single" },
    { value: "archive", label: "Archive" },
    { value: "category", label: "Category" },
    { value: "author", label: "Author" },
    { value: "search", label: "Search" },
    { value: "404", label: "404" },
  ];
  const typeHint = derived(() => {
    if (type.value === "template") {
      return "Theme templates power headers, footers, and layout slots across your site.";
    }
    if (type.value === "reusable_component") {
      return "Reusable components can be inserted into other builder documents.";
    }
    return "Page documents are full visual layouts you design in the Page Builder.";
  });
  const fieldClass =
    "h-10 w-full rounded-[10px] border-[#e0dce9] bg-[#f8f7fb] shadow-none focus-visible:ring-violet-200 focus-visible:ring-offset-0";
  const textareaClass =
    "rounded-[10px] border-[#e0dce9] bg-[#f8f7fb] shadow-none focus-visible:ring-violet-200 focus-visible:ring-offset-0";
  async function submit() {
    if (!canCreateBuilder.value) {
      return;
    }

    saving.value = true;
    error.value = null;
    fieldErrors.value = {};

    let document: Record<string, unknown>;
    try {
      document = JSON.parse(documentJson.value) as Record<string, unknown>;
    } catch {
      fieldErrors.value = { document: "Document JSON is invalid." };
      showAdvanced.value = true;
      saving.value = false;
      return;
    }

    const meta: Record<string, unknown> = {};
    if (type.value === "template" && templateKind.value) {
      meta.template_kind = templateKind.value;
    }

    try {
      const created = await createBuilderDocument({
        create_page: type.value === "page" && canCreateContent.value && canUpdateBuilder.value,
        type: type.value,
        title: title.value,
        description: description.value || null,
        meta,
        document,
      });
      toast.success("Document created.");
      router.visit(adminUrl(`/builder/${created.id}/edit`));
    } catch (err) {
      if (err instanceof ApiClientError) {
        fieldErrors.value = apiFieldErrorsToMap(err);
        error.value = err.message;
      } else {
        error.value = "Unable to create document.";
      }
      notifyApiError(err, { fallback: "Unable to create document.", dedupeKey: "builder-create" });
    } finally {
      saving.value = false;
    }
  }
  function resetDocumentJson() {
    documentJson.value = JSON.stringify(DEFAULT_DOCUMENT, null, 2);
  }
  const bindings = {
    canCreateBuilder,
    canCreateContent,
    canUpdateBuilder,
    DEFAULT_DOCUMENT,
    type,
    title,
    description,
    templateKind,
    documentJson,
    showAdvanced,
    saving,
    error,
    fieldErrors,
    showTemplateKind,
    typeOptions,
    templateKindOptions,
    typeHint,
    fieldClass,
    textareaClass,
  };
  return ($slots) => {
    const {
      canCreateBuilder,
      canCreateContent,
      canUpdateBuilder,
      DEFAULT_DOCUMENT,
      type,
      title,
      description,
      templateKind,
      documentJson,
      showAdvanced,
      saving,
      error,
      fieldErrors,
      showTemplateKind,
      typeOptions,
      templateKindOptions,
      typeHint,
      fieldClass,
      textareaClass,
    } = viewValues(bindings);
    return (
      <>
        <Head title="New Document" />
        <AppLayout>
          <div data-s02fe56d33="" className="builder-create-page min-h-full text-[#171626]">
            <main data-s02fe56d33="" className="mx-auto max-w-[1700px] space-y-5 px-5 pb-10 pt-6 md:px-7">
              <section data-s02fe56d33="" className="flex flex-wrap items-center justify-between gap-4">
                <div data-s02fe56d33="" className="flex items-center gap-4">
                  <Link
                    href={adminUrl("/builder")}
                    className="flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-[#ded9ec] bg-white text-slate-700 hover:bg-violet-50 hover:text-violet-700"
                    aria-label="Back to Page Builder"
                  >
                    <ChevronLeft className="size-5" />
                  </Link>
                  <span
                    data-s02fe56d33=""
                    className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700"
                  >
                    <Plus className="size-[22px]" />
                  </span>
                  <div data-s02fe56d33="">
                    <h1 data-s02fe56d33="" className="text-[22px] font-bold leading-tight tracking-[-0.03em]">
                      New Document
                    </h1>
                    <p data-s02fe56d33="" className="mt-1 text-[15px] text-[#55536a]">
                      {" Create a page, template, or reusable component, then design it in the visual editor. "}
                    </p>
                  </div>
                </div>
              </section>
              {!canCreateBuilder ? (
                <div
                  data-s02fe56d33=""
                  className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900"
                >
                  {" You do not have permission to create Builder documents. "}
                </div>
              ) : (
                <div data-s02fe56d33="" className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
                  <form
                    data-s02fe56d33=""
                    className="space-y-5"
                    onSubmit={($event: any) => {
                      $event.preventDefault();
                      (submit as Function)($event);
                    }}
                  >
                    <section
                      data-s02fe56d33=""
                      className="rounded-[14px] border border-[#e2dfed]/75 bg-white p-5 shadow-[0_2px_8px_rgba(32,24,64,.025)] md:p-6"
                    >
                      <div data-s02fe56d33="" className="mb-5">
                        <h2
                          data-s02fe56d33=""
                          className="text-[17px] font-extrabold tracking-tight text-[#151527]"
                        >
                          Document details
                        </h2>
                        <p data-s02fe56d33="" className="mt-1 text-[13px] text-[#55536a]">
                          Choose a type and give this document a clear title.
                        </p>
                      </div>
                      <div data-s02fe56d33="" className="grid gap-4 md:grid-cols-2">
                        <div data-s02fe56d33="" className="grid gap-1.5">
                          <Label htmlFor="doc-type" className="text-xs font-semibold text-slate-700">
                            Document type
                          </Label>
                          <div
                            data-s02fe56d33=""
                            className={"w-full min-w-0 [&_.relative]:flex [&_.relative]:w-full"}
                          >
                            <Select
                              id="doc-type"
                              modelValue={type}
                              onUpdateModelValue={($value: any) => {
                                bindings.type.value = $value;
                              }}
                              options={typeOptions}
                              aria-label="Document type"
                              className="h-10 min-w-0 rounded-[10px] border-[#e0dce9] bg-[#f8f7fb]"
                            />
                          </div>
                          <p data-s02fe56d33="" className="text-[12px] text-slate-500">
                            {typeHint}
                          </p>
                          <InputError message={fieldErrors.type} />
                        </div>
                        {showTemplateKind ? (
                          <div data-s02fe56d33="" className="grid gap-1.5">
                            <Label htmlFor="template-kind" className="text-xs font-semibold text-slate-700">
                              Template kind
                            </Label>
                            <div
                              data-s02fe56d33=""
                              className={"w-full min-w-0 [&_.relative]:flex [&_.relative]:w-full"}
                            >
                              <Select
                                id="template-kind"
                                modelValue={templateKind}
                                onUpdateModelValue={($value: any) => {
                                  bindings.templateKind.value = $value;
                                }}
                                options={templateKindOptions}
                                aria-label="Template kind"
                                className="h-10 min-w-0 rounded-[10px] border-[#e0dce9] bg-[#f8f7fb]"
                              />
                            </div>
                            <InputError message={fieldErrors["meta.template_kind"]} />
                          </div>
                        ) : null}
                        <div data-s02fe56d33="" className="grid gap-1.5 md:col-span-2">
                          <Label htmlFor="doc-title" className="text-xs font-semibold text-slate-700">
                            Title
                          </Label>
                          <Input
                            id="doc-title"
                            modelValue={title}
                            onUpdateModelValue={($value: any) => {
                              bindings.title.value = $value;
                            }}
                            required
                            maxLength={255}
                            placeholder="e.g. Landing page"
                            className={cx(fieldClass)}
                          />
                          <InputError message={fieldErrors.title} />
                        </div>
                        <div data-s02fe56d33="" className="grid gap-1.5 md:col-span-2">
                          <Label htmlFor="doc-description" className="text-xs font-semibold text-slate-700">
                            Description
                          </Label>
                          <Textarea
                            id="doc-description"
                            modelValue={description}
                            onUpdateModelValue={($value: any) => {
                              bindings.description.value = $value;
                            }}
                            rows={3}
                            placeholder="Optional short summary for your team"
                            className={cx(textareaClass)}
                          />
                          <InputError message={fieldErrors.description} />
                        </div>
                      </div>
                    </section>
                    <section
                      data-s02fe56d33=""
                      className="rounded-[14px] border border-[#e2dfed]/75 bg-white p-5 shadow-[0_2px_8px_rgba(32,24,64,.025)] md:p-6"
                    >
                      <button
                        data-s02fe56d33=""
                        type="button"
                        className="flex w-full items-center justify-between gap-3 text-left"
                        onClick={($event: any) => {
                          bindings.showAdvanced.value = !showAdvanced;
                        }}
                      >
                        <div data-s02fe56d33="">
                          <h2
                            data-s02fe56d33=""
                            className="text-[17px] font-extrabold tracking-tight text-[#151527]"
                          >
                            Advanced
                          </h2>
                          <p data-s02fe56d33="" className="mt-1 text-[13px] text-[#55536a]">
                            {
                              " Optional starter JSON. Most users can leave the default and design visually after create. "
                            }
                          </p>
                        </div>
                        <ChevronDown
                          className={cx(
                            "size-5 shrink-0 text-slate-500 transition-transform",
                            cx(showAdvanced && "rotate-180"),
                          )}
                        />
                      </button>
                      {showAdvanced ? (
                        <div data-s02fe56d33="" className="mt-5 space-y-3 border-t border-[#eeeaf4] pt-5">
                          <div data-s02fe56d33="" className="flex flex-wrap items-center justify-between gap-2">
                            <Label htmlFor="doc-json" className="text-xs font-semibold text-slate-700">
                              Document JSON
                            </Label>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-8 rounded-lg border-[#d9d5e7]"
                              onClick={resetDocumentJson}
                            >
                              {" Reset starter "}
                            </Button>
                          </div>
                          <Textarea
                            id="doc-json"
                            modelValue={documentJson}
                            onUpdateModelValue={($value: any) => {
                              bindings.documentJson.value = $value;
                            }}
                            className={cx("font-mono text-xs", cx(textareaClass))}
                            rows={16}
                          />
                          <p data-s02fe56d33="" className="text-[12px] text-slate-500">
                            {
                              " Provide a valid Universal Builder document body. Format id and document UUID are assigned by the server. "
                            }
                          </p>
                          <InputError message={fieldErrors.document || fieldErrors["document.root"]} />
                        </div>
                      ) : null}
                    </section>
                    {error ? (
                      <p
                        data-s02fe56d33=""
                        className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
                        role="alert"
                      >
                        {error}
                      </p>
                    ) : null}
                    <div data-s02fe56d33="" className="flex flex-wrap items-center gap-3">
                      <Button
                        type="submit"
                        className="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-6 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                        disabled={saving || !title.trim()}
                      >
                        {saving ? "Creating…" : "Create & open editor"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white px-5"
                        asChild
                      >
                        <Link href={adminUrl("/builder")}>Cancel</Link>
                      </Button>
                    </div>
                  </form>
                  <aside data-s02fe56d33="" className="space-y-4">
                    <section
                      data-s02fe56d33=""
                      className="rounded-[14px] border border-[#e2dfed]/75 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.025)]"
                    >
                      <h2
                        data-s02fe56d33=""
                        className="mb-3 flex items-center gap-2 text-[16px] font-extrabold text-[#151527]"
                      >
                        <span
                          data-s02fe56d33=""
                          className="flex size-8 items-center justify-center rounded-lg bg-[#f0e7ff] text-violet-700"
                        >
                          <LayoutGrid className="size-4" />
                        </span>
                        {" Document types "}
                      </h2>
                      <ul data-s02fe56d33="" className="space-y-2.5 text-[13px] text-[#3f3d52]">
                        <li
                          data-s02fe56d33=""
                          className="flex gap-2.5 rounded-[10px] border border-[#ebe7f4] bg-[#fbfafd] px-3 py-2.5"
                        >
                          <FileText className="mt-0.5 size-4 shrink-0 text-violet-600" />
                          <span data-s02fe56d33="">
                            <strong data-s02fe56d33="" className="font-semibold text-slate-900">
                              Page
                            </strong>
                            {" — full visual layout for a site page."}
                          </span>
                        </li>
                        <li
                          data-s02fe56d33=""
                          className="flex gap-2.5 rounded-[10px] border border-[#ebe7f4] bg-[#fbfafd] px-3 py-2.5"
                        >
                          <LayoutTemplate className="mt-0.5 size-4 shrink-0 text-violet-600" />
                          <span data-s02fe56d33="">
                            <strong data-s02fe56d33="" className="font-semibold text-slate-900">
                              Template
                            </strong>
                            {" — header, footer, or theme slot."}
                          </span>
                        </li>
                        <li
                          data-s02fe56d33=""
                          className="flex gap-2.5 rounded-[10px] border border-[#ebe7f4] bg-[#fbfafd] px-3 py-2.5"
                        >
                          <Boxes className="mt-0.5 size-4 shrink-0 text-violet-600" />
                          <span data-s02fe56d33="">
                            <strong data-s02fe56d33="" className="font-semibold text-slate-900">
                              Component
                            </strong>
                            {" — reusable block for other documents."}
                          </span>
                        </li>
                      </ul>
                    </section>
                    <section
                      data-s02fe56d33=""
                      className="rounded-[14px] border border-[#e2dfed]/75 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.025)]"
                    >
                      <div data-s02fe56d33="" className="rounded-[10px] bg-[#f3eaff] p-3.5">
                        <div data-s02fe56d33="" className="mb-2 flex items-center gap-2">
                          <Sparkles className="size-5 text-violet-700" />
                          <h2 data-s02fe56d33="" className="text-[15px] font-extrabold text-[#151527]">
                            Next step
                          </h2>
                        </div>
                        <p data-s02fe56d33="" className="text-[13px] leading-[1.5] text-[#25243b]">
                          {
                            " After you create the document, you’ll open the visual editor to add widgets, adjust layout, and publish when ready. "
                          }
                        </p>
                      </div>
                    </section>
                  </aside>
                </div>
              )}
            </main>
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Create;
