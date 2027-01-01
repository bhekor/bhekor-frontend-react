import { screen, viewValues, scopeRef, each, cssStyle, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Fragment } from "react";
import BlockInlineToolbar from "@/components/content/BlockInlineToolbar";
import BlockSettingsPanel from "@/components/content/BlockSettingsPanel";
import ContentTaxonomySection from "@/components/content/ContentTaxonomySection";
import CreatePostSkeleton from "@/components/content/CreatePostSkeleton";
import InputError from "@/components/InputError";
import MediaPicker from "@/components/media/MediaPicker";
import { Avatar, AvatarFallback } from "@/components/controls";
import { StatusBadge } from "@/components/controls";
import { Input } from "@/components/controls";
import { Select, type SelectOption } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import { useUnsavedChanges } from "@/composables/useUnsavedChanges";
import EditorLayout from "@/layouts/EditorLayout";
import { createElementId } from "@/lib/builder-document";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiFieldErrorsToMap } from "@/lib/api";
import {
  createContent,
  getContent,
  getContentType,
  listContentTypes,
  previewContent,
  publishContent,
  submitContentForReview,
  scheduleContent,
  updateContent,
} from "@/lib/content-api";
import { fromDateTimeLocalValue, toDateTimeLocalValue } from "@/lib/datetime";
import { mediaFileUrl } from "@/lib/media-api";
import { slugify, slugifyInput } from "@/lib/slug";
import { listUsers } from "@/lib/users-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { SharedData } from "@/types";
import type { ContentAuthor, ContentItem, ContentStatus, ContentType, FieldDefinition } from "@/types/content";
import type { DirectoryUser } from "@/types/identity";
import type { ContentMediaAssociation } from "@/types/media";
import type { SeoMetadata } from "@/types/seo";
import type { ContentTermAssociation } from "@/types/taxonomy";
import {
  emptyRichTextDocument,
  ensureRichTextDocument,
  type RichTextBlock,
  type RichTextBlockType,
  type RichTextDocument,
} from "@/types/richtext";
import { Head, Link, router } from "@inertiajs/react";
import { pageData } from "@/model";

import {
  Calendar,
  ChevronDown,
  Copy,
  GripVertical,
  Code2,
  Columns2,
  FileText,
  Heading,
  Image as ImageIcon,
  Link2,
  List,
  ListOrdered,
  ListTree,
  Maximize2,
  MoreHorizontal,
  Plus,
  Quote,
  Redo2,
  Search,
  SquareCode,
  Trash2,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { outside } from "@/model";
import { derived, afterRender, mount, cleanupEffect, field, observe } from "@/model";
import { listTerms } from "@/lib/taxonomy-api";
import "./PostEditor.css";

const PostEditor = screen(function PostEditorController(ctx) {
  const props = ctx.defaults<{
    mode: "create" | "edit";
    initialType?: string | null;
    contentId?: string;
    /**
     * `fullscreen` renders inside EditorLayout (`h-svh`, no dashboard chrome).
     * `embedded` renders as a bounded panel inside an AppLayout page (see PostWorkspace).
     */
    variant?: "fullscreen" | "embedded";
    /** Parent-owned payload merged into the create request only (e.g. SEO, custom fields). */
    createExtras?: { seo?: SeoMetadata | null; fields?: Record<string, unknown> };
  }>()({ variant: "fullscreen", initialType: null, contentId: undefined, createExtras: undefined });
  const emit = ctx.emit;
  const embedded = derived(() => props.variant === "embedded");
  const isEdit = derived(() => props.mode === "edit");
  const modKeyLabel = typeof navigator !== "undefined" && navigator.platform.includes("Mac") ? "⌘" : "Ctrl";
  const page = pageData<SharedData>();
  const writing = page.props.cms?.writing ?? {};
  const termChoices = field<ContentTermAssociation[]>([]);
  const suggestions = derived(() => {
    if (!writing.suggest) return [];
    const text = [title.value, ...body.value.blocks.map(blockText)].join(" ").toLowerCase();
    return termChoices.value
      .filter(
        (term) =>
          term.name && text.includes(term.name.toLowerCase()) && !form.value.terms.some((t) => t.id === term.id),
      )
      .slice(0, 5);
  });
  mount(async () => {
    if (!writing.suggest) return;
    for (const taxonomy of ["category", "tag"]) {
      try {
        const { items } = await listTerms(taxonomy, { per_page: 100, sort: "name" });
        termChoices.value.push(
          ...items.map((item) => ({
            id: item.id,
            name: item.name,
            slug: item.slug,
            parent_id: item.parent_id ?? null,
            taxonomy,
          })),
        );
      } catch {
        toast.warning("Could not load " + taxonomy + " suggestions.");
      }
    }
  });
  const {
    canViewBuilder,
    canCreateContent,
    canViewContent,
    canUpdateContent,
    canPublishContent,
    canScheduleContent,
    canViewUsers,
  } = useCmsPermissions();
  const canAccess = derived(() => (isEdit.value ? canViewContent.value : canCreateContent.value));
  const canPersist = derived(() => (isEdit.value ? canUpdateContent.value : canCreateContent.value));
  const accessDeniedMessage = derived(() =>
    isEdit.value
      ? "You do not have permission to view this content."
      : "You do not have permission to create content.",
  );
  function initialsFor(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("");
  }
  const currentUserId = derived(() => page.props.auth?.user?.public_id ?? "");
  const currentUserName = derived(() => page.props.auth?.user?.name ?? "Administrator");
  const authors = field<DirectoryUser[]>([]);
  const authorsLoading = field(false);
  const selectedAuthorId = field("");
  const selectedAuthor = derived(() => authors.value.find((user) => user.id === selectedAuthorId.value) ?? null);
  const selectedAuthorName = derived(() => selectedAuthor.value?.name ?? currentUserName.value);
  const selectedAuthorInitials = derived(() => initialsFor(selectedAuthorName.value));
  const authorOptions = derived<SelectOption[]>(() => {
    const nameCounts = authors.value.reduce<Record<string, number>>((counts, user) => {
      counts[user.name] = (counts[user.name] ?? 0) + 1;
      return counts;
    }, {});

    return authors.value.map((user) => ({
      label: (nameCounts[user.name] ?? 0) > 1 && user.email ? `${user.name} (${user.email})` : user.name,
      value: user.id,
    }));
  });
  const types = field<ContentType[]>([]);
  const selectedType = field(props.initialType || "");
  const definitions = field<FieldDefinition[]>([]);
  const loadingTypes = field(true);
  const loadFailed = field<"not_found" | "error" | null>(null);
  const editingContentId = field(props.contentId ?? "");
  const contentUpdatedAt = field<string | null>(null);
  const contentStatus = field<ContentStatus>("draft");
  const saving = field(false);
  const error = field<string | null>(null);
  const fieldErrors = field<Record<string, string>>({});
  const slugManual = field(false);
  const leftTab = field<"blocks" | "patterns" | "media">("blocks");
  const inspectorTab = field<"post" | "block">("post");
  const leftOpen = field(
    !writing.focus &&
      (props.variant !== "embedded" || (typeof window !== "undefined" && window.innerWidth >= 1600)),
  );
  const rightOpen = field(!writing.focus);
  const activeBlock = field(0);
  const focusedBlock = field<number | null>(null);
  const draggingFrom = field<number | null>(null);
  const dropBefore = field<number | null>(null);
  const pageRevision = field<number>();
  const builderId = field<string | null>();
  const visualAvailable = field(false);
  const protectedWidgets = field<string[]>([]);
  function syncPage(item: ContentItem) {
    if (item.content_type !== "page") return;
    pageRevision.value = item.page_revision ?? pageRevision.value;
    builderId.value = item.builder_document_id ?? builderId.value;
    visualAvailable.value = item.editor_compatibility?.visual.available ?? visualAvailable.value;
    protectedWidgets.value = item.protected_widgets ?? protectedWidgets.value;
  }
  async function openBuilder() {
    if (!isEdit.value) return persistThen("draft", true);
    if (dirty.value || !builderId.value) await persistThen("draft");
    if (!dirty.value && !error.value && builderId.value)
      router.visit(adminUrl("/builder/" + builderId.value + "/edit"));
  }
  const searchBlocks = field("");
  const title = field("");
  const publishWhen = field("now");
  const publishMenuOpen = field(false);
  const publishMenuRoot = field<HTMLElement | null>(null);
  outside(publishMenuRoot, () => {
    publishMenuOpen.value = false;
  });
  const scheduleAt = field("");
  const sticky = field(false);
  const comments = field(true);
  const editingStarted = field(false);
  const pickerOpen = field(false);
  const imagePickerOpen = field(false);
  const imagePickerIndex = field<number | null>(null);
  const blockPickerOpen = field(false);
  const blockPickerSearch = field("");
  const outlineOpen = field(false);
  const listViewOpen = field(false);
  const moreOpen = field(false);
  const outlineRoot = field<HTMLElement | null>(null);
  const listViewRoot = field<HTMLElement | null>(null);
  const moreRoot = field<HTMLElement | null>(null);
  outside(outlineRoot, () => {
    outlineOpen.value = false;
  });
  outside(listViewRoot, () => {
    listViewOpen.value = false;
  });
  outside(moreRoot, () => {
    moreOpen.value = false;
  });
  const HISTORY_LIMIT = 50;
  const historyPast = field<string[]>([]);
  const historyFuture = field<string[]>([]);
  let applyingHistory = false;
  let historyHeld = false;
  let lastHistoryJson = "";
  const openSections = field({
    summary: true,
    categories: false,
    tags: false,
    featured: true,
    excerpt: false,
    discussion: false,
  });
  const openGroups = field<Record<string, boolean>>({
    Text: true,
    Media: false,
    Design: false,
    Layout: false,
    Widgets: false,
    Embeds: false,
  });
  const body = field<RichTextDocument>(emptyRichTextDocument());
  const classic = field(!isEdit.value && writing.editor === "Classic Editor");
  const classicText = derived({
    get: () => body.value.blocks.map(blockText).join("\n\n"),
    set: (text: string) => {
      body.value.blocks = [withClientId({ type: "paragraph", text })];
      markDirty();
    },
  });
  const formatPicker = field(false);
  const formatCategory = derived(() =>
    writing.format === "Video" ? "video" : writing.format === "Audio" ? "audio" : "image",
  );
  const formatMedia = derived(() => form.value.media.filter((item) => item.role === "post_format"));
  function applyFormatMedia(items: ContentMediaAssociation[]) {
    if (items.some((item) => !item.mime_type?.startsWith(formatCategory.value + "/"))) {
      toast.warning("Select " + formatCategory.value + " files only.");
      return;
    }
    const keep = form.value.media.filter(
      (item) => item.role !== "post_format" && !items.some((incoming) => incoming.id === item.id),
    );
    form.value.media = [...keep, ...items.map((item) => ({ ...item, role: "post_format" }))];
    formatPicker.value = false;
    markDirty();
  }
  const form = field({
    slug: "",
    excerpt: "",
    fields: {} as Record<string, unknown>,
    media: [] as ContentMediaAssociation[],
    terms: [] as ContentTermAssociation[],
  });
  const dirty = field(false);
  useUnsavedChanges(dirty);
  const featuredImage = derived(
    () => form.value.media.find((item) => item.role === "featured") ?? form.value.media[0] ?? null,
  );
  const selectedBlock = derived(() => body.value.blocks[activeBlock.value] ?? null);
  const permalinkTypeSegment = derived(() => {
    const type = selectedType.value || "post";
    return type === "page" ? "pages" : type === "post" ? "posts" : type;
  });
  const siteOrigin = derived(() => {
    const raw = page.props.cms?.site_url || "";
    try {
      if (!raw) return "https://your-site.com";
      const url = new URL(raw);
      return url.origin;
    } catch {
      const cleaned = raw.replace(/\/$/, "") || "https://your-site.com";
      return cleaned.startsWith("http") ? cleaned : `https://${cleaned}`;
    }
  });
  const permalinkPreview = derived(() => {
    const slug =
      slugify(form.value.slug) ||
      (!isEdit.value ? slugify(title.value) : "") ||
      `${selectedType.value || props.initialType || "item"}-slug`;
    return `${siteOrigin.value}/${permalinkTypeSegment.value}/${slug}`;
  });
  const publishOptions = derived<SelectOption[]>(() => {
    const options: SelectOption[] = [{ label: "Immediately", value: "now" }];
    if (writing.schedule !== false && canScheduleContent.value)
      options.push({ label: "Schedule…", value: "schedule" });
    return options;
  });
  const summaryStatus = derived(() => {
    if (!isEdit.value) return publishWhen.value === "schedule" && scheduleAt.value ? "scheduled" : "draft";

    const scheduledIso = publishWhen.value === "schedule" ? fromDateTimeLocalValue(scheduleAt.value) : null;
    const intendsSchedule = scheduledIso !== null && new Date(scheduledIso) > new Date();
    if (intendsSchedule && !["published", "archived", "scheduled"].includes(contentStatus.value))
      return "scheduled";

    return contentStatus.value;
  });
  const typeSingular = derived(() => {
    const match = types.value.find((type) => type.key === (selectedType.value || props.initialType));
    const fromType = match?.singular_label?.trim() || match?.name?.trim();
    if (fromType) return fromType;
    const key = selectedType.value || props.initialType || "post";
    return key ? key.charAt(0).toUpperCase() + key.slice(1) : "Post";
  });
  const typeSingularLower = derived(() => typeSingular.value.toLowerCase());
  const typeKeyForCopy = derived(() => selectedType.value || props.initialType || "post");
  const slugPlaceholder = derived(() => `${typeKeyForCopy.value}-slug`);
  const headerTitle = derived(() =>
    isEdit.value ? `Edit ${typeSingular.value}` : `Create ${typeSingular.value}`,
  );
  const headerSubtitle = derived(() =>
    isEdit.value
      ? `Update and publish this ${typeSingularLower.value}.`
      : `Write, design, and publish a new ${typeSingularLower.value} on your website.`,
  );
  const gridColumnsClass = derived(() => {
    if (leftOpen.value && rightOpen.value) return "xl:grid-cols-[272px_minmax(0,1fr)_352px]";
    if (leftOpen.value) return "xl:grid-cols-[272px_minmax(0,1fr)]";
    if (rightOpen.value) return "xl:grid-cols-[minmax(0,1fr)_352px]";
    return "xl:grid-cols-[minmax(0,1fr)]";
  });
  const defaultSave = derived(() =>
    isEdit.value || selectedType.value !== "post"
      ? "draft"
      : writing.status === "Pending review" || writing.review
        ? "review"
        : writing.status === "Published" && canPublishContent.value
          ? "publish"
          : "draft",
  );
  const saveLabel = derived(() =>
    isEdit.value
      ? "Save"
      : defaultSave.value === "review"
        ? "Submit for review"
        : defaultSave.value === "publish"
          ? "Publish post"
          : "Save Draft",
  );
  const primaryActionLabel = derived(() => {
    if (publishWhen.value === "schedule") return "Schedule";
    if (isEdit.value && contentStatus.value === "published") return "Update";
    return "Publish";
  });
  const backHref = derived(() =>
    isEdit.value && editingContentId.value
      ? adminUrl(`/content/${editingContentId.value}/edit`)
      : adminUrl(`/content/create?type=${encodeURIComponent(selectedType.value || props.initialType || "post")}`),
  );
  const canEnterFullscreen = derived(() => embedded.value);
  function openFullscreen() {
    const id = editingContentId.value || props.contentId;
    if (isEdit.value && id) {
      router.visit(adminUrl(`/content/${id}/edit?editor=1`));
      return;
    }
    const type = encodeURIComponent(selectedType.value || props.initialType || "post");
    router.visit(adminUrl(`/content/create?type=${type}&editor=1`));
  }
  const imagePickerSelected = derived(() => {
    const index = imagePickerIndex.value;
    const mediaId = index == null ? "" : (body.value.blocks[index]?.media_id ?? "");
    return mediaId ? [{ id: mediaId, role: "attachment", sort_order: 0 }] : [];
  });
  const canvasIsEmpty = derived(
    () =>
      !editingStarted.value &&
      body.value.blocks.every(
        (block) =>
          !block.text &&
          !(block.items ?? []).some(Boolean) &&
          !(block.cells ?? []).some(Boolean) &&
          !block.media_id &&
          block.type !== "columns" &&
          block.type !== "horizontal_rule",
      ),
  );
  const filteredMostUsed = derived(() =>
    mostUsed.filter((item) => item.label.toLowerCase().includes(searchBlocks.value.toLowerCase())),
  );
  const pickerBlocks = derived(() => {
    const query = blockPickerSearch.value.toLowerCase().trim();
    const items = [...mostUsed, ...catalog.filter((item) => !mostUsed.some((used) => used.id === item.id))];
    if (!query) return items;
    return items.filter((item) => item.label.toLowerCase().includes(query));
  });
  type InserterItem = { id: string; type: RichTextBlockType; label: string; icon: typeof FileText; group: string };
  const mostUsed: InserterItem[] = [
    { id: "paragraph", type: "paragraph", label: "Paragraph", icon: Type, group: "Text" },
    { id: "heading", type: "heading", label: "Heading", icon: Heading, group: "Text" },
    { id: "image", type: "image", label: "Image", icon: ImageIcon, group: "Media" },
    { id: "columns", type: "columns", label: "Columns", icon: Columns2, group: "Layout" },
    { id: "list", type: "bullet_list", label: "List", icon: List, group: "Text" },
    { id: "quote", type: "quote", label: "Quote", icon: Quote, group: "Text" },
  ];
  const catalog: InserterItem[] = [
    { id: "paragraph", type: "paragraph", label: "Paragraph", icon: Type, group: "Text" },
    { id: "heading", type: "heading", label: "Heading", icon: Heading, group: "Text" },
    { id: "list", type: "bullet_list", label: "List", icon: List, group: "Text" },
    { id: "ordered_list", type: "ordered_list", label: "Numbered list", icon: ListOrdered, group: "Text" },
    { id: "quote", type: "quote", label: "Quote", icon: Quote, group: "Text" },
    { id: "code", type: "code", label: "Code", icon: Code2, group: "Text" },
    { id: "preformatted", type: "code", label: "Preformatted", icon: SquareCode, group: "Text" },
    { id: "image", type: "image", label: "Image", icon: ImageIcon, group: "Media" },
    { id: "divider", type: "horizontal_rule", label: "Divider", icon: Columns2, group: "Design" },
    { id: "columns", type: "columns", label: "Columns", icon: Columns2, group: "Layout" },
  ];
  const groups = ["Text", "Media", "Design", "Layout", "Widgets", "Embeds"] as const;
  function visibleInGroup(group: string) {
    return catalog.filter(
      (item) => item.group === group && item.label.toLowerCase().includes(searchBlocks.value.toLowerCase()),
    );
  }
  function markDirty() {
    dirty.value = true;
    error.value = null;
  }
  function applyDefaults(fields: FieldDefinition[]) {
    const next: Record<string, unknown> = {};
    for (const field of fields) {
      if (field.default_value !== null && field.default_value !== undefined) next[field.key] = field.default_value;
      else if (field.data_type === "boolean") next[field.key] = false;
      else if (field.data_type === "json") next[field.key] = {};
      else next[field.key] = "";
    }
    form.value.fields = next;
  }
  async function loadTypeDetails(key: string, keepFieldValues = false) {
    if (!key) {
      definitions.value = [];
      return;
    }
    const type = await getContentType(key);
    definitions.value = type.fields ?? [];
    if (!keepFieldValues) applyDefaults(definitions.value);
  }
  observe(title, (value) => {
    // Create only: keep permalink in sync with the title until the author edits the slug.
    // Edit never auto-rewrites an existing slug — bookmarks and shared links must stay stable.
    if (!isEdit.value && !slugManual.value) {
      form.value.slug = slugify(value);
    }
    ensureHistory();
    markDirty();
  });
  observe(selectedType, async (key, previous) => {
    // Edit mode locks the content type; hydration must not wipe terms, media, or field values.
    if (isEdit.value) return;
    if (!key || key === previous) return;
    form.value.terms = [];
    form.value.media = [];
    await loadTypeDetails(key);
    markDirty();
  });
  observe(publishWhen, (value) => {
    if (value === "schedule") {
      openSections.value = { ...openSections.value, summary: true };
      if (!scheduleAt.value) {
        const next = new Date();
        next.setHours(next.getHours() + 1, 0, 0, 0);
        scheduleAt.value = toDateTimeLocalValue(next.toISOString());
      }
    }
    markDirty();
  });
  function currentUserAsAuthor(): DirectoryUser {
    return {
      id: currentUserId.value || "self",
      name: currentUserName.value,
      email: page.props.auth?.user?.email ?? "",
      is_active: true,
      email_verified_at: null,
      created_at: null,
      updated_at: null,
    };
  }
  function authorStub(author: ContentAuthor): DirectoryUser {
    return {
      id: author.id ?? "",
      name: author.name,
      email: "",
      is_active: true,
      email_verified_at: null,
      created_at: null,
      updated_at: null,
    };
  }
  function applyAuthorSelection(author: ContentAuthor | null | undefined) {
    if (!author?.id) return;
    if (!authors.value.some((user) => user.id === author.id)) {
      authors.value = [...authors.value, authorStub(author)].sort((a, b) => a.name.localeCompare(b.name));
    }
    selectedAuthorId.value = author.id;
  }
  async function loadAuthors(preferred?: ContentAuthor | null) {
    const self = currentUserAsAuthor();
    authorsLoading.value = true;

    if (!canViewUsers.value) {
      authors.value = [self];
      selectedAuthorId.value = self.id;
      applyAuthorSelection(preferred);
      authorsLoading.value = false;
      return;
    }

    try {
      const collected: DirectoryUser[] = [];
      let pageNumber = 1;
      let totalPages = 1;

      do {
        const result = await listUsers({
          status: "active",
          per_page: 100,
          page: pageNumber,
          sort: "name",
        });
        collected.push(...result.items);
        totalPages = Math.max(1, result.meta.total_pages || 1);
        pageNumber += 1;
      } while (pageNumber <= totalPages);

      const byId = new Map<string, DirectoryUser>();
      for (const user of collected) {
        if (user.is_active === false) continue;
        byId.set(user.id, user);
      }
      if (self.id && self.id !== "self" && !byId.has(self.id)) {
        byId.set(self.id, self);
      }

      const items = Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
      authors.value = items.length ? items : [self];
      selectedAuthorId.value =
        self.id !== "self" && byId.has(self.id) ? self.id : (authors.value[0]?.id ?? self.id);
    } catch {
      authors.value = [self];
      selectedAuthorId.value = self.id;
    } finally {
      applyAuthorSelection(preferred);
      authorsLoading.value = false;
    }
  }
  function bodyHasContent(doc: RichTextDocument): boolean {
    return doc.blocks.some(
      (block) =>
        !!block.text ||
        (block.items ?? []).some(Boolean) ||
        (block.cells ?? []).some(Boolean) ||
        !!block.media_id ||
        block.type === "columns" ||
        block.type === "horizontal_rule",
    );
  }
  function resetHistory() {
    historyPast.value = [];
    historyFuture.value = [];
    historyHeld = false;
    lastHistoryJson = historySnapshot();
  }
  async function hydrateFromItem(item: ContentItem) {
    syncPage(item);
    editingContentId.value = item.id;
    contentUpdatedAt.value = item.updated_at;
    contentStatus.value = item.status;
    selectedType.value = item.content_type;
    slugManual.value = true;

    await loadTypeDetails(item.content_type, true);
    const defaults: Record<string, unknown> = {};
    for (const field of definitions.value) {
      if (field.default_value !== null && field.default_value !== undefined)
        defaults[field.key] = field.default_value;
      else if (field.data_type === "boolean") defaults[field.key] = false;
      else if (field.data_type === "json") defaults[field.key] = {};
      else defaults[field.key] = "";
    }

    title.value = item.title;
    form.value = {
      slug: item.slug,
      excerpt: item.excerpt ?? "",
      fields: { ...defaults, ...(item.fields ?? {}) },
      media: item.media ?? [],
      terms: item.terms ?? [],
    };

    const doc = ensureRichTextDocument(item.body_document);
    body.value = { ...doc, blocks: doc.blocks.map((block) => withClientId(block)) };
    activeBlock.value = 0;
    editingStarted.value = bodyHasContent(body.value);

    if (item.status === "scheduled" && item.scheduled_publish_at) {
      scheduleAt.value = toDateTimeLocalValue(item.scheduled_publish_at);
      publishWhen.value = "schedule";
    } else {
      publishWhen.value = "now";
      scheduleAt.value = "";
    }

    await loadAuthors(item.author);

    // Watchers above fire after this tick; wait so hydration does not count as an edit.
    await afterRender();
    dirty.value = false;
    error.value = null;
    resetHistory();
  }
  async function loadForEdit() {
    if (!canViewContent.value || !editingContentId.value) {
      loadingTypes.value = false;
      return;
    }
    try {
      await hydrateFromItem(await getContent(editingContentId.value));
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 404) {
        loadFailed.value = "not_found";
      } else {
        loadFailed.value = "error";
        error.value =
          err instanceof ApiClientError ? err.message : `Unable to load this ${typeSingularLower.value}.`;
      }
    } finally {
      loadingTypes.value = false;
    }
  }
  mount(async () => {
    if (!isEdit.value && !title.value) {
      title.value = String(writing.title || "");
      if (writing.content)
        body.value.blocks = [withClientId({ type: "paragraph", text: String(writing.content) })];
    }
    lastHistoryJson = historySnapshot();
    window.addEventListener("keydown", onEditorKeydown);
    if (isEdit.value) {
      await loadForEdit();
      return;
    }
    if (!canCreateContent.value) {
      loadingTypes.value = false;
      return;
    }
    try {
      types.value = (await listContentTypes()).filter((t) => t.is_enabled);
      if (!selectedType.value && types.value.length) selectedType.value = types.value[0].key;
      if (selectedType.value) await loadTypeDetails(selectedType.value);
      await loadAuthors();
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to load content types.";
    } finally {
      loadingTypes.value = false;
    }
  });
  let autosaveTimer: ReturnType<typeof setTimeout> | undefined;
  observe(
    [body, title, form],
    () => {
      clearTimeout(autosaveTimer);
      if (!writing.autosave || !isEdit.value) return;
      autosaveTimer = setTimeout(async () => {
        if (
          !dirty.value ||
          saving.value ||
          contentStatus.value !== "draft" ||
          !canUpdateContent.value ||
          !title.value.trim()
        )
          return;
        const payload = savePayload();
        saving.value = true;
        try {
          const updated = await updateContent(editingContentId.value, {
            ...payload,
            expected_updated_at: contentUpdatedAt.value,
          });
          if (JSON.stringify(savePayload()) === JSON.stringify(payload)) dirty.value = false;
          applyServerItem(updated);
        } catch {
          toast.warning("Draft autosave failed. Changes are still in the editor.");
        } finally {
          saving.value = false;
        }
      }, 30000);
    },
    { deep: true },
  );
  cleanupEffect(() => {
    clearTimeout(autosaveTimer);
    window.removeEventListener("keydown", onEditorKeydown);
  });
  const canUndo = derived(() => historyPast.value.length > 0);
  const canRedo = derived(() => historyFuture.value.length > 0);
  const headingBlocks = derived(() =>
    body.value.blocks.map((block, index) => ({ block, index })).filter((item) => item.block.type === "heading"),
  );
  function historySnapshot(): string {
    return JSON.stringify({
      title: title.value,
      body: body.value,
      activeBlock: activeBlock.value,
      editingStarted: editingStarted.value,
    });
  }
  function ensureHistory() {
    if (applyingHistory || historyHeld) return;
    const json = historySnapshot();
    if (json === lastHistoryJson && historyPast.value.length > 0) {
      historyHeld = true;
      return;
    }
    historyPast.value.push(json);
    if (historyPast.value.length > HISTORY_LIMIT) historyPast.value.shift();
    lastHistoryJson = json;
    historyFuture.value = [];
    historyHeld = true;
  }
  function captureHistory() {
    historyHeld = false;
    ensureHistory();
  }
  function restoreHistory(json: string) {
    const parsed = JSON.parse(json) as {
      title: string;
      body: RichTextDocument;
      activeBlock: number;
      editingStarted: boolean;
    };
    applyingHistory = true;
    title.value = parsed.title;
    body.value = {
      format: "bhekor-richtext",
      version: 1,
      blocks: (parsed.body.blocks ?? []).map((block) => withClientId(block)),
    };
    activeBlock.value = Math.min(parsed.activeBlock, Math.max(0, body.value.blocks.length - 1));
    editingStarted.value = parsed.editingStarted;
    focusedBlock.value = null;
    lastHistoryJson = historySnapshot();
    applyingHistory = false;
  }
  function undo() {
    if (!historyPast.value.length) return;
    historyFuture.value.push(historySnapshot());
    const prev = historyPast.value.pop();
    if (!prev) return;
    restoreHistory(prev);
    historyHeld = false;
  }
  function redo() {
    if (!historyFuture.value.length) return;
    historyPast.value.push(historySnapshot());
    const next = historyFuture.value.pop();
    if (!next) return;
    restoreHistory(next);
    historyHeld = false;
  }
  function onEditorKeydown(event: KeyboardEvent) {
    const meta = event.metaKey || event.ctrlKey;
    if (!meta) return;
    if (event.key === "z" && !event.shiftKey) {
      event.preventDefault();
      undo();
      return;
    }
    if (event.key === "y" || (event.key === "z" && event.shiftKey)) {
      event.preventDefault();
      redo();
    }
  }
  function toggleInserter() {
    if (leftOpen.value && leftTab.value === "blocks") {
      leftOpen.value = false;
      return;
    }
    leftOpen.value = true;
    leftTab.value = "blocks";
  }
  function closeCanvasMenus() {
    outlineOpen.value = false;
    listViewOpen.value = false;
    moreOpen.value = false;
  }
  function toggleOutline() {
    const next = !outlineOpen.value;
    closeCanvasMenus();
    outlineOpen.value = next;
  }
  function toggleListView() {
    const next = !listViewOpen.value;
    closeCanvasMenus();
    listViewOpen.value = next;
  }
  function toggleMore() {
    const next = !moreOpen.value;
    closeCanvasMenus();
    moreOpen.value = next;
  }
  function blockName(block: RichTextBlock): string {
    if (block.type === "heading") return `Heading ${block.level ?? 2}`;
    return catalog.find((item) => item.type === block.type)?.label ?? block.type;
  }
  function blockPreview(block: RichTextBlock): string {
    if (block.type === "horizontal_rule") return "Divider";
    if (block.type === "image") return block.alt || (block.media_id ? "Image" : "No image selected");
    const text = blockText(block).replace(/\s+/g, " ").trim();
    return text ? text.slice(0, 52) : "Empty";
  }
  function blockIconFor(type: RichTextBlockType) {
    return catalog.find((item) => item.type === type)?.icon ?? Type;
  }
  function selectCanvasBlock(index: number) {
    closeCanvasMenus();
    focusBlockEditor(index);
  }
  function duplicateBlock(index: number) {
    const current = body.value.blocks[index];
    if (!current) return;
    captureHistory();
    const copy = withClientId({
      ...JSON.parse(JSON.stringify(current)),
      element_id: undefined,
      clientId: undefined,
    });
    const blocks = [...body.value.blocks];
    blocks.splice(index + 1, 0, copy);
    body.value = { ...body.value, blocks };
    activeBlock.value = index + 1;
    editingStarted.value = true;
    markDirty();
    focusBlockEditor(index + 1);
    closeCanvasMenus();
  }
  async function copyBlockText(index: number) {
    const current = body.value.blocks[index];
    if (!current) return;
    const text = blockText(current) || blockName(current);
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Block text copied.");
    } catch {
      error.value = "Unable to copy block text.";
      toast.error("Unable to copy block text.");
    }
    closeCanvasMenus();
  }
  const headingClass: Record<number, string> = {
    1: "text-[2.25rem] font-bold leading-[1.2]",
    2: "text-[1.875rem] font-bold leading-[1.25]",
    3: "text-[1.5rem] font-semibold leading-[1.3]",
    4: "text-[1.25rem] font-semibold leading-[1.35]",
    5: "text-[1.125rem] font-semibold leading-[1.4]",
    6: "text-[1rem] font-semibold uppercase tracking-wide leading-[1.5]",
  };
  function blockAlignClass(block: RichTextBlock): string {
    const align = block.align ?? (block.type === "image" ? "center" : "left");
    if (align === "center") return "text-center";
    if (align === "right") return "text-right";
    return "text-left";
  }
  function blockText(block: RichTextBlock): string {
    if (block.items?.length) return block.items.join("\n");
    if (block.cells?.length) return block.cells.filter(Boolean).join("\n") || block.cells[0] || "";
    return block.text ?? "";
  }
  function withClientId(block: RichTextBlock): RichTextBlock {
    return block.clientId ? block : { ...block, clientId: block.element_id ?? createElementId("blk") };
  }
  body.value = {
    ...body.value,
    blocks: body.value.blocks.map((block) => withClientId(block)),
  };
  function newBlock(type: RichTextBlockType, from?: RichTextBlock): RichTextBlock {
    const text = from ? blockText(from) : "";
    if (type === "heading")
      return withClientId({
        type,
        level: from?.level && from.level >= 1 && from.level <= 6 ? from.level : 2,
        text,
        align: from?.align ?? "left",
      });
    if (type === "bullet_list" || type === "ordered_list")
      return withClientId({ type, items: from?.items?.length ? [...from.items] : text ? text.split("\n") : [""] });
    if (type === "image")
      return withClientId({
        type,
        media_id: from?.media_id ?? "",
        alt: from?.alt ?? "",
        align: from?.align ?? "center",
        width: from?.width && from.width >= 25 && from.width <= 100 ? from.width : 100,
      });
    if (type === "horizontal_rule") return withClientId({ type });
    if (type === "columns") {
      const count = from?.count && from.count >= 2 ? from.count : 2;
      const cells = [...(from?.cells ?? (text ? [text] : []))];
      while (cells.length < count) cells.push("");
      return withClientId({ type, count, cells: cells.slice(0, count) });
    }
    if (type === "paragraph" || type === "quote" || type === "code")
      return withClientId({ type, text, align: from?.align ?? "left" });
    return withClientId({ type, text });
  }
  function moveBlock(from: number, to: number) {
    const blocks = [...body.value.blocks];
    if (from === to || from < 0 || to < 0 || from >= blocks.length || to >= blocks.length) return;
    captureHistory();
    const [item] = blocks.splice(from, 1);
    blocks.splice(to, 0, item);
    body.value = { ...body.value, blocks };
    activeBlock.value = to;
    focusedBlock.value = to;
    editingStarted.value = true;
    markDirty();
  }
  function moveBlockBy(index: number, delta: number) {
    moveBlock(index, index + delta);
  }
  function insertBeforeIndex(from: number, before: number) {
    if (from === before || from + 1 === before) return;
    const insert = from < before ? before - 1 : before;
    moveBlock(from, insert);
  }
  function onBlockDragStart(event: DragEvent, index: number) {
    draggingFrom.value = index;
    dropBefore.value = index;
    event.dataTransfer?.setData("text/plain", String(index));
    if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
    window.addEventListener("dragend", onBlockDragEnd, { once: true });
  }
  function onBlockDragOver(event: DragEvent, index: number) {
    if (draggingFrom.value === null) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    dropBefore.value = event.clientY < rect.top + rect.height / 2 ? index : index + 1;
  }
  function onBlockDrop(event: DragEvent) {
    event.preventDefault();
    const from = draggingFrom.value;
    const before = dropBefore.value;
    draggingFrom.value = null;
    dropBefore.value = null;
    if (from == null || before == null) return;
    insertBeforeIndex(from, before);
  }
  function onBlockDragEnd() {
    draggingFrom.value = null;
    dropBefore.value = null;
  }
  function addBlock(type: RichTextBlockType) {
    captureHistory();
    editingStarted.value = true;
    const blocks = [...body.value.blocks];
    const first = blocks[0];
    if (blocks.length === 1 && first?.type === "paragraph" && !first.text && type !== "paragraph") {
      blocks[0] = newBlock(type);
      activeBlock.value = 0;
    } else if (blocks.length === 1 && first?.type === "paragraph" && !first.text && type === "paragraph") {
      activeBlock.value = 0;
    } else {
      blocks.splice(activeBlock.value + 1, 0, newBlock(type));
      activeBlock.value = Math.min(activeBlock.value + 1, blocks.length - 1);
    }
    body.value = { ...body.value, blocks };
    markDirty();
    focusBlockEditor(activeBlock.value);
  }
  function focusBlockEditor(index: number) {
    focusedBlock.value = index;
    activeBlock.value = index;
    inspectorTab.value = "block";
    rightOpen.value = true;
    afterRender(() => {
      const root = document.querySelector(`[data-block-index="${index}"]`);
      const field = root?.querySelector<HTMLElement>("[data-block-field]");
      field?.focus();
    });
  }
  function onBlockFocus(index: number) {
    historyHeld = false;
    focusedBlock.value = index;
    activeBlock.value = index;
    inspectorTab.value = "block";
    rightOpen.value = true;
  }
  function onBlockBlur(event: FocusEvent, index: number) {
    const root = event.currentTarget as HTMLElement;
    const next = event.relatedTarget as Node | null;
    if (next && root.contains(next)) return;
    window.setTimeout(() => {
      if (focusedBlock.value !== index) return;
      if (root.contains(document.activeElement)) return;
      focusedBlock.value = null;
    }, 0);
  }
  function onCanvasPointerDown(event: PointerEvent) {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest("[data-block-index]")) return;
    focusedBlock.value = null;
  }
  function patchBlock(index: number, patch: Partial<RichTextBlock>) {
    ensureHistory();
    editingStarted.value = true;
    const blocks = [...body.value.blocks];
    blocks[index] = { ...blocks[index], ...patch };
    body.value = { ...body.value, blocks };
    markDirty();
  }
  function updateBlock(index: number, text: string) {
    if (body.value.blocks[index]?.type === "paragraph") {
      const shortcut = text.trim();
      if ((writing.patterns && shortcut === "/heading") || (writing.markdown && /^#{1,6} $/.test(text))) {
        transformBlock(index, "heading");
        patchBlock(index, { text: "", level: shortcut.startsWith("#") ? shortcut.length : 2 });
        return;
      }
      if ((writing.patterns && shortcut === "/list") || (writing.markdown && ["- ", "* "].includes(text))) {
        transformBlock(index, "bullet_list");
        patchBlock(index, { items: [""] });
        return;
      }
    }
    patchBlock(index, { text });
  }
  function transformBlock(index: number, type: RichTextBlockType) {
    const current = body.value.blocks[index];
    if (!current || current.type === type) return;
    captureHistory();
    editingStarted.value = true;
    const blocks = [...body.value.blocks];
    blocks[index] = { ...newBlock(type, current), clientId: current.clientId, element_id: current.element_id };
    body.value = { ...body.value, blocks };
    markDirty();
    focusBlockEditor(index);
  }
  function setHeadingLevel(index: number, level: number) {
    patchBlock(index, { level });
  }
  function setListType(index: number, type: "bullet_list" | "ordered_list") {
    const current = body.value.blocks[index];
    patchBlock(index, { type, items: current.items?.length ? current.items : [""] });
  }
  function setColumnCount(index: number, count: number) {
    const current = body.value.blocks[index];
    const cells = [...(current.cells ?? [""])];
    while (cells.length < count) cells.push("");
    patchBlock(index, { count, cells: cells.slice(0, count) });
  }
  function removeBlock(index: number) {
    captureHistory();
    editingStarted.value = true;
    const blocks = [...body.value.blocks];
    if (blocks.length <= 1) {
      body.value = {
        format: "bhekor-richtext",
        version: 1,
        blocks: emptyRichTextDocument().blocks.map((block) => withClientId(block)),
      };
      activeBlock.value = 0;
      focusedBlock.value = null;
      markDirty();
      return;
    }
    blocks.splice(index, 1);
    body.value = { ...body.value, blocks };
    activeBlock.value = Math.min(index, blocks.length - 1);
    focusedBlock.value = null;
    markDirty();
  }
  function openImagePicker(index: number) {
    imagePickerIndex.value = index;
    imagePickerOpen.value = true;
  }
  function onImageConfirm(items: ContentMediaAssociation[]) {
    const index = imagePickerIndex.value;
    const item = items[0];
    imagePickerOpen.value = false;
    imagePickerIndex.value = null;
    if (index == null || !item) return;
    const current = body.value.blocks[index];
    patchBlock(index, { media_id: item.id, alt: current?.alt || item.title || "" });
  }
  function updateListItem(index: number, itemIndex: number, value: string) {
    const current = body.value.blocks[index];
    const items = [...(current.items ?? [""])];
    items[itemIndex] = value;
    patchBlock(index, { items });
  }
  function focusListItem(blockIndex: number, itemIndex: number) {
    afterRender(() => {
      const el = document.querySelector<HTMLInputElement>(`[data-list-item="${blockIndex}-${itemIndex}"]`);
      el?.focus();
    });
  }
  function onListKeydown(event: KeyboardEvent, blockIndex: number, itemIndex: number) {
    const current = body.value.blocks[blockIndex];
    const items = [...(current.items ?? [""])];
    if (event.key === "Enter") {
      event.preventDefault();
      items.splice(itemIndex + 1, 0, "");
      patchBlock(blockIndex, { items });
      focusListItem(blockIndex, itemIndex + 1);
      return;
    }
    if (event.key === "Backspace" && items[itemIndex] === "" && items.length > 1) {
      event.preventDefault();
      items.splice(itemIndex, 1);
      patchBlock(blockIndex, { items });
      focusListItem(blockIndex, Math.max(0, itemIndex - 1));
    }
  }
  function updateColumnCell(index: number, cellIndex: number, value: string) {
    const current = body.value.blocks[index];
    const cells = [...(current.cells ?? [""])];
    cells[cellIndex] = value;
    patchBlock(index, { cells });
  }
  function onSlugInput(value: string | number) {
    slugManual.value = true;
    form.value.slug = slugifyInput(String(value ?? ""));
    markDirty();
  }
  function onSlugBlur() {
    form.value.slug = slugify(form.value.slug);
  }
  function resolvedSlug(): string {
    const fromField = slugify(form.value.slug);
    if (fromField) return fromField;
    // Create fallback when the slug field is still empty.
    if (!isEdit.value) return slugify(title.value);
    return form.value.slug;
  }
  function savePayload() {
    const authorId =
      selectedAuthorId.value && selectedAuthorId.value !== "self" ? selectedAuthorId.value : currentUserId.value;
    const slug = resolvedSlug();
    if (slug && form.value.slug !== slug) {
      form.value.slug = slug;
    }

    return {
      title: title.value,
      slug,
      excerpt:
        form.value.excerpt ||
        (!isEdit.value && selectedType.value === "post" && Number(writing.length) > 0
          ? body.value.blocks
              .map(blockText)
              .join(" ")
              .trim()
              .split(/\s+/)
              .slice(0, Number(writing.length))
              .join(" ") || null
          : null),
      ...(selectedType.value === "page" && pageRevision.value !== undefined
        ? { expected_revision: pageRevision.value }
        : {}),
      body: {
        format: body.value.format,
        version: body.value.version,
        blocks: body.value.blocks.map((block) => {
          const saved = { ...block };
          if (selectedType.value === "page") saved.element_id = block.element_id ?? block.clientId;
          delete saved.clientId;
          return saved;
        }),
      },
      ...(authorId ? { author: authorId } : {}),
      fields: form.value.fields,
      media: form.value.media.map((item, index) => ({
        id: item.id,
        role: item.role || "attachment",
        sort_order: index,
      })),
      terms: form.value.terms.map((item) => item.id),
    };
  }
  function applyServerItem(item: ContentItem) {
    syncPage(item);
    contentUpdatedAt.value = item.updated_at;
    contentStatus.value = item.status;
    applyAuthorSelection(item.author);
    emit("saved", item);
  }
  function syncServerItem(item: ContentItem) {
    contentUpdatedAt.value = item.updated_at;
    contentStatus.value = item.status;
    form.value = { ...form.value, fields: { ...form.value.fields, ...(item.fields ?? {}) } };
  }
  ctx.expose({ syncServerItem });
  observe(
    () => [title.value, form.value.slug, form.value.excerpt, selectedType.value] as const,
    ([nextTitle, slug, excerpt, type]) => {
      emit("meta", { title: nextTitle, slug, excerpt, type });
    },
    { immediate: true },
  );
  observe(dirty, (value) => emit("dirty-change", value));
  async function previewInNewWindow(id: string) {
    const win = window.open("about:blank", "_blank");
    const preview = await previewContent(id);
    if (win) {
      win.document.open();
      win.document.write(preview.html);
      win.document.close();
    }
  }
  async function persistThen(
    action: "draft" | "review" | "publish" | "schedule" | "preview",
    openCreatedPage = false,
  ) {
    if (saving.value || !canPersist.value) return;
    if (!isEdit.value && !selectedType.value) return;
    if (isEdit.value && !editingContentId.value) return;
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    const wasPublished = isEdit.value && contentStatus.value === "published";
    let savedChanges = false;
    try {
      let id = editingContentId.value;
      let createdItem: ContentItem | null = null;

      if (isEdit.value) {
        // Always save on explicit draft; otherwise only when there are unsaved changes.
        if (action === "draft" || dirty.value) {
          const payload = savePayload();
          const updated = await updateContent(id, {
            ...payload,
            expected_updated_at: contentUpdatedAt.value,
          });
          dirty.value = JSON.stringify(savePayload()) !== JSON.stringify(payload);
          applyServerItem(updated);
          if (dirty.value) return;
          savedChanges = true;
        }
      } else {
        const created = await createContent({
          content_type: selectedType.value,
          ...savePayload(),
          ...(props.createExtras ?? {}),
        });
        dirty.value = false;
        id = created.id;
        createdItem = created;
        savedChanges = true;
      }

      if (action === "review") {
        const reviewed = await submitContentForReview(id);
        if (isEdit.value) applyServerItem(reviewed);
        else createdItem = reviewed;
        toast.success("Submitted for review.");
      }
      if (action === "publish") {
        if (!canPublishContent.value) throw new Error("You do not have permission to publish content.");
        if (!wasPublished) {
          const published = await publishContent(id);
          if (isEdit.value) applyServerItem(published);
        }
      }
      if (action === "schedule") {
        if (!canScheduleContent.value) throw new Error("You do not have permission to schedule content.");
        const scheduledIso = fromDateTimeLocalValue(scheduleAt.value);
        if (!scheduledIso || new Date(scheduledIso) <= new Date()) {
          const message = "Choose a future publication time.";
          error.value = message;
          toast.warning(message);
          return;
        }
        const scheduled = await scheduleContent(id, scheduledIso);
        if (isEdit.value) applyServerItem(scheduled);
      }
      if (action === "preview") {
        await previewInNewWindow(id);
      } else {
        if (action === "draft") {
          toast.success(isEdit.value ? "Draft saved." : "Draft created.");
        } else if (action === "publish") {
          if (isEdit.value && wasPublished) {
            if (savedChanges) toast.success("Changes saved.");
            else toast.info(`This ${typeSingularLower.value} is already published.`);
          } else {
            toast.success(`${typeSingular.value} published.`);
          }
        } else if (action === "schedule") {
          toast.success(`${typeSingular.value} scheduled for publication.`);
        }
        if (!isEdit.value) {
          if (createdItem) emit("created", createdItem);
          if (
            openCreatedPage &&
            createdItem?.builder_document_id &&
            createdItem.editor_compatibility?.visual.available
          ) {
            router.visit(adminUrl("/builder/" + createdItem.builder_document_id + "/edit"));
            return;
          }
          if (openCreatedPage) toast.info("Page Builder is unavailable for this draft. Opening the page editor.");
          // Embedded create lands on the AppLayout edit workspace; fullscreen stays fullscreen.
          router.visit(adminUrl(embedded.value ? `/content/${id}/edit` : `/content/${id}/edit?editor=1`));
        }
      }
    } catch (err) {
      const fallback =
        action === "publish"
          ? `Unable to publish this ${typeSingularLower.value}.`
          : action === "schedule"
            ? `Unable to schedule this ${typeSingularLower.value}.`
            : action === "preview"
              ? `Unable to preview this ${typeSingularLower.value}.`
              : isEdit.value
                ? "Unable to save draft."
                : "Unable to create draft.";
      if (err instanceof ApiClientError) {
        fieldErrors.value = apiFieldErrorsToMap(err);
        error.value = err.message;
      } else error.value = err instanceof Error ? err.message : fallback;
      notifyApiError(err, { fallback, dedupeKey: `content-editor-${action}` });
    } finally {
      saving.value = false;
    }
  }
  function insertPattern(name: string) {
    captureHistory();
    title.value = title.value || name;
    body.value = {
      format: "bhekor-richtext",
      version: 1,
      blocks: [
        withClientId({ type: "heading", level: 2, text: name, align: "left" }),
        withClientId({ type: "paragraph", text: "Start writing your content here.", align: "left" }),
      ],
    };
    activeBlock.value = 1;
    editingStarted.value = true;
    markDirty();
    leftTab.value = "blocks";
  }
  function toggleSection(name: keyof typeof openSections.value) {
    openSections.value = { ...openSections.value, [name]: !openSections.value[name] };
  }
  function toggleGroup(group: string) {
    openGroups.value = { ...openGroups.value, [group]: !openGroups.value[group] };
  }
  function onFeaturedConfirm(items: ContentMediaAssociation[]) {
    const next = items.map((item, index) => ({
      ...item,
      role: index === 0 ? "featured" : item.role || "attachment",
    }));
    form.value.media = next;
    pickerOpen.value = false;
    markDirty();
  }
  function removeFeaturedImage() {
    form.value.media = form.value.media.filter((item) => item.role !== "featured");
    markDirty();
  }
  function revealSummary() {
    inspectorTab.value = "post";
    rightOpen.value = true;
    openSections.value = { ...openSections.value, summary: true };
  }
  function publishAction() {
    if (publishWhen.value === "schedule") {
      if (!canScheduleContent.value) {
        const message = "You do not have permission to schedule content.";
        error.value = message;
        toast.error(message);
        return;
      }
      const scheduledIso = fromDateTimeLocalValue(scheduleAt.value);
      if (!scheduledIso || new Date(scheduledIso) <= new Date()) {
        revealSummary();
        const message = "Choose a future publication time in Summary.";
        error.value = message;
        toast.warning(message);
        return;
      }
      persistThen("schedule");
      return;
    }
    persistThen("publish");
  }
  function onPublishWhenChange(value: string) {
    publishWhen.value = value === "schedule" ? "schedule" : "now";
  }
  function onAuthorChange(value: string) {
    selectedAuthorId.value = value;
    markDirty();
  }
  function toggleSticky() {
    sticky.value = !sticky.value;
    markDirty();
  }
  function toggleComments() {
    comments.value = !comments.value;
    markDirty();
  }
  async function copyPermalink() {
    try {
      await navigator.clipboard.writeText(permalinkPreview.value);
      toast.success("Permalink copied.");
    } catch {
      error.value = "Unable to copy permalink.";
      toast.error("Unable to copy permalink.");
    }
  }
  function openBlockPicker() {
    blockPickerSearch.value = "";
    blockPickerOpen.value = true;
  }
  function pickBlockFromPicker(type: RichTextBlockType) {
    blockPickerOpen.value = false;
    addBlock(type);
  }
  const vFitParagraph = {
    mounted(el: HTMLTextAreaElement) {
      if (CSS.supports("field-sizing", "content")) return;
      fitParagraph(el);
      let width = el.clientWidth;
      const observer = new ResizeObserver(() => {
        if (width === el.clientWidth) return;
        width = el.clientWidth;
        fitParagraph(el);
      });
      observer.observe(el);
      paragraphObservers.set(el, observer);
    },
    updated(el: HTMLTextAreaElement, binding: { value: string; oldValue: string | null }) {
      if (binding.value !== binding.oldValue && paragraphObservers.has(el)) fitParagraph(el);
    },
    unmounted(el: HTMLTextAreaElement) {
      paragraphObservers.get(el)?.disconnect();
      paragraphObservers.delete(el);
    },
  };
  const paragraphObservers = new WeakMap<HTMLTextAreaElement, ResizeObserver>();
  function fitParagraph(el: HTMLTextAreaElement) {
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
  }
  function onParagraphKeydown(event: KeyboardEvent, index: number) {
    const text = body.value.blocks[index]?.text ?? "";
    if (event.key === "/" && text.length === 0) {
      event.preventDefault();
      openBlockPicker();
    }
  }
  const bindings = {
    props,
    emit,
    embedded,
    isEdit,
    modKeyLabel,
    page,
    writing,
    termChoices,
    suggestions,
    canViewBuilder,
    canCreateContent,
    canViewContent,
    canUpdateContent,
    canPublishContent,
    canScheduleContent,
    canViewUsers,
    canAccess,
    canPersist,
    accessDeniedMessage,
    currentUserId,
    currentUserName,
    authors,
    authorsLoading,
    selectedAuthorId,
    selectedAuthor,
    selectedAuthorName,
    selectedAuthorInitials,
    authorOptions,
    types,
    selectedType,
    definitions,
    loadingTypes,
    loadFailed,
    editingContentId,
    contentUpdatedAt,
    contentStatus,
    saving,
    error,
    fieldErrors,
    slugManual,
    leftTab,
    inspectorTab,
    leftOpen,
    rightOpen,
    activeBlock,
    focusedBlock,
    draggingFrom,
    dropBefore,
    pageRevision,
    builderId,
    visualAvailable,
    protectedWidgets,
    searchBlocks,
    title,
    publishWhen,
    publishMenuOpen,
    publishMenuRoot,
    scheduleAt,
    sticky,
    comments,
    editingStarted,
    pickerOpen,
    imagePickerOpen,
    imagePickerIndex,
    blockPickerOpen,
    blockPickerSearch,
    outlineOpen,
    listViewOpen,
    moreOpen,
    outlineRoot,
    listViewRoot,
    moreRoot,
    HISTORY_LIMIT,
    historyPast,
    historyFuture,
    applyingHistory,
    historyHeld,
    lastHistoryJson,
    openSections,
    openGroups,
    body,
    classic,
    classicText,
    formatPicker,
    formatCategory,
    formatMedia,
    form,
    dirty,
    featuredImage,
    selectedBlock,
    permalinkTypeSegment,
    siteOrigin,
    permalinkPreview,
    publishOptions,
    summaryStatus,
    typeSingular,
    typeSingularLower,
    typeKeyForCopy,
    slugPlaceholder,
    headerTitle,
    headerSubtitle,
    gridColumnsClass,
    defaultSave,
    saveLabel,
    primaryActionLabel,
    backHref,
    canEnterFullscreen,
    imagePickerSelected,
    canvasIsEmpty,
    filteredMostUsed,
    pickerBlocks,
    mostUsed,
    catalog,
    groups,
    autosaveTimer,
    canUndo,
    canRedo,
    headingBlocks,
    headingClass,
    vFitParagraph,
    paragraphObservers,
  };
  return ($slots) => {
    const {
      props,
      emit,
      embedded,
      isEdit,
      modKeyLabel,
      page,
      writing,
      termChoices,
      suggestions,
      canViewBuilder,
      canCreateContent,
      canViewContent,
      canUpdateContent,
      canPublishContent,
      canScheduleContent,
      canViewUsers,
      canAccess,
      canPersist,
      accessDeniedMessage,
      currentUserId,
      currentUserName,
      authors,
      authorsLoading,
      selectedAuthorId,
      selectedAuthor,
      selectedAuthorName,
      selectedAuthorInitials,
      authorOptions,
      types,
      selectedType,
      definitions,
      loadingTypes,
      loadFailed,
      editingContentId,
      contentUpdatedAt,
      contentStatus,
      saving,
      error,
      fieldErrors,
      slugManual,
      leftTab,
      inspectorTab,
      leftOpen,
      rightOpen,
      activeBlock,
      focusedBlock,
      draggingFrom,
      dropBefore,
      pageRevision,
      builderId,
      visualAvailable,
      protectedWidgets,
      searchBlocks,
      title,
      publishWhen,
      publishMenuOpen,
      publishMenuRoot,
      scheduleAt,
      sticky,
      comments,
      editingStarted,
      pickerOpen,
      imagePickerOpen,
      imagePickerIndex,
      blockPickerOpen,
      blockPickerSearch,
      outlineOpen,
      listViewOpen,
      moreOpen,
      outlineRoot,
      listViewRoot,
      moreRoot,
      HISTORY_LIMIT,
      historyPast,
      historyFuture,
      applyingHistory,
      historyHeld,
      lastHistoryJson,
      openSections,
      openGroups,
      body,
      classic,
      classicText,
      formatPicker,
      formatCategory,
      formatMedia,
      form,
      dirty,
      featuredImage,
      selectedBlock,
      permalinkTypeSegment,
      siteOrigin,
      permalinkPreview,
      publishOptions,
      summaryStatus,
      typeSingular,
      typeSingularLower,
      typeKeyForCopy,
      slugPlaceholder,
      headerTitle,
      headerSubtitle,
      gridColumnsClass,
      defaultSave,
      saveLabel,
      primaryActionLabel,
      backHref,
      canEnterFullscreen,
      imagePickerSelected,
      canvasIsEmpty,
      filteredMostUsed,
      pickerBlocks,
      mostUsed,
      catalog,
      groups,
      autosaveTimer,
      canUndo,
      canRedo,
      headingBlocks,
      headingClass,
      vFitParagraph,
      paragraphObservers,
    } = viewValues(bindings);
    const { mode, initialType, contentId, variant, createExtras } = props;
    return (
      <>
        {!embedded ? <Head title={headerTitle} /> : null}
        <Dynamic as={embedded ? "div" : EditorLayout}>
          <div
            className={cx(
              embedded
                ? "flex min-h-[720px] flex-col overflow-hidden rounded-[13px] border border-[#e5e2ed] bg-[#F3F0FA] text-[#1B1730] xl:h-[min(78vh,900px)]"
                : "flex h-svh flex-col overflow-hidden bg-[#F3F0FA] text-[#1B1730]",
            )}
          >
            <header
              className={cx(
                "flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#E8E4F0] bg-[#F7F5FC] px-4 md:px-6",
                cx(embedded ? "py-2.5" : "py-3.5"),
              )}
            >
              {!embedded ? (
                <div className="flex items-center gap-3.5">
                  <Link
                    href={backHref}
                    className="grid size-10 place-items-center rounded-xl text-[#2B2740] hover:bg-white"
                    aria-label={`Back to ${typeSingularLower} workspace`}
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M15 18l-6-6 6-6" />
                    </svg>
                  </Link>
                  <span className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#EFE6FF] text-[#7C3AED]">
                    <FileText className="size-[22px]" />
                  </span>
                  <div>
                    <h1 className="text-[22px] font-extrabold leading-none tracking-[-0.03em] text-[#1B1730]">
                      {headerTitle}
                    </h1>
                    <p className="mt-1.5 text-[13px] text-[#6F6A80]">{headerSubtitle}</p>
                  </div>
                </div>
              ) : (
                <p className="text-[13px] font-semibold text-[#6F6A80]">Editor</p>
              )}
              <div className={cx("flex items-center gap-2", cx(embedded ? "ml-auto" : ""))}>
                {canEnterFullscreen ? (
                  <button
                    type="button"
                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#E4DFEE] bg-white px-4 text-[13px] font-semibold text-[#2B2740] hover:bg-[#FAF8FF]"
                    aria-label="Open fullscreen editor"
                    onClick={openFullscreen}
                  >
                    <Maximize2 className="size-4 text-[#6F6A80]" />
                    {" Fullscreen "}
                  </button>
                ) : null}
                {selectedType === "page" && canViewBuilder && (!isEdit || visualAvailable) ? (
                  <button
                    type="button"
                    className="rounded-xl border border-violet-200 px-3 py-2 text-sm font-semibold text-violet-700"
                    disabled={saving || !canPersist}
                    onClick={openBuilder}
                  >
                    {dirty || !builderId ? "Save and open Page Builder" : "Edit with Page Builder"}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#E4DFEE] bg-white px-4 text-[13px] font-semibold text-[#2B2740] hover:bg-[#FAF8FF]"
                  disabled={saving || !canPersist}
                  onClick={($event: any) => {
                    persistThen(defaultSave);
                  }}
                >
                  <FileText className="size-4 text-[#6F6A80]" /> {saveLabel}
                </button>
                <button
                  type="button"
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#E4DFEE] bg-white px-4 text-[13px] font-semibold text-[#2B2740] hover:bg-[#FAF8FF]"
                  disabled={saving}
                  onClick={($event: any) => {
                    persistThen("preview");
                  }}
                >
                  <svg
                    className="size-4 text-[#6F6A80]"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                  {" Preview "}
                </button>
                <div ref={scopeRef(bindings.publishMenuRoot)} className="relative">
                  <div className="flex h-10 overflow-hidden rounded-[10px] border border-[#5A20C2] bg-gradient-to-b from-[#8B5CF6] to-[#6828DA]">
                    <button
                      type="button"
                      className="inline-flex items-center px-5 text-[13px] font-semibold text-white hover:bg-white/10 disabled:opacity-60"
                      disabled={saving}
                      onClick={publishAction}
                    >
                      {primaryActionLabel}
                    </button>
                    <button
                      type="button"
                      className={cx(
                        "inline-flex w-10 items-center justify-center border-l border-white/25 text-white hover:bg-white/10",
                        cx(publishMenuOpen ? "bg-white/10" : ""),
                      )}
                      aria-label="Publish options"
                      aria-expanded={publishMenuOpen}
                      onClick={($event: any) => {
                        $event.stopPropagation();
                        bindings.publishMenuOpen.value = !publishMenuOpen;
                      }}
                    >
                      <ChevronDown
                        className={cx("size-4 transition-transform", cx(publishMenuOpen ? "rotate-180" : ""))}
                      />
                    </button>
                  </div>
                  {publishMenuOpen ? (
                    <div className="absolute right-0 z-50 mt-1.5 w-52 overflow-hidden rounded-xl border border-[#E8E4F0] bg-white py-1 shadow-[0_10px_28px_rgba(40,24,80,0.14)]">
                      <button
                        type="button"
                        className={cx(
                          "flex w-full px-3 py-2 text-left text-[13px] text-[#1B1730] hover:bg-[#F6F3FB]",
                          cx(publishWhen === "now" ? "font-semibold text-[#7C3AED]" : ""),
                        )}
                        onClick={($event: any) => {
                          bindings.publishWhen.value = "now";
                          bindings.publishMenuOpen.value = false;
                        }}
                      >
                        {" Publish immediately "}
                      </button>
                      <button
                        type="button"
                        className={cx(
                          "flex w-full px-3 py-2 text-left text-[13px] text-[#1B1730] hover:bg-[#F6F3FB]",
                          cx(publishWhen === "schedule" ? "font-semibold text-[#7C3AED]" : ""),
                        )}
                        onClick={($event: any) => {
                          bindings.publishWhen.value = "schedule";
                          bindings.publishMenuOpen.value = false;
                        }}
                      >
                        {" Schedule… "}
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            </header>
            {error ? (
              <p className="mx-4 mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            ) : null}
            {!canAccess ? (
              <div className="m-6 rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
                {accessDeniedMessage}
              </div>
            ) : loadingTypes ? (
              <CreatePostSkeleton />
            ) : loadFailed === "not_found" ? (
              <div className="m-6 rounded-xl border border-[#E8E4F0] bg-white p-6 text-sm text-[#3A3550]">
                {" This "}
                {typeSingularLower}
                {" could not be found. It may have been deleted. "}
              </div>
            ) : loadFailed === "error" ? (
              <div className="m-6 rounded-xl border border-[#E8E4F0] bg-white p-6 text-sm text-[#3A3550]">
                {" Unable to load this "}
                {typeSingularLower}
                {". Try reloading the page. "}
              </div>
            ) : (
              <div
                className={cx(
                  "grid min-h-0 flex-1 grid-cols-1 overflow-hidden",
                  cx([gridColumnsClass, embedded ? "max-xl:overflow-y-auto" : ""]),
                )}
              >
                {leftOpen ? (
                  <aside
                    className={cx(
                      "order-2 flex min-h-0 flex-col overflow-hidden border-b border-[#EDEAF3] bg-white xl:order-1 xl:border-b-0 xl:border-r",
                      cx(embedded ? "max-xl:h-[420px]" : ""),
                    )}
                  >
                    <div className="flex h-[52px] shrink-0 items-center gap-1 border-b border-[#EDEAF3] px-3">
                      {each(
                        [
                          { id: "blocks", label: "Blocks" },
                          { id: "patterns", label: "Patterns" },
                          { id: "media", label: "Media" },
                        ],
                        (item, __index) => (
                          <button
                            key={item.id}
                            className={cx(
                              "h-8 rounded-lg px-3 text-[13px] font-semibold",
                              cx(
                                leftTab === item.id
                                  ? "bg-[#7C3AED] text-white"
                                  : "text-[#6B657C] hover:bg-[#F6F3FB]",
                              ),
                            )}
                            onClick={($event: any) => {
                              bindings.leftTab.value = item.id as typeof leftTab;
                            }}
                          >
                            {item.label}
                          </button>
                        ),
                      )}
                      <button
                        className="ml-auto grid size-8 place-items-center rounded-md text-[#655F76] hover:bg-[#F6F3FB]"
                        aria-label="Close inserter"
                        onClick={($event: any) => {
                          bindings.leftOpen.value = false;
                        }}
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                    <div className="editor-pane-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-16 pt-3">
                      {leftTab === "blocks" ? (
                        <>
                          <label className="relative block">
                            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-[#757575]" />
                            <input
                              value={searchBlocks ?? ""}
                              onChange={($event: any) => {
                                bindings.searchBlocks.value = $event.target.value;
                              }}
                              className="h-9 w-full rounded-[2px] border-0 bg-[#f0f0f0] pl-8 pr-8 text-[13px] text-[#1e1e1e] outline-none ring-0 placeholder:text-[#757575] focus:bg-white focus:shadow-[0_0_0_1px_#7C3AED]"
                              placeholder="Search"
                            />
                            <button
                              type="button"
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#757575] hover:text-[#1e1e1e]"
                              aria-label="Clear search"
                              onClick={($event: any) => {
                                bindings.searchBlocks.value = "";
                              }}
                            >
                              <X className="size-3.5" />
                            </button>
                          </label>
                          <h3 className="mb-1 mt-5 px-1 text-[11px] font-medium uppercase tracking-[0.04em] text-[#1e1e1e]">
                            Most used
                          </h3>
                          <div className="grid grid-cols-3">
                            {each(filteredMostUsed, (block, __index) => (
                              <button
                                key={block.id}
                                className="group flex h-[88px] flex-col items-center justify-center gap-2 rounded-[2px] text-[12px] text-[#1e1e1e] hover:bg-[#f0f0f0] hover:text-[#7C3AED]"
                                onClick={($event: any) => {
                                  addBlock(block.type);
                                }}
                              >
                                <Dynamic
                                  as={block.icon}
                                  className="size-6 stroke-[1.5] text-[#1e1e1e] group-hover:text-[#7C3AED]"
                                />{" "}
                                {block.label}
                              </button>
                            ))}
                          </div>
                          {each(groups, (group, __index) => (
                            <Fragment key={group}>
                              <button
                                type="button"
                                className="mt-2 flex h-9 w-full items-center justify-between px-1 text-left text-[13px] font-medium text-[#1e1e1e] hover:text-[#7C3AED]"
                                onClick={($event: any) => {
                                  toggleGroup(group);
                                }}
                              >
                                {group}{" "}
                                <ChevronDown
                                  className={cx(
                                    "size-4 text-[#1e1e1e] transition",
                                    cx(openGroups[group] ? "rotate-180" : ""),
                                  )}
                                />
                              </button>
                              {openGroups[group] ? (
                                <div className="pb-1">
                                  {visibleInGroup(group).length ? (
                                    <div className="grid grid-cols-3">
                                      {each(visibleInGroup(group), (block, __index) => (
                                        <button
                                          key={block.id}
                                          className="group flex h-[88px] flex-col items-center justify-center gap-2 rounded-[2px] text-[12px] text-[#1e1e1e] hover:bg-[#f0f0f0] hover:text-[#7C3AED]"
                                          onClick={($event: any) => {
                                            addBlock(block.type);
                                          }}
                                        >
                                          <Dynamic
                                            as={block.icon}
                                            className="size-6 stroke-[1.5] text-[#1e1e1e] group-hover:text-[#7C3AED]"
                                          />{" "}
                                          {block.label}
                                        </button>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="px-1 py-3 text-[12px] text-[#757575]">No blocks found.</p>
                                  )}
                                </div>
                              ) : null}
                            </Fragment>
                          ))}
                        </>
                      ) : leftTab === "patterns" ? (
                        <>
                          <h3 className="mb-2 px-1 text-[11px] font-medium uppercase tracking-[0.04em] text-[#1e1e1e]">
                            Starter patterns
                          </h3>
                          {each(
                            ["Hero with intro", "Two column story", "Quote highlight", "Call to action"],
                            (pattern, __index) => (
                              <button
                                key={pattern}
                                className="mb-1 w-full rounded-[2px] p-2 text-left text-[13px] text-[#1e1e1e] hover:bg-[#f0f0f0]"
                                onClick={($event: any) => {
                                  insertPattern(pattern);
                                }}
                              >
                                <span className="mb-2 block h-16 rounded-[2px] bg-[#f0f0f0]" /> {pattern}
                              </button>
                            ),
                          )}
                        </>
                      ) : (
                        <>
                          <h3 className="mb-2 text-[13px] font-bold">Media Library</h3>
                          <p className="text-xs leading-5 text-[#6F6A80]">
                            Choose images from the Featured Image panel or insert an Image block.
                          </p>
                          <button
                            type="button"
                            className="mt-3 h-9 w-full rounded-xl border border-[#E4DFEE] text-[13px] font-semibold hover:bg-[#F8F5FF]"
                            onClick={($event: any) => {
                              bindings.pickerOpen.value = true;
                            }}
                          >
                            {" Open Featured Image "}
                          </button>
                        </>
                      )}
                    </div>
                  </aside>
                ) : null}
                <main
                  className={cx(
                    "order-1 flex min-h-0 flex-col overflow-hidden bg-white xl:order-2",
                    cx(embedded ? "max-xl:min-h-[560px]" : ""),
                  )}
                >
                  <div className="flex h-[52px] shrink-0 items-center gap-1 border-b border-[#EDEAF3] px-3">
                    <button
                      type="button"
                      className={cx(
                        "grid size-8 place-items-center rounded-lg shadow-sm",
                        cx(
                          leftOpen && leftTab === "blocks"
                            ? "bg-[#7C3AED] text-white"
                            : "bg-[#F3EDFF] text-[#7C3AED] hover:bg-[#EDE4FF]",
                        ),
                      )}
                      aria-pressed={leftOpen && leftTab === "blocks"}
                      aria-label="Add block"
                      onClick={toggleInserter}
                    >
                      <Plus className="size-4" />
                    </button>
                    <button
                      type="button"
                      className="grid size-8 place-items-center rounded-md text-[#655F76] hover:bg-[#F6F3FB] disabled:opacity-30"
                      aria-label="Undo"
                      disabled={!canUndo}
                      onClick={undo}
                    >
                      <Undo2 className="size-4" />
                    </button>
                    <button
                      type="button"
                      className="grid size-8 place-items-center rounded-md text-[#655F76] hover:bg-[#F6F3FB] disabled:opacity-30"
                      aria-label="Redo"
                      disabled={!canRedo}
                      onClick={redo}
                    >
                      <Redo2 className="size-4" />
                    </button>
                    <span className="mx-1 h-5 w-px bg-[#E7E3EE]" />
                    <div ref={scopeRef(bindings.outlineRoot)} className="relative">
                      <button
                        type="button"
                        className={cx(
                          "grid size-8 place-items-center rounded-md hover:bg-[#F6F3FB]",
                          cx(outlineOpen ? "bg-[#F3EDFF] text-[#7C3AED]" : "text-[#655F76]"),
                        )}
                        aria-label="Document outline"
                        aria-expanded={outlineOpen}
                        onClick={toggleOutline}
                      >
                        <ListTree className="size-4" />
                      </button>
                      {outlineOpen ? (
                        <div className="absolute left-0 top-[calc(100%+8px)] z-30 w-[280px] overflow-hidden rounded-xl bg-white py-2 shadow-[0_0_0_1px_rgba(15,15,15,0.08),0_16px_40px_rgba(15,15,15,0.16)]">
                          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#655F76]">
                            Document outline
                          </p>
                          {!headingBlocks.length ? (
                            <p className="px-3 py-2 text-[13px] text-[#6F6A80]">
                              No headings yet. Add a heading to build an outline.
                            </p>
                          ) : null}
                          {each(headingBlocks, (item, __index) => (
                            <button
                              key={item.block.clientId || item.index}
                              type="button"
                              className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-[#1B1730] hover:bg-[#F6F3FB]"
                              onClick={($event: any) => {
                                selectCanvasBlock(item.index);
                              }}
                            >
                              <span className="w-8 shrink-0 text-[11px] font-semibold text-[#655F76]">
                                H{item.block.level ?? 2}
                              </span>
                              <span className="min-w-0 truncate">{blockPreview(item.block)}</span>
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    <div ref={scopeRef(bindings.listViewRoot)} className="relative ml-auto">
                      <button
                        type="button"
                        className={cx(
                          "inline-flex h-8 items-center gap-2 rounded-lg px-2 text-[13px] font-medium hover:bg-[#F6F3FB]",
                          cx(listViewOpen ? "bg-[#F3EDFF] text-[#7C3AED]" : "text-[#5B566C]"),
                        )}
                        aria-expanded={listViewOpen}
                        onClick={toggleListView}
                      >
                        <List className="size-4" />
                        {" List View "}
                      </button>
                      {listViewOpen ? (
                        <div className="absolute right-0 top-[calc(100%+8px)] z-30 w-[320px] overflow-hidden rounded-xl bg-white py-2 shadow-[0_0_0_1px_rgba(15,15,15,0.08),0_16px_40px_rgba(15,15,15,0.16)]">
                          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#655F76]">
                            List view
                          </p>
                          <div className="max-h-[360px] overflow-y-auto">
                            {each(body.blocks, (block, index) => (
                              <div key={block.clientId || index} className="flex items-center gap-1 px-1">
                                <button
                                  type="button"
                                  className={cx(
                                    "flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-[#F6F3FB]",
                                    cx(activeBlock === index ? "bg-[#F3EDFF]" : ""),
                                  )}
                                  onClick={($event: any) => {
                                    selectCanvasBlock(index);
                                  }}
                                >
                                  <Dynamic
                                    as={blockIconFor(block.type)}
                                    className="size-4 shrink-0 stroke-[1.6] text-[#6D28D9]"
                                  />
                                  <span className="min-w-0">
                                    <span className="block truncate text-[13px] font-medium text-[#1B1730]">
                                      {blockName(block)}
                                    </span>
                                    <span className="block truncate text-[11px] text-[#655F76]">
                                      {blockPreview(block)}
                                    </span>
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  className="grid size-7 place-items-center rounded-md text-[#655F76] hover:bg-[#F6F3FB] disabled:opacity-30"
                                  aria-label="Move up"
                                  disabled={index === 0}
                                  onClick={($event: any) => {
                                    moveBlockBy(index, -1);
                                  }}
                                >
                                  <ChevronDown className="size-3.5 rotate-180" />
                                </button>
                                <button
                                  type="button"
                                  className="grid size-7 place-items-center rounded-md text-[#655F76] hover:bg-[#F6F3FB] disabled:opacity-30"
                                  aria-label="Move down"
                                  disabled={index === body.blocks.length - 1}
                                  onClick={($event: any) => {
                                    moveBlockBy(index, 1);
                                  }}
                                >
                                  <ChevronDown className="size-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                    <div ref={scopeRef(bindings.moreRoot)} className="relative">
                      <button
                        type="button"
                        className={cx(
                          "grid size-8 place-items-center rounded-md hover:bg-[#F6F3FB]",
                          cx(moreOpen ? "bg-[#F3EDFF] text-[#7C3AED]" : "text-[#5B566C]"),
                        )}
                        aria-label="More"
                        aria-expanded={moreOpen}
                        onClick={toggleMore}
                      >
                        <MoreHorizontal className="size-5" />
                      </button>
                      {moreOpen ? (
                        <div className="absolute right-0 top-[calc(100%+8px)] z-30 w-[240px] overflow-hidden rounded-xl bg-white py-1.5 shadow-[0_0_0_1px_rgba(15,15,15,0.08),0_16px_40px_rgba(15,15,15,0.16)]">
                          <button
                            type="button"
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-[#1B1730] hover:bg-[#F6F3FB]"
                            onClick={($event: any) => {
                              duplicateBlock(activeBlock);
                            }}
                          >
                            <Copy className="size-4 text-[#655F76]" />
                            {" Duplicate block "}
                          </button>
                          <button
                            type="button"
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-[#1B1730] hover:bg-[#F6F3FB]"
                            onClick={($event: any) => {
                              copyBlockText(activeBlock);
                            }}
                          >
                            <Copy className="size-4 text-[#655F76]" />
                            {" Copy block text "}
                          </button>
                          <button
                            type="button"
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-[#B42318] hover:bg-[#FDECEC]"
                            onClick={($event: any) => {
                              removeBlock(activeBlock);
                              closeCanvasMenus();
                            }}
                          >
                            <Trash2 className="size-4" />
                            {" Delete block "}
                          </button>
                          <div className="my-1 h-px bg-[#EEEBF4]" />
                          <p className="px-3 py-2 text-[11px] leading-4 text-[#655F76]">
                            {" Undo "}
                            {modKeyLabel}
                            {"+Z · Redo "}
                            {modKeyLabel}
                            {"+Shift+Z · Move block Alt+↑/↓ "}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div
                    className="editor-pane-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain"
                    onPointerDown={(event) => onCanvasPointerDown(event as unknown as PointerEvent)}
                  >
                    <div className="mx-auto w-full max-w-[1100px] px-8 pb-24 pt-10 md:px-12">
                      <input
                        value={title ?? ""}
                        onChange={($event: any) => {
                          bindings.title.value = $event.target.value;
                        }}
                        className="mb-3 w-full border-0 bg-transparent p-0 text-[40px] font-semibold leading-[1.15] tracking-[-0.04em] text-[#1B1730] outline-none placeholder:font-semibold placeholder:text-[#655F76]"
                        placeholder={`Add ${typeSingularLower} title...`}
                        onFocus={($event: any) => {
                          bindings.focusedBlock.value = null;
                        }}
                      />
                      {suggestions.length ? (
                        <div className="flex gap-2 text-xs">
                          {"Suggested terms "}
                          {each(suggestions, (term, __index) => (
                            <button
                              key={term.id}
                              type="button"
                              className="text-violet-700"
                              onClick={($event: any) => {
                                form.terms.push(term);
                                markDirty();
                              }}
                            >
                              {"+ "}
                              {term.name}
                            </button>
                          ))}
                        </div>
                      ) : null}
                      {writing.word_count ? (
                        <p className="text-xs text-muted-foreground">
                          {body.blocks.map(blockText).join(" ").trim().split(/\s+/).filter(Boolean).length}
                          {" words"}
                        </p>
                      ) : null}
                      {!isEdit && selectedType === "post" && writing.format && writing.format !== "Standard" ? (
                        <div className="my-3">
                          <button
                            type="button"
                            className="text-violet-700"
                            onClick={($event: any) => {
                              bindings.formatPicker.value = true;
                            }}
                          >
                            {"Choose "}
                            {writing.format}
                            {" media ("}
                            {formatMedia.length})
                          </button>
                          {formatMedia.length ? (
                            <button
                              type="button"
                              className="ml-3"
                              onClick={($event: any) => {
                                applyFormatMedia([]);
                              }}
                            >
                              Clear selection
                            </button>
                          ) : null}
                          <MediaPicker
                            open={formatPicker}
                            onUpdateOpen={($value: any) => {
                              bindings.formatPicker.value = $value;
                            }}
                            selected={formatMedia}
                            multiple={writing.format === "Gallery"}
                            initialCategory={formatCategory}
                            onConfirm={applyFormatMedia}
                          />
                        </div>
                      ) : null}
                      {protectedWidgets.length ? (
                        <p role="note" className="my-4 rounded-lg bg-violet-50 p-3 text-sm text-violet-900">
                          {" Protected in Page Builder · "}
                          {protectedWidgets.join(", ")}
                          {". These widgets and their settings stay in place when you save. "}
                        </p>
                      ) : null}
                      {classic && body.blocks.every((block) => block.type === "paragraph") ? (
                        <div>
                          <textarea
                            value={classicText ?? ""}
                            onChange={($event: any) => {
                              bindings.classicText.value = $event.target.value;
                            }}
                            className="min-h-96 w-full"
                            aria-label="Classic editor"
                          />
                          <button
                            type="button"
                            onClick={($event: any) => {
                              bindings.classic.value = false;
                            }}
                          >
                            Switch to block editor
                          </button>
                        </div>
                      ) : (
                        <div
                          className="space-y-2 pt-2"
                          onDragOver={($event: any) => {
                            $event.preventDefault();
                          }}
                          onDrop={(event) => onBlockDrop(event as unknown as DragEvent)}
                        >
                          {each(body.blocks, (block, index) => (
                            <div
                              key={block.clientId || index}
                              className={cx("group relative px-0", cx(draggingFrom === index ? "opacity-40" : ""))}
                              data-block-index={index}
                              tabIndex={-1}
                              onFocus={($event: any) => {
                                onBlockFocus(index);
                              }}
                              onBlur={($event: any) => {
                                onBlockBlur($event, index);
                              }}
                              onDragOver={($event: any) => {
                                onBlockDragOver($event, index);
                              }}
                              onKeyDown={(arg: any) => {
                                (($event: any) => {
                                  if ($event.key !== "ArrowUp") return;
                                  if (!$event.altKey) return;
                                  $event.preventDefault();
                                  moveBlockBy(index, -1);
                                })(arg);
                                (
                                  (($event: any) => {
                                    if ($event.key !== "ArrowDown") return;
                                    if (!$event.altKey) return;
                                    $event.preventDefault();
                                    moveBlockBy(index, 1);
                                  }) as Function
                                )(arg);
                              }}
                            >
                              {draggingFrom !== null && dropBefore === index ? (
                                <div className="pointer-events-none absolute -top-4 left-0 right-0 h-1 rounded-full bg-[#7C3AED]" />
                              ) : null}
                              <button
                                type="button"
                                className={cx(
                                  "absolute -left-8 top-1 z-10 grid size-7 cursor-grab place-items-center rounded-md text-[#655F76] opacity-0 hover:bg-[#F6F3FB] hover:text-[#1B1730] group-hover:opacity-100 active:cursor-grabbing",
                                  cx(focusedBlock === index || draggingFrom === index ? "opacity-100" : ""),
                                )}
                                aria-label="Drag to reorder"
                                draggable
                                onMouseDown={($event: any) => {
                                  $event.stopPropagation();
                                }}
                                onClick={($event: any) => {
                                  $event.stopPropagation();
                                  onBlockFocus(index);
                                }}
                                onDragStart={($event: any) => {
                                  onBlockDragStart($event, index);
                                }}
                                onDragEnd={onBlockDragEnd}
                              >
                                <GripVertical className="size-4" />
                              </button>
                              {focusedBlock === index ? (
                                <div className="pointer-events-none absolute bottom-full left-0 z-20 mb-1">
                                  <div className="pointer-events-auto">
                                    <BlockInlineToolbar
                                      block={block}
                                      canMoveUp={index > 0}
                                      canMoveDown={index < body.blocks.length - 1}
                                      onTransform={($event: any) => {
                                        transformBlock(index, $event);
                                      }}
                                      onSetLevel={($event: any) => {
                                        setHeadingLevel(index, $event);
                                      }}
                                      onSetListType={($event: any) => {
                                        setListType(index, $event);
                                      }}
                                      onSetColumnCount={($event: any) => {
                                        setColumnCount(index, $event);
                                      }}
                                      onMoveUp={($event: any) => {
                                        moveBlockBy(index, -1);
                                      }}
                                      onMoveDown={($event: any) => {
                                        moveBlockBy(index, 1);
                                      }}
                                      onDragStart={($event: any) => {
                                        onBlockDragStart($event, index);
                                      }}
                                    />
                                  </div>
                                </div>
                              ) : null}
                              {block.image_src !== undefined ? (
                                <div className="space-y-2">
                                  <img src={block.image_src} alt={block.text} className="max-h-64" />
                                  <input
                                    value={block.image_src ?? ""}
                                    onChange={($event: any) => {
                                      block.image_src = $event.target.value;
                                    }}
                                    aria-label="Image URL"
                                    className="w-full rounded border p-2"
                                    onInput={markDirty}
                                  />
                                  <input
                                    value={block.text ?? ""}
                                    onChange={($event: any) => {
                                      block.text = $event.target.value;
                                    }}
                                    aria-label="Alternative text"
                                    className="w-full rounded border p-2"
                                    onInput={markDirty}
                                  />
                                </div>
                              ) : block.button_href !== undefined ? (
                                <input
                                  value={block.text ?? ""}
                                  onChange={($event: any) => {
                                    block.text = $event.target.value;
                                  }}
                                  aria-label="Button label"
                                  className="rounded-lg border px-3 py-2 font-semibold"
                                  onInput={markDirty}
                                />
                              ) : null}
                              {block.button_href !== undefined ? (
                                <input
                                  value={block.button_href ?? ""}
                                  onChange={($event: any) => {
                                    block.button_href = $event.target.value;
                                  }}
                                  aria-label="Button link"
                                  className="ml-2 rounded-lg border px-3 py-2"
                                  onInput={markDirty}
                                />
                              ) : block.type === "heading" ? (
                                <input
                                  data-block-field
                                  value={block.text || ""}
                                  placeholder="Heading"
                                  className={cx([
                                    "w-full border-0 bg-transparent outline-none ring-0 placeholder:text-[#655F76]",
                                    headingClass[block.level ?? 2],
                                    blockAlignClass(block),
                                  ])}
                                  onInput={($event: any) => {
                                    updateBlock(index, ($event.target as HTMLInputElement).value);
                                  }}
                                />
                              ) : block.type === "paragraph" && block.image_src === undefined ? (
                                <textarea
                                  rows={1}
                                  data-block-field
                                  value={block.text || ""}
                                  placeholder="Type / to choose a block"
                                  className={cx([
                                    "block min-h-7 w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-[16px] leading-7 [field-sizing:content] outline-none ring-0 placeholder:text-[#655F76]",
                                    blockAlignClass(block),
                                  ])}
                                  onInput={($event: any) => {
                                    updateBlock(index, ($event.target as HTMLTextAreaElement).value);
                                  }}
                                  onKeyDown={($event: any) => {
                                    onParagraphKeydown($event, index);
                                  }}
                                />
                              ) : block.type === "quote" ? (
                                <textarea
                                  data-block-field
                                  value={block.text || ""}
                                  placeholder="Quote"
                                  className={cx([
                                    "min-h-[48px] w-full resize-none border-y-0 border-r-0 border-l-4 border-l-[#1e1e1e] bg-transparent pl-4 text-[18px] italic leading-7 outline-none ring-0 placeholder:text-[#655F76]",
                                    blockAlignClass(block),
                                  ])}
                                  onInput={($event: any) => {
                                    updateBlock(index, ($event.target as HTMLTextAreaElement).value);
                                  }}
                                />
                              ) : block.type === "code" ? (
                                <textarea
                                  data-block-field
                                  value={block.text || ""}
                                  placeholder="Write code…"
                                  className="min-h-[48px] w-full resize-none border-0 bg-[#f0f0f0] p-3 font-mono text-[13px] leading-6 outline-none ring-0 placeholder:text-[#655F76]"
                                  onInput={($event: any) => {
                                    updateBlock(index, ($event.target as HTMLTextAreaElement).value);
                                  }}
                                />
                              ) : block.type === "bullet_list" || block.type === "ordered_list" ? (
                                <Dynamic
                                  as={block.type === "ordered_list" ? "ol" : "ul"}
                                  className={cx(
                                    cx(block.type === "ordered_list" ? "list-decimal pl-7" : "list-disc pl-7"),
                                    "space-y-1 text-[16px] leading-7 text-[#1e1e1e]",
                                  )}
                                >
                                  {each(block.items ?? [""], (item, itemIndex) => (
                                    <li key={itemIndex} className="marker:text-[#1e1e1e]">
                                      <input
                                        data-list-item={`${index}-${itemIndex}`}
                                        data-block-field
                                        value={item}
                                        className="w-full border-0 bg-transparent outline-none ring-0 placeholder:text-[#655F76]"
                                        placeholder="List item"
                                        onInput={($event: any) => {
                                          updateListItem(
                                            index,
                                            itemIndex,
                                            ($event.target as HTMLInputElement).value,
                                          );
                                        }}
                                        onKeyDown={($event: any) => {
                                          onListKeydown($event, index, itemIndex);
                                        }}
                                      />
                                    </li>
                                  ))}
                                </Dynamic>
                              ) : block.type === "columns" ? (
                                <div
                                  className={cx(
                                    "grid gap-6",
                                    cx(
                                      (block.count ?? 2) === 4
                                        ? "grid-cols-4"
                                        : (block.count ?? 2) === 3
                                          ? "grid-cols-3"
                                          : "grid-cols-2",
                                    ),
                                  )}
                                >
                                  {each(block.cells ?? ["", ""], (cell, cellIndex) => (
                                    <div key={cellIndex} className="min-h-[120px] bg-[#f8f8f8] px-4 py-3">
                                      <textarea
                                        data-block-field
                                        value={cell}
                                        placeholder="Type / to add content"
                                        className="min-h-[96px] w-full resize-none border-0 bg-transparent text-[16px] leading-7 outline-none ring-0 placeholder:text-[#655F76]"
                                        onInput={($event: any) => {
                                          updateColumnCell(
                                            index,
                                            cellIndex,
                                            ($event.target as HTMLTextAreaElement).value,
                                          );
                                        }}
                                      />
                                    </div>
                                  ))}
                                </div>
                              ) : block.type === "image" ? (
                                <div
                                  className={cx(
                                    block.align === "left"
                                      ? "text-left"
                                      : block.align === "right"
                                        ? "text-right"
                                        : "text-center",
                                  )}
                                >
                                  {!block.media_id ? (
                                    <button
                                      type="button"
                                      data-block-field
                                      className="inline-flex min-h-[160px] w-full max-w-[640px] flex-col items-center justify-center gap-2 bg-[#f0f0f0] text-[13px] text-[#1e1e1e] hover:bg-[#e7e7e7]"
                                      onClick={($event: any) => {
                                        openImagePicker(index);
                                      }}
                                    >
                                      <ImageIcon className="size-6 stroke-[1.5]" />
                                      {" Upload or select an image "}
                                    </button>
                                  ) : (
                                    <div
                                      data-block-field
                                      tabIndex={0}
                                      className="inline-block max-w-full cursor-text outline-none"
                                      style={cssStyle({
                                        width: `${block.width && block.width >= 25 ? block.width : 100}%`,
                                      })}
                                    >
                                      <img
                                        src={mediaFileUrl(block.media_id)}
                                        alt={block.alt || ""}
                                        className="max-h-[420px] w-full object-contain"
                                        draggable={false}
                                      />
                                    </div>
                                  )}
                                </div>
                              ) : block.type === "horizontal_rule" ? (
                                <hr className="my-4 border-0 border-t border-[#ccc]" />
                              ) : null}
                            </div>
                          ))}
                          {draggingFrom !== null && dropBefore === body.blocks.length ? (
                            <div className="h-1 rounded-full bg-[#7C3AED]" />
                          ) : null}
                          {canvasIsEmpty ? (
                            <div className="mx-auto max-w-[500px] rounded-2xl border border-dashed border-[#D9CBEF] bg-[#FBF9FF] px-8 py-11 text-center">
                              <span className="mx-auto mb-5 grid size-14 place-items-center rounded-[14px] bg-[#EDE4FF]">
                                <span className="grid grid-cols-2 gap-1">
                                  {each(4, (n, __index) => (
                                    <span key={n} className="size-3.5 rounded-[4px] bg-[#B197F8]" />
                                  ))}
                                </span>
                              </span>
                              <h2 className="text-[17px] font-extrabold text-[#1B1730]">
                                Build your content with blocks
                              </h2>
                              <p className="mt-1 text-[13px] text-[#655F76]">
                                Add text, images, media, layouts and more.
                              </p>
                              <button
                                type="button"
                                className="mt-5 inline-flex h-10 items-center gap-1 rounded-full bg-[#7C3AED] px-5 text-[13px] font-semibold text-white hover:bg-[#6D28D9]"
                                onClick={openBlockPicker}
                              >
                                <Plus className="size-4" />
                                {" Add Block "}
                              </button>
                            </div>
                          ) : null}
                        </div>
                      )}
                      <InputError message={fieldErrors.body} />
                    </div>
                  </div>
                </main>
                {rightOpen ? (
                  <aside
                    className={cx(
                      "order-3 flex min-h-0 flex-col overflow-hidden border-t border-[#EDEAF3] bg-white xl:border-l xl:border-t-0",
                      cx(embedded ? "max-xl:h-[520px]" : ""),
                    )}
                  >
                    <div className="flex h-[52px] shrink-0 items-center border-b border-[#EDEAF3] px-2">
                      <button
                        className={cx(
                          "h-full px-4 text-[14px] font-semibold",
                          cx(
                            inspectorTab === "post"
                              ? "border-b-2 border-[#7C3AED] text-[#7C3AED]"
                              : "text-[#6B657C]",
                          ),
                        )}
                        onClick={($event: any) => {
                          bindings.inspectorTab.value = "post";
                        }}
                      >
                        {typeSingular}
                      </button>
                      <button
                        className={cx(
                          "h-full px-4 text-[14px] font-semibold",
                          cx(
                            inspectorTab === "block"
                              ? "border-b-2 border-[#7C3AED] text-[#7C3AED]"
                              : "text-[#6B657C]",
                          ),
                        )}
                        onClick={($event: any) => {
                          bindings.inspectorTab.value = "block";
                        }}
                      >
                        {" Block "}
                      </button>
                      <button
                        className="ml-auto grid size-8 place-items-center rounded-md text-[#655F76] hover:bg-[#F6F3FB]"
                        aria-label="Close settings"
                        onClick={($event: any) => {
                          bindings.rightOpen.value = false;
                        }}
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                    <div className="editor-pane-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain pb-16">
                      {inspectorTab === "block" ? (
                        <BlockSettingsPanel
                          block={selectedBlock}
                          canMoveUp={activeBlock > 0}
                          canMoveDown={activeBlock < body.blocks.length - 1}
                          onPatch={($event: any) => {
                            patchBlock(activeBlock, $event);
                          }}
                          onSetLevel={($event: any) => {
                            setHeadingLevel(activeBlock, $event);
                          }}
                          onSetListType={($event: any) => {
                            setListType(activeBlock, $event);
                          }}
                          onSetColumnCount={($event: any) => {
                            setColumnCount(activeBlock, $event);
                          }}
                          onReplaceImage={($event: any) => {
                            openImagePicker(activeBlock);
                          }}
                          onMoveUp={($event: any) => {
                            moveBlockBy(activeBlock, -1);
                          }}
                          onMoveDown={($event: any) => {
                            moveBlockBy(activeBlock, 1);
                          }}
                          onRemove={($event: any) => {
                            removeBlock(activeBlock);
                          }}
                        />
                      ) : (
                        <div className="divide-y divide-[#EEEBF4]">
                          <section>
                            <button
                              className="flex h-11 w-full items-center px-4 text-left text-[14px] font-bold"
                              onClick={($event: any) => {
                                toggleSection("summary");
                              }}
                            >
                              {" Summary "}
                              <ChevronDown
                                className={cx(
                                  "ml-auto size-4 text-[#655F76] transition",
                                  cx(openSections.summary ? "rotate-180" : ""),
                                )}
                              />
                            </button>
                            {openSections.summary ? (
                              <div className="space-y-4 px-4 pb-4">
                                <div className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-x-3 gap-y-3 text-[13px] text-[#3A3550]">
                                  <span className="text-[12px] font-semibold text-[#6F6A80]">Status</span>
                                  <StatusBadge status={summaryStatus} className="justify-self-start" />
                                  <span className="text-[12px] font-semibold text-[#6F6A80]">Publish</span>
                                  <div className={"min-w-0 w-full [&>div]:w-full"}>
                                    <Select
                                      modelValue={publishWhen}
                                      options={publishOptions}
                                      size="sm"
                                      className="h-8 min-w-0 w-full rounded-lg border-[#E6E1EE] px-2 text-[12px] shadow-none focus-visible:border-[#b5a4e8] focus-visible:ring-0 focus-visible:ring-offset-0"
                                      aria-label="Publish timing"
                                      disabled={saving}
                                      onUpdateModelValue={onPublishWhenChange}
                                    />
                                  </div>
                                  {publishWhen === "schedule" ? (
                                    <>
                                      <span className="text-[12px] font-semibold text-[#6F6A80]">Date</span>
                                      <div className="relative min-w-0">
                                        <Calendar className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#655F76]" />
                                        <Input
                                          modelValue={scheduleAt}
                                          onUpdateModelValue={(arg: any) => {
                                            (($value: any) => {
                                              bindings.scheduleAt.value = $value;
                                            })(arg);
                                            (markDirty as Function)(arg);
                                          }}
                                          type="datetime-local"
                                          className="h-8 min-w-0 rounded-lg border-[#E6E1EE] pl-8 text-[12px] shadow-none focus-visible:border-[#b5a4e8] focus-visible:ring-0 focus-visible:ring-offset-0"
                                          disabled={saving || !canScheduleContent}
                                        />
                                      </div>
                                    </>
                                  ) : null}
                                  <span className="text-[12px] font-semibold text-[#6F6A80]">Permalink</span>
                                  <div className="min-w-0 space-y-1">
                                    <div className="flex min-w-0 items-center gap-1.5">
                                      <Input
                                        modelValue={form.slug}
                                        className="h-8 min-w-0 flex-1 rounded-lg border-[#E6E1EE] px-2.5 font-mono text-[12px] shadow-none focus-visible:border-[#b5a4e8] focus-visible:ring-0 focus-visible:ring-offset-0"
                                        placeholder={slugPlaceholder}
                                        aria-label="Slug"
                                        autoComplete="off"
                                        spellCheck="false"
                                        title={permalinkPreview}
                                        disabled={saving}
                                        onUpdateModelValue={onSlugInput}
                                        onBlur={onSlugBlur}
                                      />
                                      <button
                                        type="button"
                                        className="grid size-8 shrink-0 place-items-center rounded-lg border border-[#E6E1EE] bg-white text-[#655F76] transition-colors hover:border-[#c9c3da] hover:bg-[#F6F3FB] hover:text-[#7C3AED]"
                                        aria-label="Copy permalink"
                                        title={`Copy ${permalinkPreview}`}
                                        onClick={copyPermalink}
                                      >
                                        <Link2 className="size-3.5" />
                                      </button>
                                    </div>
                                    <InputError message={fieldErrors.slug} />
                                  </div>
                                  <span className="text-[12px] font-semibold text-[#6F6A80]">Author</span>
                                  <div className="flex min-w-0 items-center gap-2">
                                    <Avatar className="size-7 shrink-0 bg-[#EDE4FF] text-[10px] font-bold text-[#7C3AED]">
                                      <AvatarFallback className="bg-transparent text-[10px] font-bold text-[#7C3AED]">
                                        {selectedAuthorInitials}
                                      </AvatarFallback>
                                    </Avatar>
                                    <div className={"min-w-0 w-full flex-1 [&>div]:w-full"}>
                                      <Select
                                        modelValue={selectedAuthorId}
                                        options={authorOptions}
                                        size="sm"
                                        className="h-8 w-full min-w-0 rounded-lg border-[#E6E1EE] px-2 text-[12px] shadow-none focus-visible:border-[#b5a4e8] focus-visible:ring-0 focus-visible:ring-offset-0"
                                        contentClass="z-[80]"
                                        aria-label="Author"
                                        placeholder="Select author"
                                        disabled={saving || authorsLoading || authorOptions.length === 0}
                                        onUpdateModelValue={onAuthorChange}
                                      />
                                    </div>
                                  </div>
                                </div>
                                <div className="space-y-2 rounded-xl border border-[#EEEBF4] bg-[#FBF9FF] px-3 py-3">
                                  <label className="flex items-start justify-between gap-3 text-[13px] text-[#3A3550]">
                                    <span>
                                      <span className="block font-semibold text-[#1B1730]">Stick to top</span>
                                      <span className="mt-0.5 block text-[12px] leading-4 text-[#655F76]">
                                        {"Pin this "}
                                        {typeSingularLower}
                                        {" above others on listing pages."}
                                      </span>
                                    </span>
                                    <button
                                      type="button"
                                      className={cx(
                                        "relative mt-0.5 h-[22px] w-10 shrink-0 rounded-full transition",
                                        cx(sticky ? "bg-[#7C3AED]" : "bg-[#D9D5E5]"),
                                      )}
                                      role="switch"
                                      aria-label="Stick to top"
                                      aria-checked={sticky}
                                      disabled={saving}
                                      onClick={toggleSticky}
                                    >
                                      <span
                                        className={cx(
                                          "absolute top-[2px] size-[18px] rounded-full bg-white shadow-sm transition-all",
                                          cx(sticky ? "left-[20px]" : "left-[2px]"),
                                        )}
                                      />
                                    </button>
                                  </label>
                                  <label className="flex items-start justify-between gap-3 border-t border-[#EEEBF4] pt-3 text-[13px] text-[#3A3550]">
                                    <span>
                                      <span className="block font-semibold text-[#1B1730]">Allow comments</span>
                                      <span className="mt-0.5 block text-[12px] leading-4 text-[#655F76]">
                                        {"Readers can leave comments on this "}
                                        {typeSingularLower}.
                                      </span>
                                    </span>
                                    <button
                                      type="button"
                                      className={cx(
                                        "relative mt-0.5 h-[22px] w-10 shrink-0 rounded-full transition",
                                        cx(comments ? "bg-[#7C3AED]" : "bg-[#D9D5E5]"),
                                      )}
                                      role="switch"
                                      aria-label="Allow comments"
                                      aria-checked={comments}
                                      disabled={saving}
                                      onClick={toggleComments}
                                    >
                                      <span
                                        className={cx(
                                          "absolute top-[2px] size-[18px] rounded-full bg-white shadow-sm transition-all",
                                          cx(comments ? "left-[20px]" : "left-[2px]"),
                                        )}
                                      />
                                    </button>
                                  </label>
                                </div>
                              </div>
                            ) : null}
                          </section>
                          <section>
                            <button
                              className="flex h-11 w-full items-center px-4 text-left text-[14px] font-bold"
                              onClick={($event: any) => {
                                toggleSection("categories");
                              }}
                            >
                              {" Categories "}
                              <ChevronDown
                                className={cx(
                                  "ml-auto size-4 text-[#655F76] transition",
                                  cx(openSections.categories ? "rotate-180" : ""),
                                )}
                              />
                            </button>
                            {openSections.categories ? (
                              <div className="px-4 pb-4">
                                <p className="mb-3 text-[12px] leading-4 text-[#655F76]">
                                  {"Organize this "}
                                  {typeSingularLower}
                                  {" so readers can browse related content."}
                                </p>
                                {selectedType ? (
                                  <ContentTaxonomySection
                                    modelValue={form.terms}
                                    onUpdateModelValue={(arg: any) => {
                                      (($value: any) => {
                                        form.terms = $value;
                                      })(arg);
                                      (markDirty as Function)(arg);
                                    }}
                                    contentType={selectedType}
                                    scope="hierarchical"
                                    variant="inspector"
                                    disabled={saving}
                                  />
                                ) : (
                                  <p className="text-[12px] text-[#655F76]">Select a content type first.</p>
                                )}
                              </div>
                            ) : null}
                          </section>
                          <section>
                            <button
                              className="flex h-11 w-full items-center px-4 text-left text-[14px] font-bold"
                              onClick={($event: any) => {
                                toggleSection("tags");
                              }}
                            >
                              {" Tags "}
                              <ChevronDown
                                className={cx(
                                  "ml-auto size-4 text-[#655F76] transition",
                                  cx(openSections.tags ? "rotate-180" : ""),
                                )}
                              />
                            </button>
                            {openSections.tags ? (
                              <div className="px-4 pb-4">
                                <p className="mb-3 text-[12px] leading-4 text-[#655F76]">
                                  {"Add keywords to help people find this "}
                                  {typeSingularLower}.
                                </p>
                                {selectedType ? (
                                  <ContentTaxonomySection
                                    modelValue={form.terms}
                                    onUpdateModelValue={(arg: any) => {
                                      (($value: any) => {
                                        form.terms = $value;
                                      })(arg);
                                      (markDirty as Function)(arg);
                                    }}
                                    contentType={selectedType}
                                    scope="flat"
                                    variant="inspector"
                                    disabled={saving}
                                  />
                                ) : null}
                              </div>
                            ) : null}
                          </section>
                          <section>
                            <button
                              className="flex h-11 w-full items-center px-4 text-left text-[14px] font-bold"
                              onClick={($event: any) => {
                                toggleSection("featured");
                              }}
                            >
                              {" Featured Image "}
                              <ChevronDown
                                className={cx(
                                  "ml-auto size-4 text-[#655F76] transition",
                                  cx(openSections.featured ? "rotate-180" : ""),
                                )}
                              />
                            </button>
                            {openSections.featured ? (
                              <div className="px-4 pb-4">
                                {featuredImage ? (
                                  <div className="overflow-hidden rounded-xl border border-[#E6E1EE] bg-[#F8F6FC]">
                                    <img
                                      src={mediaFileUrl(featuredImage.id)}
                                      alt={featuredImage.title || "Featured image"}
                                      className="max-h-44 w-full object-cover"
                                    />
                                    <div className="flex items-center gap-2 px-3 py-2.5">
                                      <p className="min-w-0 flex-1 truncate text-[12px] font-medium text-[#1B1730]">
                                        {featuredImage.title || "Featured image"}
                                      </p>
                                      <button
                                        type="button"
                                        className="h-7 rounded-md border border-[#DDD6EE] bg-white px-2.5 text-[11px] font-semibold text-[#4B445F] hover:bg-[#F6F3FB]"
                                        onClick={($event: any) => {
                                          bindings.pickerOpen.value = true;
                                        }}
                                      >
                                        {" Replace "}
                                      </button>
                                      <button
                                        type="button"
                                        className="h-7 rounded-md px-2 text-[11px] font-semibold text-[#B42318] hover:bg-[#FDECEC]"
                                        onClick={removeFeaturedImage}
                                      >
                                        {" Remove "}
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    className="flex w-full flex-col items-center rounded-xl border border-dashed border-[#D9CBEF] bg-[#FBF9FF] px-4 py-7 text-center hover:border-[#C4B5FD]"
                                    onClick={($event: any) => {
                                      bindings.pickerOpen.value = true;
                                    }}
                                  >
                                    <span className="mb-2 grid size-10 place-items-center text-[#A78BFA]">
                                      <ImageIcon className="size-7" />
                                    </span>
                                    <span className="text-[13px] font-semibold text-[#1B1730]">
                                      Set featured image
                                    </span>
                                    <span className="mt-3 inline-flex h-8 items-center rounded-lg border border-[#DDD6EE] bg-white px-3 text-[12px] font-semibold text-[#4B445F]">
                                      {" Choose Image "}
                                    </span>
                                  </button>
                                )}
                              </div>
                            ) : null}
                          </section>
                          <section>
                            <button
                              className="flex h-11 w-full items-center px-4 text-left text-[14px] font-bold"
                              onClick={($event: any) => {
                                toggleSection("excerpt");
                              }}
                            >
                              {" Excerpt "}
                              <ChevronDown
                                className={cx(
                                  "ml-auto size-4 text-[#655F76] transition",
                                  cx(openSections.excerpt ? "rotate-180" : ""),
                                )}
                              />
                            </button>
                            {openSections.excerpt ? (
                              <div className="px-4 pb-4">
                                <label
                                  className="mb-1.5 block text-[12px] font-semibold text-[#6F6A80]"
                                  htmlFor="content-excerpt"
                                >
                                  Write an excerpt (optional)
                                </label>
                                <textarea
                                  id="content-excerpt"
                                  value={form.excerpt ?? ""}
                                  onChange={($event: any) => {
                                    form.excerpt = $event.target.value;
                                  }}
                                  rows={4}
                                  maxLength={500}
                                  className="w-full resize-none rounded-lg border border-[#E6E1EE] bg-white px-3 py-2 text-[13px] leading-5 text-[#1B1730] outline-none transition-colors placeholder:text-[#655F76] hover:border-[#c9c3da] focus:border-[#b5a4e8] focus:ring-0"
                                  placeholder="A short summary shown on archives and search results…"
                                  onInput={markDirty}
                                />
                                <div className="mt-1.5 flex items-start justify-between gap-3">
                                  <p className="text-[11px] leading-4 text-[#655F76]">
                                    Excerpts are optional hand-crafted summaries of your content.
                                  </p>
                                  <span className="shrink-0 text-[11px] tabular-nums text-[#655F76]">
                                    {(form.excerpt || "").length}
                                    /500
                                  </span>
                                </div>
                                <InputError message={fieldErrors.excerpt} />
                              </div>
                            ) : null}
                          </section>
                          <section>
                            <button
                              className="flex h-11 w-full items-center px-4 text-left text-[14px] font-bold"
                              onClick={($event: any) => {
                                toggleSection("discussion");
                              }}
                            >
                              {" Discussion "}
                              <ChevronDown
                                className={cx(
                                  "ml-auto size-4 text-[#655F76] transition",
                                  cx(openSections.discussion ? "rotate-180" : ""),
                                )}
                              />
                            </button>
                            {openSections.discussion ? (
                              <div className="px-4 pb-4">
                                <div className="rounded-xl border border-[#EEEBF4] bg-[#FBF9FF] px-3 py-3">
                                  <label className="flex items-start justify-between gap-3 text-[13px] text-[#3A3550]">
                                    <span>
                                      <span className="block font-semibold text-[#1B1730]">Allow comments</span>
                                      <span className="mt-0.5 block text-[12px] leading-4 text-[#655F76]">
                                        {"Readers can leave comments on this "}
                                        {typeSingularLower}.
                                      </span>
                                    </span>
                                    <button
                                      type="button"
                                      className={cx(
                                        "relative mt-0.5 h-[22px] w-10 shrink-0 rounded-full transition",
                                        cx(comments ? "bg-[#7C3AED]" : "bg-[#D9D5E5]"),
                                      )}
                                      role="switch"
                                      aria-label="Allow comments"
                                      aria-checked={comments}
                                      disabled={saving}
                                      onClick={toggleComments}
                                    >
                                      <span
                                        className={cx(
                                          "absolute top-[2px] size-[18px] rounded-full bg-white shadow-sm transition-all",
                                          cx(comments ? "left-[20px]" : "left-[2px]"),
                                        )}
                                      />
                                    </button>
                                  </label>
                                </div>
                              </div>
                            ) : null}
                          </section>
                        </div>
                      )}
                    </div>
                  </aside>
                ) : null}
              </div>
            )}
            <MediaPicker
              open={pickerOpen}
              multiple={false}
              selected={form.media}
              initialCategory="image"
              onUpdateOpen={($event: any) => {
                bindings.pickerOpen.value = $event;
              }}
              onConfirm={onFeaturedConfirm}
            />
            <MediaPicker
              open={imagePickerOpen}
              multiple={false}
              selected={imagePickerSelected}
              initialCategory="image"
              onUpdateOpen={($event: any) => {
                bindings.imagePickerOpen.value = $event;
              }}
              onConfirm={onImageConfirm}
            />
            {blockPickerOpen ? (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b1730]/25 px-4"
                onClick={($event: any) => {
                  if ($event.target !== $event.currentTarget) return;
                  bindings.blockPickerOpen.value = false;
                }}
              >
                <div className="w-full max-w-[420px] rounded-2xl bg-white p-4 shadow-[0_24px_60px_rgba(20,16,40,0.22)]">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-[16px] font-bold text-[#1B1730]">Add a block</h3>
                    <button
                      type="button"
                      className="grid size-8 place-items-center rounded-md text-[#655F76] hover:bg-[#F6F3FB]"
                      aria-label="Close"
                      onClick={($event: any) => {
                        bindings.blockPickerOpen.value = false;
                      }}
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                  <label className="relative mb-4 block">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#757575]" />
                    <input
                      value={blockPickerSearch ?? ""}
                      onChange={($event: any) => {
                        bindings.blockPickerSearch.value = $event.target.value;
                      }}
                      className="h-10 w-full rounded-lg border-0 bg-[#f0f0f0] pl-9 pr-3 text-[13px] outline-none ring-0 placeholder:text-[#757575] focus:bg-white focus:shadow-[0_0_0_1px_#7C3AED]"
                      placeholder="Search blocks"
                    />
                  </label>
                  <div className="grid max-h-[360px] grid-cols-3 gap-1 overflow-y-auto">
                    {each(pickerBlocks, (item, __index) => (
                      <button
                        key={item.id}
                        type="button"
                        className="flex h-[88px] flex-col items-center justify-center gap-2 rounded-lg text-[12px] text-[#1e1e1e] hover:bg-[#f6f3ff] hover:text-[#6D28D9]"
                        onClick={($event: any) => {
                          pickBlockFromPicker(item.type);
                        }}
                      >
                        <Dynamic as={item.icon} className="size-6 stroke-[1.5]" /> {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </Dynamic>
      </>
    );
  };
});
export default PostEditor;
