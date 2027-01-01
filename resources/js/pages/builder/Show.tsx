import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import InputError from "@/components/InputError";
import { Button } from "@/components/controls";
import { ConfirmDialog } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { Textarea } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import {
  deleteBuilderDocument,
  getBuilderDocument,
  getBuilderRevision,
  listBuilderRevisions,
  publishBuilderDocument,
  restoreBuilderRevision,
  updateBuilderDocument,
} from "@/lib/builder-api";
import { notifyApiError, toast } from "@core/notifications/index";
import { formatDateTime } from "@/lib/datetime";
import type { BuilderDocument, BuilderDocumentRevision } from "@/types/builder";
import { Head, Link, router } from "@inertiajs/react";

import {
  Boxes,
  ChevronDown,
  ChevronLeft,
  FileText,
  History,
  LayoutGrid,
  LayoutTemplate,
  Pencil,
  Trash2,
} from "lucide-react";
import { derived, mount, field, type Component } from "@/model";
import "./Show.css";

const Show = screen(function ShowController(ctx) {
  const props = ctx.inputs<{
    documentId: string;
  }>();
  const { canViewBuilder, canUpdateBuilder, canPublishBuilder, canDeleteBuilder, canRestoreBuilderRevisions } =
    useCmsPermissions();
  const document = field<BuilderDocument | null>(null);
  const revisions = field<BuilderDocumentRevision[]>([]);
  const selectedRevision = field<BuilderDocumentRevision | null>(null);
  const loading = field(true);
  const saving = field(false);
  const acting = field(false);
  const error = field<string | null>(null);
  const forbidden = field(false);
  const flash = field<string | null>(null);
  const fieldErrors = field<Record<string, string>>({});
  const showAdvanced = field(false);
  const title = field("");
  const description = field("");
  const documentJson = field("");
  const confirmOpen = field(false);
  const confirmKind = field<"publish" | "delete" | "restore">("publish");
  const pendingRestoreId = field<string | null>(null);
  const fieldClass =
    "h-10 w-full rounded-[10px] border-[#e0dce9] bg-[#f8f7fb] shadow-none focus-visible:ring-violet-200 focus-visible:ring-offset-0";
  const textareaClass =
    "rounded-[10px] border-[#e0dce9] bg-[#f8f7fb] shadow-none focus-visible:ring-violet-200 focus-visible:ring-offset-0";
  const typeLabel = derived(() => {
    const value = document.value?.type;
    if (value === "reusable_component") return "Component";
    if (value === "template") return "Template";
    return "Page";
  });
  const typeIcon = derived<Component>(() => {
    const value = document.value?.type;
    if (value === "reusable_component") return Boxes;
    if (value === "template") return LayoutTemplate;
    return FileText;
  });
  const confirmTitle = derived(() => {
    if (confirmKind.value === "delete") return "Delete document?";
    if (confirmKind.value === "restore") return "Restore revision?";
    return "Publish document?";
  });
  const confirmDescription = derived(() => {
    const name = document.value?.title || "this document";
    if (confirmKind.value === "delete") {
      return `Delete “${name}”? This soft-deletes the Builder document.`;
    }
    if (confirmKind.value === "restore") {
      return "Restore this revision into the current document? A new revision will be created.";
    }
    return `Publish “${name}” now?`;
  });
  const confirmLabel = derived(() => {
    if (confirmKind.value === "delete") return "Delete";
    if (confirmKind.value === "restore") return "Restore";
    return "Publish";
  });
  async function loadDocument() {
    if (!canViewBuilder.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }

    loading.value = true;
    error.value = null;

    try {
      const item = await getBuilderDocument(props.documentId);
      document.value = item;
      title.value = item.title;
      description.value = item.description ?? "";
      documentJson.value = JSON.stringify(item.document, null, 2);
      const revisionResult = await listBuilderRevisions(props.documentId, { per_page: 50 });
      revisions.value = revisionResult.items;
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else if (err instanceof ApiClientError && err.status === 404) {
        error.value = "Document not found.";
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load document.";
      }
    } finally {
      loading.value = false;
    }
  }
  async function save() {
    if (!document.value || !canUpdateBuilder.value) {
      return;
    }

    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    flash.value = null;

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(documentJson.value) as Record<string, unknown>;
    } catch {
      fieldErrors.value = { document: "Document JSON is invalid." };
      showAdvanced.value = true;
      saving.value = false;
      return;
    }

    try {
      document.value = await updateBuilderDocument(props.documentId, {
        title: title.value,
        description: description.value || null,
        document: parsed,
      });
      documentJson.value = JSON.stringify(document.value.document, null, 2);
      const revisionResult = await listBuilderRevisions(props.documentId, { per_page: 50 });
      revisions.value = revisionResult.items;
      flash.value = "Document saved.";
      toast.success(flash.value);
    } catch (err) {
      if (err instanceof ApiClientError) {
        fieldErrors.value = apiFieldErrorsToMap(err);
        error.value = err.message;
      } else {
        error.value = "Unable to save document.";
      }
      notifyApiError(err, { fallback: "Unable to save document.", dedupeKey: "builder-document-save" });
    } finally {
      saving.value = false;
    }
  }
  function requestPublish() {
    if (!document.value || !canPublishBuilder.value) return;
    confirmKind.value = "publish";
    pendingRestoreId.value = null;
    confirmOpen.value = true;
  }
  function requestDelete() {
    if (!document.value || !canDeleteBuilder.value) return;
    confirmKind.value = "delete";
    pendingRestoreId.value = null;
    confirmOpen.value = true;
  }
  function requestRestore(revisionId: string) {
    if (!canRestoreBuilderRevisions.value) return;
    confirmKind.value = "restore";
    pendingRestoreId.value = revisionId;
    confirmOpen.value = true;
  }
  async function runConfirmedAction() {
    if (!document.value) return;

    acting.value = true;
    error.value = null;
    flash.value = null;

    try {
      if (confirmKind.value === "publish") {
        document.value = await publishBuilderDocument(props.documentId);
        const revisionResult = await listBuilderRevisions(props.documentId, { per_page: 50 });
        revisions.value = revisionResult.items;
        flash.value = "Document published.";
        toast.success(flash.value);
        confirmOpen.value = false;
        return;
      }

      if (confirmKind.value === "delete") {
        await deleteBuilderDocument(props.documentId);
        toast.success("Document deleted.");
        confirmOpen.value = false;
        router.visit(adminUrl("/builder"));
        return;
      }

      if (confirmKind.value === "restore" && pendingRestoreId.value) {
        document.value = await restoreBuilderRevision(props.documentId, pendingRestoreId.value);
        title.value = document.value.title;
        description.value = document.value.description ?? "";
        documentJson.value = JSON.stringify(document.value.document, null, 2);
        const revisionResult = await listBuilderRevisions(props.documentId, { per_page: 50 });
        revisions.value = revisionResult.items;
        selectedRevision.value = null;
        flash.value = "Revision restored.";
        toast.success(flash.value);
        confirmOpen.value = false;
      }
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Action failed.";
      notifyApiError(err, { fallback: "Action failed.", dedupeKey: "builder-document-show-action" });
      confirmOpen.value = false;
    } finally {
      acting.value = false;
      pendingRestoreId.value = null;
    }
  }
  async function inspectRevision(revisionId: string) {
    acting.value = true;
    error.value = null;
    try {
      selectedRevision.value = await getBuilderRevision(props.documentId, revisionId);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to load revision.";
    } finally {
      acting.value = false;
    }
  }
  function copyId() {
    if (!document.value) return;
    void navigator.clipboard.writeText(document.value.id);
    flash.value = "Document ID copied.";
  }
  mount(() => {
    void loadDocument();
  });
  const bindings = {
    props,
    canViewBuilder,
    canUpdateBuilder,
    canPublishBuilder,
    canDeleteBuilder,
    canRestoreBuilderRevisions,
    document,
    revisions,
    selectedRevision,
    loading,
    saving,
    acting,
    error,
    forbidden,
    flash,
    fieldErrors,
    showAdvanced,
    title,
    description,
    documentJson,
    confirmOpen,
    confirmKind,
    pendingRestoreId,
    fieldClass,
    textareaClass,
    typeLabel,
    typeIcon,
    confirmTitle,
    confirmDescription,
    confirmLabel,
  };
  return ($slots) => {
    const {
      props,
      canViewBuilder,
      canUpdateBuilder,
      canPublishBuilder,
      canDeleteBuilder,
      canRestoreBuilderRevisions,
      document,
      revisions,
      selectedRevision,
      loading,
      saving,
      acting,
      error,
      forbidden,
      flash,
      fieldErrors,
      showAdvanced,
      title,
      description,
      documentJson,
      confirmOpen,
      confirmKind,
      pendingRestoreId,
      fieldClass,
      textareaClass,
      typeLabel,
      typeIcon,
      confirmTitle,
      confirmDescription,
      confirmLabel,
    } = viewValues(bindings);
    const { documentId } = props;
    return (
      <>
        <Head title={document?.title ?? "Builder Document"} />
        <AppLayout>
          <div data-seef15a643="" className="builder-show-page min-h-full text-[#171626]">
            <main data-seef15a643="" className="mx-auto max-w-[1700px] space-y-5 px-5 pb-10 pt-6 md:px-7">
              {forbidden ? (
                <div
                  data-seef15a643=""
                  className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900"
                >
                  {" You do not have permission to view this document. "}
                </div>
              ) : loading ? (
                <>
                  <div data-seef15a643="" className="flex items-center gap-4">
                    <Skeleton className="size-11 rounded-[10px]" />
                    <Skeleton className="size-11 rounded-[12px]" />
                    <div data-seef15a643="" className="space-y-2">
                      <Skeleton className="h-6 w-64" />
                      <Skeleton className="h-4 w-96" />
                    </div>
                  </div>
                  <Skeleton className="h-40 w-full rounded-[14px]" />
                  <Skeleton className="h-64 w-full rounded-[14px]" />
                </>
              ) : document ? (
                <>
                  <section data-seef15a643="" className="flex flex-wrap items-start justify-between gap-4">
                    <div data-seef15a643="" className="flex min-w-0 items-start gap-4">
                      <Link
                        href={adminUrl("/builder")}
                        className="mt-1 flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-[#ded9ec] bg-white text-slate-700 hover:bg-violet-50 hover:text-violet-700"
                        aria-label="Back to Page Builder"
                      >
                        <ChevronLeft className="size-5" />
                      </Link>
                      <span
                        data-seef15a643=""
                        className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700"
                      >
                        <Dynamic as={typeIcon} className="size-[22px]" />
                      </span>
                      <div data-seef15a643="" className="min-w-0">
                        <div data-seef15a643="" className="flex flex-wrap items-center gap-2">
                          <h1
                            data-seef15a643=""
                            className="truncate text-[22px] font-bold leading-tight tracking-[-0.03em]"
                          >
                            {document.title}
                          </h1>
                          <span
                            data-seef15a643=""
                            className={cx(
                              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                              cx(
                                document.status === "published"
                                  ? "bg-[#e2f7e9] text-[#12652d]"
                                  : "bg-[#efedf5] text-[#555267]",
                              ),
                            )}
                          >
                            <span
                              data-seef15a643=""
                              className={cx(
                                "size-2 rounded-full",
                                cx(document.status === "published" ? "bg-[#20a64a]" : "bg-[#89879c]"),
                              )}
                            />{" "}
                            {document.status === "published" ? "Published" : "Draft"}
                          </span>
                        </div>
                        <p data-seef15a643="" className="mt-1 text-[15px] text-[#55536a]">
                          {document.description || `${typeLabel} document · Revision #${document.revision_number}`}
                        </p>
                      </div>
                    </div>
                    <div data-seef15a643="" className="flex flex-wrap items-center gap-3">
                      {canPublishBuilder && document.status !== "published" ? (
                        <Button
                          variant="outline"
                          className="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white px-5"
                          disabled={acting}
                          onClick={requestPublish}
                        >
                          {" Publish "}
                        </Button>
                      ) : null}
                      {canViewBuilder ? (
                        <Button
                          asChild
                          className="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                        >
                          <Link href={adminUrl(`/builder/${documentId}/edit`)}>
                            <Pencil className="size-4" />
                            {" Open Visual Editor "}
                          </Link>
                        </Button>
                      ) : null}
                    </div>
                  </section>
                  {flash ? (
                    <p
                      data-seef15a643=""
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700"
                    >
                      {flash}{" "}
                      <button
                        data-seef15a643=""
                        className="ml-2 underline"
                        onClick={($event: any) => {
                          bindings.flash.value = null;
                        }}
                      >
                        Dismiss
                      </button>
                    </p>
                  ) : null}
                  {error ? (
                    <p
                      data-seef15a643=""
                      className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
                      role="alert"
                    >
                      {error}{" "}
                      <button
                        data-seef15a643=""
                        className="ml-2 underline"
                        onClick={($event: any) => {
                          bindings.error.value = null;
                        }}
                      >
                        Dismiss
                      </button>
                    </p>
                  ) : null}
                  <div data-seef15a643="" className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
                    <div data-seef15a643="" className="space-y-5">
                      <form
                        data-seef15a643=""
                        className="space-y-5"
                        onSubmit={($event: any) => {
                          $event.preventDefault();
                          (save as Function)($event);
                        }}
                      >
                        <section
                          data-seef15a643=""
                          className="rounded-[14px] border border-[#e2dfed]/75 bg-white p-5 shadow-[0_2px_8px_rgba(32,24,64,.025)] md:p-6"
                        >
                          <div data-seef15a643="" className="mb-5">
                            <h2
                              data-seef15a643=""
                              className="text-[17px] font-extrabold tracking-tight text-[#151527]"
                            >
                              Document details
                            </h2>
                            <p data-seef15a643="" className="mt-1 text-[13px] text-[#55536a]">
                              Update metadata for this builder document.
                            </p>
                          </div>
                          <div data-seef15a643="" className="grid gap-4">
                            <div data-seef15a643="" className="grid gap-1.5">
                              <Label htmlFor="show-title" className="text-xs font-semibold text-slate-700">
                                Title
                              </Label>
                              <Input
                                id="show-title"
                                modelValue={title}
                                onUpdateModelValue={($value: any) => {
                                  bindings.title.value = $value;
                                }}
                                disabled={!canUpdateBuilder || saving}
                                maxLength={255}
                                className={cx(fieldClass)}
                              />
                              <InputError message={fieldErrors.title} />
                            </div>
                            <div data-seef15a643="" className="grid gap-1.5">
                              <Label htmlFor="show-description" className="text-xs font-semibold text-slate-700">
                                {" Description "}
                              </Label>
                              <Textarea
                                id="show-description"
                                modelValue={description}
                                onUpdateModelValue={($value: any) => {
                                  bindings.description.value = $value;
                                }}
                                disabled={!canUpdateBuilder || saving}
                                rows={3}
                                className={cx(textareaClass)}
                              />
                              <InputError message={fieldErrors.description} />
                            </div>
                          </div>
                        </section>
                        <section
                          data-seef15a643=""
                          className="rounded-[14px] border border-[#e2dfed]/75 bg-white p-5 shadow-[0_2px_8px_rgba(32,24,64,.025)] md:p-6"
                        >
                          <button
                            data-seef15a643=""
                            type="button"
                            className="flex w-full items-center justify-between gap-3 text-left"
                            onClick={($event: any) => {
                              bindings.showAdvanced.value = !showAdvanced;
                            }}
                          >
                            <div data-seef15a643="">
                              <h2
                                data-seef15a643=""
                                className="text-[17px] font-extrabold tracking-tight text-[#151527]"
                              >
                                Document JSON
                              </h2>
                              <p data-seef15a643="" className="mt-1 text-[13px] text-[#55536a]">
                                {" Prefer the visual editor for layout changes. Edit raw JSON only when needed. "}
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
                            <div data-seef15a643="" className="mt-5 space-y-3 border-t border-[#eeeaf4] pt-5">
                              <Label htmlFor="show-json" className="text-xs font-semibold text-slate-700">
                                JSON body
                              </Label>
                              <Textarea
                                id="show-json"
                                modelValue={documentJson}
                                onUpdateModelValue={($value: any) => {
                                  bindings.documentJson.value = $value;
                                }}
                                className={cx("font-mono text-xs", cx(textareaClass))}
                                rows={18}
                                disabled={!canUpdateBuilder || saving}
                              />
                              <InputError message={fieldErrors.document} />
                            </div>
                          ) : null}
                        </section>
                        <div data-seef15a643="" className="flex flex-wrap items-center gap-3">
                          {canUpdateBuilder ? (
                            <Button
                              type="submit"
                              className="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-6 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                              disabled={saving || acting}
                            >
                              {saving ? "Saving…" : "Save changes"}
                            </Button>
                          ) : null}
                          {canDeleteBuilder ? (
                            <Button
                              type="button"
                              variant="outline"
                              className="h-[44px] gap-1.5 rounded-[10px] border-red-200 bg-white px-5 text-red-600 hover:bg-red-50"
                              disabled={saving || acting}
                              onClick={requestDelete}
                            >
                              <Trash2 className="size-4" />
                              {" Delete "}
                            </Button>
                          ) : null}
                        </div>
                      </form>
                      <section
                        data-seef15a643=""
                        className="rounded-[14px] border border-[#e2dfed]/75 bg-white p-5 shadow-[0_2px_8px_rgba(32,24,64,.025)] md:p-6"
                      >
                        <div data-seef15a643="" className="mb-4 flex items-center gap-2">
                          <span
                            data-seef15a643=""
                            className="flex size-8 items-center justify-center rounded-lg bg-[#f0e7ff] text-violet-700"
                          >
                            <History className="size-4" />
                          </span>
                          <div data-seef15a643="">
                            <h2
                              data-seef15a643=""
                              className="text-[17px] font-extrabold tracking-tight text-[#151527]"
                            >
                              Revision history
                            </h2>
                            <p data-seef15a643="" className="text-[13px] text-[#55536a]">
                              Inspect or restore earlier versions of this document.
                            </p>
                          </div>
                        </div>
                        {revisions.length === 0 ? (
                          <div
                            data-seef15a643=""
                            className="rounded-xl border border-dashed border-[#e2dfeb] px-4 py-8 text-center text-sm text-slate-500"
                          >
                            {" No revisions yet. "}
                          </div>
                        ) : (
                          <div
                            data-seef15a643=""
                            className="overflow-hidden rounded-[12px] border border-[#e8e5ef]/80"
                          >
                            <div data-seef15a643="" className="overflow-x-auto">
                              <table data-seef15a643="" className="w-full min-w-[640px] text-left text-[13px]">
                                <thead
                                  data-seef15a643=""
                                  className="h-[42px] border-b border-[#e8e5ef]/70 bg-[#fcfbfe] text-slate-800"
                                >
                                  <tr data-seef15a643="">
                                    <th data-seef15a643="" className="px-3 font-semibold">
                                      #
                                    </th>
                                    <th data-seef15a643="" className="px-3 font-semibold">
                                      Note
                                    </th>
                                    <th data-seef15a643="" className="px-3 font-semibold">
                                      Author
                                    </th>
                                    <th data-seef15a643="" className="px-3 font-semibold">
                                      Created
                                    </th>
                                    <th data-seef15a643="" className="px-3 text-center font-semibold">
                                      Actions
                                    </th>
                                  </tr>
                                </thead>
                                <tbody data-seef15a643="">
                                  {each(revisions, (revision, __index) => (
                                    <tr
                                      data-seef15a643=""
                                      key={revision.id}
                                      className="h-[52px] border-b border-[#ebe9f1]/75 last:border-0 hover:bg-[#fcfbfe]"
                                    >
                                      <td data-seef15a643="" className="px-3 font-medium">
                                        {revision.revision_number}
                                      </td>
                                      <td data-seef15a643="" className="px-3 text-slate-600">
                                        {revision.note || "—"}
                                      </td>
                                      <td data-seef15a643="" className="px-3">
                                        <div data-seef15a643="" className="flex items-center gap-2">
                                          <span
                                            data-seef15a643=""
                                            className="flex size-7 items-center justify-center rounded-full bg-violet-100 text-[10px] font-bold text-violet-800"
                                          >
                                            {(revision.created_by?.name || "—").slice(0, 1)}
                                          </span>
                                          <span data-seef15a643="" className="truncate">
                                            {revision.created_by?.name || "—"}
                                          </span>
                                        </div>
                                      </td>
                                      <td data-seef15a643="" className="px-3 text-slate-600">
                                        {formatDateTime(revision.created_at)}
                                      </td>
                                      <td data-seef15a643="" className="px-3">
                                        <div data-seef15a643="" className="flex items-center justify-center gap-2">
                                          <Button
                                            variant="outline"
                                            size="sm"
                                            className="h-8 rounded-lg border-[#d9d5e7]"
                                            disabled={acting}
                                            onClick={($event: any) => {
                                              inspectRevision(revision.id);
                                            }}
                                          >
                                            {" Inspect "}
                                          </Button>
                                          {canRestoreBuilderRevisions ? (
                                            <Button
                                              variant="outline"
                                              size="sm"
                                              className="h-8 rounded-lg border-[#d9d5e7] text-violet-700"
                                              disabled={acting}
                                              onClick={($event: any) => {
                                                requestRestore(revision.id);
                                              }}
                                            >
                                              {" Restore "}
                                            </Button>
                                          ) : null}
                                        </div>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                        {selectedRevision ? (
                          <div
                            data-seef15a643=""
                            className="mt-4 space-y-3 rounded-[12px] border border-[#ebe7f4] bg-[#fbfafd] p-4"
                          >
                            <div data-seef15a643="" className="flex items-center justify-between gap-2">
                              <h3 data-seef15a643="" className="text-sm font-bold text-slate-900">
                                {" Revision #"}
                                {selectedRevision.revision_number}
                              </h3>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8"
                                onClick={($event: any) => {
                                  bindings.selectedRevision.value = null;
                                }}
                              >
                                {" Close "}
                              </Button>
                            </div>
                            <pre
                              data-seef15a643=""
                              className="max-h-96 overflow-auto rounded-[10px] border border-[#ebe7f4] bg-white p-3 font-mono text-xs text-slate-700"
                            >
                              {JSON.stringify(selectedRevision.snapshot, null, 2)}
                            </pre>
                          </div>
                        ) : null}
                      </section>
                    </div>
                    <aside data-seef15a643="" className="space-y-4">
                      <section
                        data-seef15a643=""
                        className="rounded-[14px] border border-[#e2dfed]/75 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.025)]"
                      >
                        <h2
                          data-seef15a643=""
                          className="mb-3 flex items-center gap-2 text-[16px] font-extrabold text-[#151527]"
                        >
                          <span
                            data-seef15a643=""
                            className="flex size-8 items-center justify-center rounded-lg bg-[#f0e7ff] text-violet-700"
                          >
                            <LayoutGrid className="size-4" />
                          </span>
                          {" Overview "}
                        </h2>
                        <dl data-seef15a643="" className="space-y-3 text-[13px]">
                          <div data-seef15a643="" className="flex justify-between gap-3">
                            <dt data-seef15a643="" className="text-slate-500">
                              Type
                            </dt>
                            <dd
                              data-seef15a643=""
                              className="inline-flex items-center gap-1.5 font-medium text-slate-800"
                            >
                              <Dynamic as={typeIcon} className="size-3.5 text-violet-600" /> {typeLabel}
                            </dd>
                          </div>
                          <div data-seef15a643="" className="flex justify-between gap-3">
                            <dt data-seef15a643="" className="text-slate-500">
                              Status
                            </dt>
                            <dd data-seef15a643="" className="font-medium capitalize text-slate-800">
                              {document.status}
                            </dd>
                          </div>
                          <div data-seef15a643="" className="flex justify-between gap-3">
                            <dt data-seef15a643="" className="text-slate-500">
                              Revision
                            </dt>
                            <dd data-seef15a643="" className="font-medium text-slate-800">
                              #{document.revision_number}
                            </dd>
                          </div>
                          <div data-seef15a643="" className="flex justify-between gap-3">
                            <dt data-seef15a643="" className="text-slate-500">
                              Format
                            </dt>
                            <dd data-seef15a643="" className="font-medium text-slate-800">
                              {document.format_version}
                            </dd>
                          </div>
                          <div data-seef15a643="" className="flex justify-between gap-3">
                            <dt data-seef15a643="" className="text-slate-500">
                              Updated
                            </dt>
                            <dd data-seef15a643="" className="text-right font-medium text-slate-800">
                              {formatDateTime(document.updated_at)}
                            </dd>
                          </div>
                          {document.published_at ? (
                            <div data-seef15a643="" className="flex justify-between gap-3">
                              <dt data-seef15a643="" className="text-slate-500">
                                Published
                              </dt>
                              <dd data-seef15a643="" className="text-right font-medium text-slate-800">
                                {formatDateTime(document.published_at)}
                              </dd>
                            </div>
                          ) : null}
                          {document.updated_by?.name || document.created_by?.name ? (
                            <div data-seef15a643="" className="flex justify-between gap-3">
                              <dt data-seef15a643="" className="text-slate-500">
                                By
                              </dt>
                              <dd
                                data-seef15a643=""
                                className="flex items-center gap-1.5 font-medium text-slate-800"
                              >
                                <span
                                  data-seef15a643=""
                                  className="flex size-5 items-center justify-center rounded-full bg-violet-100 text-[9px] font-bold text-violet-700"
                                >
                                  {(document.updated_by?.name || document.created_by?.name || "A").slice(0, 1)}
                                </span>{" "}
                                {document.updated_by?.name || document.created_by?.name}
                              </dd>
                            </div>
                          ) : null}
                        </dl>
                        <div data-seef15a643="" className="mt-4 space-y-1.5 border-t border-[#eeeaf4] pt-4">
                          <p data-seef15a643="" className="text-xs font-semibold text-slate-700">
                            Document ID
                          </p>
                          <button
                            data-seef15a643=""
                            type="button"
                            className="flex w-full items-center justify-between gap-2 rounded-[10px] border border-[#ebe7f4] bg-[#f8f7fb] px-3 py-2 text-left font-mono text-[11px] text-slate-700 hover:bg-violet-50"
                            onClick={copyId}
                          >
                            <span data-seef15a643="" className="truncate">
                              {document.id}
                            </span>
                            <span
                              data-seef15a643=""
                              className="shrink-0 text-[10px] font-sans font-semibold uppercase tracking-wide text-violet-700"
                            >
                              {" Copy "}
                            </span>
                          </button>
                        </div>
                      </section>
                      <section
                        data-seef15a643=""
                        className="rounded-[14px] border border-[#e2dfed]/75 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.025)]"
                      >
                        <div data-seef15a643="" className="rounded-[10px] bg-[#f3eaff] p-3.5">
                          <div data-seef15a643="" className="mb-2 flex items-center gap-2">
                            <Pencil className="size-5 text-violet-700" />
                            <h2 data-seef15a643="" className="text-[15px] font-extrabold text-[#151527]">
                              Visual editor
                            </h2>
                          </div>
                          <p data-seef15a643="" className="text-[13px] leading-[1.5] text-[#25243b]">
                            {
                              " Use the visual editor for drag-and-drop layout, widgets, and responsive design. Keep this page for metadata and revisions. "
                            }
                          </p>
                          {canViewBuilder ? (
                            <Button
                              asChild
                              className="mt-3 h-9 w-full rounded-lg bg-violet-600 text-white hover:bg-violet-700"
                            >
                              <Link href={adminUrl(`/builder/${documentId}/edit`)}>Open editor</Link>
                            </Button>
                          ) : null}
                        </div>
                      </section>
                    </aside>
                  </div>
                </>
              ) : error ? (
                <p
                  data-seef15a643=""
                  className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700"
                >
                  {error}
                </p>
              ) : null}
            </main>
          </div>
          <ConfirmDialog
            open={confirmOpen}
            onUpdateOpen={($value: any) => {
              bindings.confirmOpen.value = $value;
            }}
            title={confirmTitle}
            description={confirmDescription}
            confirmLabel={confirmLabel}
            variant={confirmKind === "delete" ? "destructive" : "default"}
            loading={acting}
            onConfirm={runConfirmedAction}
            onCancel={($event: any) => {
              bindings.pendingRestoreId.value = null;
            }}
          />
        </AppLayout>
      </>
    );
  };
});
export default Show;
