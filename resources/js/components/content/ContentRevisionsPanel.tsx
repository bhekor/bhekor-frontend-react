import { screen, viewValues, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Button } from "@/components/controls";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { ApiClientError } from "@/lib/api";
import { getRevision, listRevisions, restoreRevision } from "@/lib/content-api";
import { formatDateTime } from "@/lib/datetime";
import { notifyApiError } from "@core/notifications/index";
import type { ContentItem, ContentRevision } from "@/types/content";
import { mount, field, observe } from "@/model";

const ContentRevisionsPanel = screen(function ContentRevisionsPanelController(ctx) {
  const props = ctx.inputs<{
    contentId: string;
    canRestore?: boolean;
    /** Render without the outer card/title (the parent supplies its own section chrome). */
    bare?: boolean;
  }>();
  const emit = ctx.emit;
  const revisions = field<ContentRevision[]>([]);
  const loading = field(false);
  const error = field<string | null>(null);
  const busy = field(false);
  const inspecting = field<ContentRevision | null>(null);
  const inspectOpen = field(false);
  async function load() {
    loading.value = true;
    error.value = null;
    try {
      const result = await listRevisions(props.contentId, { per_page: 50 });
      revisions.value = result.items;
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to load revisions.";
    } finally {
      loading.value = false;
    }
  }
  async function inspect(revisionNumber: number) {
    busy.value = true;
    error.value = null;
    try {
      inspecting.value = await getRevision(props.contentId, revisionNumber);
      inspectOpen.value = true;
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to load revision.";
      notifyApiError(err, { fallback: "Unable to load revision.", dedupeKey: "content-revision-inspect" });
    } finally {
      busy.value = false;
    }
  }
  async function restore(revisionNumber: number) {
    if (
      !window.confirm(
        "Restore this revision? A new revision will be created with the restored content. History is not deleted.",
      )
    ) {
      return;
    }

    busy.value = true;
    error.value = null;
    try {
      const content = await restoreRevision(props.contentId, revisionNumber);
      emit("restored", content);
      inspectOpen.value = false;
      await load();
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to restore revision.";
      notifyApiError(err, { fallback: "Unable to restore revision.", dedupeKey: "content-revision-restore" });
    } finally {
      busy.value = false;
    }
  }
  mount(load);
  observe(() => props.contentId, load);
  const bindings = { props, emit, revisions, loading, error, busy, inspecting, inspectOpen };
  return ($slots) => {
    const { props, emit, revisions, loading, error, busy, inspecting, inspectOpen } = viewValues(bindings);
    const { contentId, canRestore, bare } = props;
    return (
      <>
        <section
          className={cx(
            bare
              ? "space-y-4"
              : "space-y-4 rounded-xl border border-sidebar-border/70 bg-card p-4 dark:border-sidebar-border",
          )}
        >
          {!bare ? (
            <div className="space-y-1">
              <h3 className="text-sm font-semibold">Revision history</h3>
              <p className="text-sm text-muted-foreground">
                Restoring a revision creates a new revision. Earlier history is kept.
              </p>
            </div>
          ) : null}
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : revisions.length ? (
            <ul className="divide-y divide-border rounded-lg border">
              {each(revisions, (revision, __index) => (
                <li
                  key={revision.revision_number}
                  className="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      {"Revision "}
                      {revision.revision_number}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(revision.created_at)}{" "}
                      {revision.created_by?.name ? (
                        <span>
                          {" · "}
                          {revision.created_by.name}
                        </span>
                      ) : null}
                      {revision.note ? (
                        <span>
                          {" · "}
                          {revision.note}
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={($event: any) => {
                        inspect(revision.revision_number);
                      }}
                    >
                      {" Inspect "}
                    </Button>
                    {canRestore ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={busy}
                        onClick={($event: any) => {
                          restore(revision.revision_number);
                        }}
                      >
                        {" Restore "}
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No revisions yet.</p>
          )}
        </section>
        <Dialog
          open={inspectOpen}
          onUpdateOpen={($value: any) => {
            bindings.inspectOpen.value = $value;
          }}
        >
          <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {" Revision "}
                {inspecting?.revision_number}
              </DialogTitle>
              <DialogDescription>
                {" Snapshot from "}
                {formatDateTime(inspecting?.created_at)}
                {". Restoring creates a new revision rather than deleting history. "}
              </DialogDescription>
            </DialogHeader>
            <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">
              {JSON.stringify(inspecting?.snapshot ?? {}, null, 2)}
            </pre>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={($event: any) => {
                  bindings.inspectOpen.value = false;
                }}
              >
                Close
              </Button>
              {canRestore && inspecting ? (
                <Button
                  type="button"
                  disabled={busy}
                  onClick={($event: any) => {
                    restore(inspecting.revision_number);
                  }}
                >
                  {" Restore this revision "}
                </Button>
              ) : null}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  };
});
export default ContentRevisionsPanel;
