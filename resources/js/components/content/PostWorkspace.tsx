import { screen, viewValues, scopeRef } from "@/model";
import ContentRevisionsPanel from "@/components/content/ContentRevisionsPanel";
import ContentSeoPanel from "@/components/content/ContentSeoPanel";
import ContentStatusLabel from "@/components/content/ContentStatusLabel";
import CustomFieldsForm from "@/components/content/CustomFieldsForm";
import PostEditor from "@/components/content/PostEditor";
import WorkspaceSection from "@/components/content/WorkspaceSection";
import { Button } from "@/components/controls";
import { Label } from "@/components/controls";
import { Textarea } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import { useUnsavedChanges } from "@/composables/useUnsavedChanges";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import {
  archiveContent,
  deleteContent,
  getContent,
  getContentType,
  rejectContentReview,
  restoreArchivedContent,
  submitContentForReview,
  unpublishContent,
  updateContent,
} from "@/lib/content-api";
import { formatDateTime } from "@/lib/datetime";
import { slugify } from "@/lib/slug";
import { notifyApiError, toast } from "@core/notifications/index";
import type { SharedData } from "@/types";
import type {
  ContentItem,
  ContentStatus,
  ContentType,
  ContentTypeFeatures,
  FieldDefinition,
} from "@/types/content";
import { emptySeoMetadata, normalizeSeoMetadata, type SeoMetadata } from "@/types/seo";
import { Head, Link, router } from "@inertiajs/react";
import { pageData } from "@/model";

import {
  CalendarDays,
  ChevronDown,
  ExternalLink,
  FileText,
  Globe2,
  History,
  Layers,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { derived, afterRender, mount, field, observe } from "@/model";

const PostWorkspace = screen(function PostWorkspaceController(ctx) {
  const props = ctx.inputs<{
    mode: "create" | "edit";
    initialType?: string | null;
    contentId?: string;
  }>();
  const isEdit = derived(() => props.mode === "edit");
  const page = pageData<SharedData>();
  const {
    canViewContent,
    canCreateContent,
    canUpdateContent,
    canDeleteContent,
    canSubmitContentForReview,
    canReviewContent,
    canUnpublishContent,
    canArchiveContent,
  } = useCmsPermissions();
  const canAccess = derived(() => (isEdit.value ? canViewContent.value : canCreateContent.value));
  const canEditSections = derived(() => (isEdit.value ? canUpdateContent.value : canCreateContent.value));
  const editorRef = field<React.ElementRef<typeof PostEditor> | null>(null);
  const editorKey = field(0);
  const content = field<ContentItem | null>(null);
  const contentType = field<ContentType | null>(null);
  const definitions = field<FieldDefinition[]>([]);
  const loading = field(isEdit.value);
  const loadError = field<string | null>(null);
  const forbidden = field(false);
  const meta = field({ title: "", slug: "", excerpt: "", type: props.initialType || "" });
  const editorDirty = field(false);
  const updatedAt = field<string | null>(null);
  const status = field<ContentStatus>("draft");
  const seo = field<SeoMetadata>(emptySeoMetadata());
  const fields = field<Record<string, unknown>>({});
  const sectionsDirty = field(false);
  useUnsavedChanges(sectionsDirty);
  const savingSections = field(false);
  const workflowBusy = field(false);
  const note = field("");
  const flash = field<string | null>(null);
  const error = field<string | null>(null);
  const fieldErrors = field<Record<string, string>>({});
  const typeKey = derived(() => content.value?.content_type || meta.value.type || props.initialType || "post");
  const typeSingular = derived(() => {
    const fromType = contentType.value?.singular_label?.trim() || contentType.value?.name?.trim();
    if (fromType) return fromType;
    const key = typeKey.value;
    return key ? key.charAt(0).toUpperCase() + key.slice(1) : "Post";
  });
  const typePlural = derived(() => contentType.value?.plural_label?.trim() || `${typeSingular.value}s`);
  const typeSingularLower = derived(() => typeSingular.value.toLowerCase());
  const defaultFeatures: ContentTypeFeatures = {
    title: true,
    body: true,
    excerpt: true,
    featured_image: true,
    author: true,
    revisions: true,
    custom_fields: true,
    taxonomies: true,
  };
  const features = derived<ContentTypeFeatures>(() => ({
    ...defaultFeatures,
    ...(contentType.value?.features ?? contentType.value?.settings?.features ?? {}),
  }));
  const showCustomFields = derived(() => features.value.custom_fields && definitions.value.length > 0);
  const showRevisions = derived(() => isEdit.value && features.value.revisions && !!content.value);
  const siteUrl = derived(() => page.props.cms?.site_url ?? "/");
  const siteHost = derived(() => {
    try {
      return new URL(siteUrl.value).host || "yourwebsite.com";
    } catch {
      return "yourwebsite.com";
    }
  });
  const pageTitle = derived(() => (isEdit.value ? `Edit ${typeSingular.value}` : `Create ${typeSingular.value}`));
  const pageSubtitle = derived(() =>
    isEdit.value
      ? `Write in the editor, then refine SEO, fields, and publishing tools below.`
      : `Write your draft in the editor, then set SEO and sharing details below.`,
  );
  const showFullscreen = derived(() => true);
  const statusLabel = derived(() => {
    const current = isEdit.value ? status.value : "draft";
    const labels: Record<string, string> = {
      draft: "Draft",
      pending_review: "Pending review",
      published: "Published",
      scheduled: "Scheduled",
      archived: "Archived",
    };
    return labels[current] ?? current;
  });
  const publishTimingLabel = derived(() => {
    if (isEdit.value && content.value?.scheduled_publish_at) {
      return formatDateTime(content.value.scheduled_publish_at);
    }
    if (isEdit.value && status.value === "published") {
      return "Published";
    }
    return "Immediately";
  });
  const permalinkPath = derived(() => {
    const type = typeKey.value;
    const segment = type === "page" ? "pages" : type === "post" ? "posts" : type;
    const slug =
      slugify(meta.value.slug) ||
      (!isEdit.value ? slugify(meta.value.title) : "") ||
      `${typeKey.value || "item"}-slug`;
    return `/${segment}/${slug}`;
  });
  const authorName = derived(() =>
    isEdit.value ? (content.value?.author?.name ?? null) : (page.props.auth?.user?.name ?? "Administrator"),
  );
  const createExtras = derived(() => ({ seo: seo.value, fields: fields.value }));
  function applyDefaults(defs: FieldDefinition[]) {
    const next: Record<string, unknown> = {};
    for (const field of defs) {
      if (field.default_value !== null && field.default_value !== undefined) next[field.key] = field.default_value;
      else if (field.data_type === "boolean") next[field.key] = false;
      else if (field.data_type === "json") next[field.key] = {};
      else next[field.key] = "";
    }
    fields.value = next;
  }
  async function loadTypeDetails(key: string, options: { applyFieldDefaults?: boolean } = {}) {
    if (!key) {
      contentType.value = null;
      definitions.value = [];
      return;
    }
    try {
      const type = await getContentType(key);
      contentType.value = type;
      definitions.value = type.fields ?? [];
    } catch {
      contentType.value = null;
      definitions.value = [];
    }
    if (options.applyFieldDefaults) applyDefaults(definitions.value);
  }
  function adoptItem(item: ContentItem, options: { sections?: boolean } = {}) {
    content.value = item;
    updatedAt.value = item.updated_at;
    status.value = item.status;
    if (options.sections) {
      seo.value = normalizeSeoMetadata(item.seo);
      fields.value = { ...(item.fields ?? {}) };
      sectionsDirty.value = false;
    }
  }
  async function load() {
    if (!isEdit.value || !props.contentId) return;
    if (!canAccess.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    loadError.value = null;
    try {
      const item = await getContent(props.contentId);
      adoptItem(item, { sections: true });
      await loadTypeDetails(item.content_type);
      if (!definitions.value.length) definitions.value = item.field_definitions ?? [];
      // Fill any definition that has no stored value so inputs are controlled.
      for (const def of definitions.value) {
        if (!(def.key in fields.value)) {
          fields.value = {
            ...fields.value,
            [def.key]:
              def.data_type === "boolean" ? false : def.data_type === "json" ? {} : (def.default_value ?? ""),
          };
        }
      }
      await afterRender();
      sectionsDirty.value = false;
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) forbidden.value = true;
      else
        loadError.value =
          err instanceof ApiClientError ? err.message : `Unable to load ${typeSingularLower.value} tools.`;
    } finally {
      loading.value = false;
    }
  }
  observe(
    () => meta.value.type,
    (key, previous) => {
      if (isEdit.value || !key || key === previous) return;
      void loadTypeDetails(key, { applyFieldDefaults: true });
    },
  );
  function onEditorMeta(value: { title: string; slug: string; excerpt: string; type: string }) {
    meta.value = value;
  }
  function onEditorSaved(item: ContentItem) {
    if (!isEdit.value) return;
    // The editor does not send seo, so unsaved SEO edits here stay intact; just refresh the token + status.
    content.value = content.value
      ? {
          ...content.value,
          updated_at: item.updated_at,
          status: item.status,
          published_at: item.published_at,
          scheduled_publish_at: item.scheduled_publish_at,
        }
      : item;
    updatedAt.value = item.updated_at;
    status.value = item.status;
    error.value = null;
  }
  function onEditorCreated() {
    // SEO + fields travelled with the create request; don't prompt about them on the redirect.
    sectionsDirty.value = false;
  }
  function markSectionsDirty() {
    sectionsDirty.value = true;
    flash.value = null;
    error.value = null;
  }
  function describeError(err: unknown, fallback: string): string {
    if (err instanceof ApiClientError) {
      fieldErrors.value = apiFieldErrorsToMap(err);
      return err.status === 409 ? "Version conflict — reload the page before saving again." : err.message;
    }
    return fallback;
  }
  async function saveSections(): Promise<boolean> {
    if (!isEdit.value || !content.value || !canUpdateContent.value) return false;
    savingSections.value = true;
    error.value = null;
    flash.value = null;
    fieldErrors.value = {};
    try {
      const updated = await updateContent(content.value.id, {
        seo: seo.value,
        ...(showCustomFields.value ? { fields: fields.value } : {}),
        expected_updated_at: updatedAt.value,
      });
      adoptItem(updated);
      sectionsDirty.value = false;
      editorRef.value?.syncServerItem(updated);
      flash.value = "SEO & fields saved.";
      toast.success("SEO & fields saved.");
      return true;
    } catch (err) {
      error.value = describeError(err, "Unable to save SEO & fields.");
      notifyApiError(err, { fallback: "Unable to save SEO & fields.", dedupeKey: "content-sections" });
      return false;
    } finally {
      savingSections.value = false;
    }
  }
  async function runWorkflow(
    allowed: boolean,
    action: (id: string) => Promise<ContentItem>,
    successMessage: string,
    failureMessage: string,
    options: { requireSaved?: boolean } = {},
  ) {
    if (!allowed || !content.value) return;
    if (options.requireSaved) {
      if (editorDirty.value) {
        error.value = "Save your changes in the editor first.";
        toast.warning("Save your changes in the editor first.");
        return;
      }
      if (sectionsDirty.value && !(await saveSections())) return;
    }
    workflowBusy.value = true;
    error.value = null;
    flash.value = null;
    fieldErrors.value = {};
    try {
      const updated = await action(content.value.id);
      adoptItem(updated);
      editorRef.value?.syncServerItem(updated);
      flash.value = successMessage;
      toast.success(successMessage);
    } catch (err) {
      error.value = describeError(err, failureMessage);
      notifyApiError(err, { fallback: failureMessage, dedupeKey: "content-workflow" });
    } finally {
      workflowBusy.value = false;
    }
  }
  const noteOrUndefined = () => note.value.trim() || undefined;
  const showSubmitReview = derived(() => canSubmitContentForReview.value && status.value === "draft");
  const showRejectReview = derived(() => canReviewContent.value && status.value === "pending_review");
  const showUnpublish = derived(
    () => canUnpublishContent.value && (status.value === "published" || status.value === "scheduled"),
  );
  const showArchive = derived(() => canArchiveContent.value && status.value !== "archived");
  const showRestoreArchived = derived(() => canArchiveContent.value && status.value === "archived");
  const hasWorkflowActions = derived(
    () =>
      showSubmitReview.value ||
      showRejectReview.value ||
      showUnpublish.value ||
      showArchive.value ||
      showRestoreArchived.value ||
      canDeleteContent.value,
  );
  const onSubmitForReview = () =>
    runWorkflow(
      canSubmitContentForReview.value,
      (id) => submitContentForReview(id, noteOrUndefined()),
      "Submitted for review.",
      "Submit for review failed.",
      {
        requireSaved: true,
      },
    );
  const onRejectReview = () =>
    runWorkflow(
      canReviewContent.value,
      (id) => rejectContentReview(id, noteOrUndefined()),
      "Review rejected; content returned to draft.",
      "Reject review failed.",
    );
  async function onUnpublish() {
    if (!window.confirm("Unpublish this content and return it to draft?")) return;
    await runWorkflow(
      canUnpublishContent.value,
      (id) => unpublishContent(id),
      "Content unpublished.",
      "Unpublish failed.",
    );
  }
  async function onArchive() {
    if (!window.confirm("Archive this content? It will no longer be publicly available.")) return;
    await runWorkflow(canArchiveContent.value, (id) => archiveContent(id), "Content archived.", "Archive failed.");
  }
  const onRestoreArchived = () =>
    runWorkflow(
      canArchiveContent.value,
      (id) => restoreArchivedContent(id),
      "Archived content restored to draft.",
      "Restore failed.",
    );
  async function onDelete() {
    if (!canDeleteContent.value || !content.value) return;
    if (!window.confirm(`Delete “${content.value.title}”? This soft-deletes the content.`)) return;
    workflowBusy.value = true;
    try {
      await deleteContent(content.value.id);
      const title = content.value.title;
      sectionsDirty.value = false;
      editorDirty.value = false;
      toast.success(`“${title}” moved to trash.`);
      workflowBusy.value = false;
      router.visit(adminUrl(`/content?type=${encodeURIComponent(content.value.content_type)}`));
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Delete failed.";
      notifyApiError(err, { fallback: "Delete failed.", dedupeKey: "content-delete" });
      workflowBusy.value = false;
    }
  }
  function onRestored(item: ContentItem) {
    adoptItem(item, { sections: true });
    // Title/body changed server-side: remount the embedded editor so it reloads the restored revision.
    editorDirty.value = false;
    editorKey.value += 1;
    flash.value = "Revision restored. A new revision was created.";
    toast.success("Revision restored. A new revision was created.");
  }
  function openFullscreen() {
    if (isEdit.value && props.contentId) {
      router.visit(adminUrl(`/content/${props.contentId}/edit?editor=1`));
      return;
    }
    const type = encodeURIComponent(typeKey.value || props.initialType || "post");
    router.visit(adminUrl(`/content/create?type=${type}&editor=1`));
  }
  mount(() => {
    if (isEdit.value) {
      void load();
      return;
    }
    // Create: the editor emits its resolved type; load definitions for the initial one right away.
    const key = meta.value.type || props.initialType || "";
    if (key) void loadTypeDetails(key, { applyFieldDefaults: true });
  });
  const bindings = {
    props,
    isEdit,
    page,
    canViewContent,
    canCreateContent,
    canUpdateContent,
    canDeleteContent,
    canSubmitContentForReview,
    canReviewContent,
    canUnpublishContent,
    canArchiveContent,
    canAccess,
    canEditSections,
    editorRef,
    editorKey,
    content,
    contentType,
    definitions,
    loading,
    loadError,
    forbidden,
    meta,
    editorDirty,
    updatedAt,
    status,
    seo,
    fields,
    sectionsDirty,
    savingSections,
    workflowBusy,
    note,
    flash,
    error,
    fieldErrors,
    typeKey,
    typeSingular,
    typePlural,
    typeSingularLower,
    defaultFeatures,
    features,
    showCustomFields,
    showRevisions,
    siteUrl,
    siteHost,
    pageTitle,
    pageSubtitle,
    showFullscreen,
    statusLabel,
    publishTimingLabel,
    permalinkPath,
    authorName,
    createExtras,
    noteOrUndefined,
    showSubmitReview,
    showRejectReview,
    showUnpublish,
    showArchive,
    showRestoreArchived,
    hasWorkflowActions,
    onSubmitForReview,
    onRejectReview,
    onRestoreArchived,
  };
  return ($slots) => {
    const {
      props,
      isEdit,
      page,
      canViewContent,
      canCreateContent,
      canUpdateContent,
      canDeleteContent,
      canSubmitContentForReview,
      canReviewContent,
      canUnpublishContent,
      canArchiveContent,
      canAccess,
      canEditSections,
      editorRef,
      editorKey,
      content,
      contentType,
      definitions,
      loading,
      loadError,
      forbidden,
      meta,
      editorDirty,
      updatedAt,
      status,
      seo,
      fields,
      sectionsDirty,
      savingSections,
      workflowBusy,
      note,
      flash,
      error,
      fieldErrors,
      typeKey,
      typeSingular,
      typePlural,
      typeSingularLower,
      defaultFeatures,
      features,
      showCustomFields,
      showRevisions,
      siteUrl,
      siteHost,
      pageTitle,
      pageSubtitle,
      showFullscreen,
      statusLabel,
      publishTimingLabel,
      permalinkPath,
      authorName,
      createExtras,
      noteOrUndefined,
      showSubmitReview,
      showRejectReview,
      showUnpublish,
      showArchive,
      showRestoreArchived,
      hasWorkflowActions,
      onSubmitForReview,
      onRejectReview,
      onRestoreArchived,
    } = viewValues(bindings);
    const { mode, initialType, contentId } = props;
    return (
      <>
        <Head title={pageTitle} />
        <AppLayout>
          <div className="post-workspace-page min-h-full text-[#171626]">
            <main className="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-6 md:px-7">
              <section className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700">
                    <FileText className="size-[22px]" />
                  </span>
                  <div>
                    <h1 className="text-[22px] font-bold leading-tight tracking-[-0.03em]">{pageTitle}</h1>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-[#55536a]">
                      <span>{pageSubtitle}</span>
                      {isEdit ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <ContentStatusLabel status={status} />
                          {content ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {"Updated "}
                                {formatDateTime(content.updated_at)}
                              </span>
                            </>
                          ) : null}
                        </>
                      ) : null}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    asChild
                    variant="outline"
                    className="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white px-5"
                  >
                    <Link href={adminUrl(`/content?type=${encodeURIComponent(typeKey)}`)}>
                      {"Back to "}
                      {typePlural}
                    </Link>
                  </Button>
                </div>
              </section>
              {forbidden && isEdit ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
                  {" You do not have permission to view this content. "}
                </p>
              ) : null}
              {canAccess && !forbidden ? (
                <PostEditor
                  key={editorKey}
                  ref={scopeRef(bindings.editorRef)}
                  mode={mode}
                  variant="embedded"
                  initialType={initialType}
                  contentId={contentId}
                  createExtras={isEdit ? undefined : createExtras}
                  onMeta={onEditorMeta}
                  onSaved={onEditorSaved}
                  onCreated={onEditorCreated}
                  onDirtyChange={($event: any) => {
                    bindings.editorDirty.value = $event;
                  }}
                />
              ) : null}
              {canAccess && !forbidden ? (
                <>
                  {error || flash ? (
                    <div className="space-y-2">
                      {error ? (
                        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
                          {error}
                        </p>
                      ) : null}
                      {flash ? (
                        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-700">
                          {flash}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                  {loadError ? (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
                      {loadError}
                    </p>
                  ) : null}
                  {loading ? (
                    <div className="space-y-5">
                      <div className="h-96 animate-pulse rounded-[13px] border border-[#e5e2ed] bg-white" />
                    </div>
                  ) : (
                    <div className="space-y-5">
                      <WorkspaceSection
                        title={"SEO & Sharing"}
                        description="Control how this content appears in search results and when shared on social networks."
                        icon={Search}
                        footer={
                          <>
                            <p className="text-[12px] text-[#6F6A80]">
                              {!isEdit ? (
                                <>
                                  {"Saved with the "}
                                  {typeSingularLower}
                                  {" when you save a draft or publish."}
                                </>
                              ) : sectionsDirty ? (
                                <>
                                  Unsaved SEO
                                  {showCustomFields ? " & field" : ""}
                                  {" changes."}
                                </>
                              ) : (
                                <>All SEO changes saved.</>
                              )}
                            </p>
                            {isEdit ? (
                              <Button
                                type="button"
                                className="h-10 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                                disabled={!sectionsDirty || savingSections || !canEditSections}
                                onClick={saveSections}
                              >
                                {savingSections ? "Saving…" : "Save SEO" + (showCustomFields ? " & fields" : "")}
                              </Button>
                            ) : null}
                          </>
                        }
                      >
                        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
                          <fieldset disabled={!canEditSections || savingSections} className="min-w-0">
                            <ContentSeoPanel
                              modelValue={seo}
                              onUpdateModelValue={(arg: any) => {
                                (($value: any) => {
                                  bindings.seo.value = $value;
                                })(arg);
                                (markSectionsDirty as Function)(arg);
                              }}
                              bare
                              contentTitle={meta.title}
                              contentExcerpt={meta.excerpt}
                              siteHost={siteHost}
                              permalinkPath={permalinkPath}
                              disabled={!canEditSections || savingSections}
                              errors={fieldErrors}
                            />
                          </fieldset>
                          <aside className="overflow-hidden rounded-[14px] bg-[#faf9fd] xl:sticky xl:top-[78px]">
                            <header className="flex items-center gap-2.5 px-5 pb-1 pt-5">
                              <span className="flex size-8 items-center justify-center rounded-[10px] bg-[#f3ecff] text-[#7C3AED]">
                                <Layers className="size-4" />
                              </span>
                              <h3 className="text-[15px] font-bold tracking-[-0.01em] text-[#1B1730]">
                                Publishing
                              </h3>
                            </header>
                            <div className="space-y-4 px-5 py-5">
                              <div className="grid gap-2">
                                <Label className="text-[13px] font-semibold text-[#3A3550]">Status</Label>
                                <div
                                  className="flex h-[42px] w-full items-center gap-2 rounded-[10px] border border-[#ebe7f2] bg-white px-3.5 text-sm font-medium text-[#1B1730]"
                                  aria-label="Status"
                                >
                                  <FileText className="size-4 shrink-0 text-[#655F76]" />
                                  <span className="min-w-0 flex-1 truncate">{statusLabel}</span>
                                  <ChevronDown className="size-4 shrink-0 text-[#655F76]" aria-hidden="true" />
                                </div>
                              </div>
                              <div className="grid gap-2">
                                <Label className="text-[13px] font-semibold text-[#3A3550]">Visibility</Label>
                                <div
                                  className="flex h-[42px] w-full items-center gap-2 rounded-[10px] border border-[#ebe7f2] bg-white px-3.5 text-sm font-medium text-[#1B1730]"
                                  aria-label="Visibility"
                                >
                                  <Globe2 className="size-4 shrink-0 text-[#655F76]" />
                                  <span className="min-w-0 flex-1 truncate">Public</span>
                                  <ChevronDown className="size-4 shrink-0 text-[#655F76]" aria-hidden="true" />
                                </div>
                              </div>
                              <div className="grid gap-2">
                                <Label className="text-[13px] font-semibold text-[#3A3550]">Publish</Label>
                                <div
                                  className="flex h-[42px] w-full items-center gap-2 rounded-[10px] border border-[#ebe7f2] bg-white px-3.5 text-sm font-medium text-[#1B1730]"
                                  aria-label="Publish timing"
                                >
                                  <CalendarDays className="size-4 shrink-0 text-[#655F76]" />
                                  <span className="min-w-0 flex-1 truncate">{publishTimingLabel}</span>
                                  <ChevronDown className="size-4 shrink-0 text-[#655F76]" aria-hidden="true" />
                                </div>
                              </div>
                              {authorName ? (
                                <p className="text-[12px] text-[#655F76]">
                                  {" Author: "}
                                  <span className="font-semibold text-[#3A3550]">{authorName}</span>
                                </p>
                              ) : null}
                              {showFullscreen ? (
                                <Button
                                  type="button"
                                  className="h-11 w-full rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-[14px] font-semibold text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                                  onClick={openFullscreen}
                                >
                                  {" Open in Content Editor "}
                                  <ExternalLink className="size-4" />
                                </Button>
                              ) : null}
                              {isEdit && hasWorkflowActions ? (
                                <div className="space-y-3 pt-1">
                                  {showSubmitReview || showRejectReview ? (
                                    <div className="grid gap-2">
                                      <Label htmlFor="workflow-note">Editorial note (optional)</Label>
                                      <Textarea
                                        id="workflow-note"
                                        modelValue={note}
                                        onUpdateModelValue={($value: any) => {
                                          bindings.note.value = $value;
                                        }}
                                        rows={2}
                                        disabled={workflowBusy}
                                        placeholder="Reason or note for reviewers"
                                      />
                                    </div>
                                  ) : null}
                                  <div className="flex flex-col gap-2">
                                    {showSubmitReview ? (
                                      <Button
                                        type="button"
                                        className="h-10 w-full rounded-[10px]"
                                        disabled={workflowBusy}
                                        onClick={onSubmitForReview}
                                      >
                                        {" Submit for review "}
                                      </Button>
                                    ) : null}
                                    {showRejectReview ? (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        className="h-10 w-full rounded-[10px] border-[#d9d5e7] bg-white"
                                        disabled={workflowBusy}
                                        onClick={onRejectReview}
                                      >
                                        {" Reject review "}
                                      </Button>
                                    ) : null}
                                    {showUnpublish ? (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        className="h-10 w-full rounded-[10px] border-[#d9d5e7] bg-white"
                                        disabled={workflowBusy}
                                        onClick={onUnpublish}
                                      >
                                        {" Unpublish "}
                                      </Button>
                                    ) : null}
                                    {showArchive ? (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        className="h-10 w-full rounded-[10px] border-[#d9d5e7] bg-white"
                                        disabled={workflowBusy}
                                        onClick={onArchive}
                                      >
                                        {" Archive "}
                                      </Button>
                                    ) : null}
                                    {showRestoreArchived ? (
                                      <Button
                                        type="button"
                                        className="h-10 w-full rounded-[10px]"
                                        disabled={workflowBusy}
                                        onClick={onRestoreArchived}
                                      >
                                        {" Restore to draft "}
                                      </Button>
                                    ) : null}
                                    {canDeleteContent ? (
                                      <Button
                                        type="button"
                                        variant="destructive"
                                        className="h-10 w-full rounded-[10px]"
                                        disabled={workflowBusy}
                                        onClick={onDelete}
                                      >
                                        {" Delete "}
                                      </Button>
                                    ) : null}
                                  </div>
                                </div>
                              ) : null}
                            </div>
                          </aside>
                        </div>
                      </WorkspaceSection>
                      {showCustomFields ? (
                        <WorkspaceSection
                          title="Custom fields"
                          description="Extra fields configured for this content type."
                          icon={SlidersHorizontal}
                          footer={
                            <>
                              <p className="text-[12px] text-[#6F6A80]">
                                {!isEdit ? (
                                  <>
                                    {"Saved with the "}
                                    {typeSingularLower}
                                    {" when you save a draft or publish."}
                                  </>
                                ) : sectionsDirty ? (
                                  <>Unsaved changes.</>
                                ) : (
                                  <>All field changes saved.</>
                                )}
                              </p>
                              {isEdit ? (
                                <Button
                                  type="button"
                                  className="h-10 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                                  disabled={!sectionsDirty || savingSections || !canEditSections}
                                  onClick={saveSections}
                                >
                                  {savingSections ? "Saving…" : "Save SEO & fields"}
                                </Button>
                              ) : null}
                            </>
                          }
                        >
                          <fieldset disabled={!canEditSections || savingSections} className="min-w-0">
                            <CustomFieldsForm
                              modelValue={fields}
                              onUpdateModelValue={(arg: any) => {
                                (($value: any) => {
                                  bindings.fields.value = $value;
                                })(arg);
                                (markSectionsDirty as Function)(arg);
                              }}
                              bare
                              definitions={definitions}
                              errors={fieldErrors}
                              disabled={!canEditSections || savingSections}
                            />
                          </fieldset>
                        </WorkspaceSection>
                      ) : null}
                      {showRevisions && content ? (
                        <WorkspaceSection
                          title="Revision history"
                          description="Restoring a revision creates a new revision. Earlier history is kept."
                          icon={History}
                        >
                          <ContentRevisionsPanel
                            contentId={content.id}
                            canRestore={canUpdateContent}
                            bare
                            onRestored={onRestored}
                          />
                        </WorkspaceSection>
                      ) : null}
                    </div>
                  )}
                </>
              ) : null}
            </main>
          </div>
        </AppLayout>
      </>
    );
  };
});
export default PostWorkspace;
