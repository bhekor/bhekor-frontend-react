import { screen, viewValues, each } from "@/model";
import { Button } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import {
  getBuilderComponent,
  publishBuilderComponent,
  restoreBuilderComponentVersion,
  unpublishBuilderComponent,
} from "@/lib/builder-components-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BreadcrumbItem } from "@/types";
import type { BuilderComponent } from "@/types/builder-components";
import { Head, Link } from "@inertiajs/react";

import { derived, mount, field } from "@/model";

const Show = screen(function ShowController(ctx) {
  const props = ctx.inputs<{ componentId: string }>();
  const { canViewComponents, canPublishComponents, canUpdateComponents } = useCmsPermissions();
  const item = field<BuilderComponent | null>(null);
  const loading = field(true);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const message = field<string | null>(null);
  const breadcrumbs = derived<BreadcrumbItem[]>(() => [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Builder", href: adminUrl("/builder") },
    { title: "Components", href: adminUrl("/builder/components") },
    { title: item.value?.name || "Component", href: adminUrl(`/builder/components/${props.componentId}`) },
  ]);
  async function load() {
    if (!canViewComponents.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      item.value = await getBuilderComponent(props.componentId, true);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load component.";
      }
    } finally {
      loading.value = false;
    }
  }
  async function togglePublish() {
    if (!item.value || !canPublishComponents.value) return;
    try {
      item.value =
        item.value.status === "published"
          ? await unpublishBuilderComponent(item.value.id)
          : await publishBuilderComponent(item.value.id);
      message.value = "Publication status updated.";
      toast.success(message.value);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Publish update failed.";
      notifyApiError(err, { fallback: "Publish update failed.", dedupeKey: "component-publish-show" });
    }
  }
  async function restore(versionId: string) {
    if (!item.value || !canUpdateComponents.value) return;
    if (!confirm("Restore this version? A new version snapshot will be created.")) return;
    try {
      item.value = await restoreBuilderComponentVersion(item.value.id, versionId);
      message.value = "Version restored as a new component version.";
      toast.success(message.value);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Restore failed.";
      notifyApiError(err, { fallback: "Restore failed.", dedupeKey: "component-restore" });
    }
  }
  mount(() => {
    void load();
  });
  const bindings = {
    props,
    canViewComponents,
    canPublishComponents,
    canUpdateComponents,
    item,
    loading,
    forbidden,
    error,
    message,
    breadcrumbs,
  };
  return ($slots) => {
    const {
      props,
      canViewComponents,
      canPublishComponents,
      canUpdateComponents,
      item,
      loading,
      forbidden,
      error,
      message,
      breadcrumbs,
    } = viewValues(bindings);
    const { componentId } = props;
    return (
      <>
        <Head title={item?.name || "Component"} />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="flex flex-col gap-6 p-4 md:p-6">
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-1/2" />
                <Skeleton className="h-40 w-full" />
              </div>
            ) : forbidden ? (
              <p className="text-sm text-destructive">You do not have permission to view this component.</p>
            ) : error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : item ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h1 className="text-[22px] font-semibold tracking-tight">{item.name}</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {item.category}
                      {" · "}
                      {item.status}
                      {" · v"}
                      {item.current_version}
                      {" · "}
                      {item.source_type}
                    </p>
                    <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
                      {item.description || "No description."}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {item.document_id ? (
                      <Button asChild variant="outline">
                        <Link href={adminUrl(`/builder/${item.document_id}/edit`)}>Open in Visual Builder</Link>
                      </Button>
                    ) : null}
                    {canPublishComponents ? (
                      <Button onClick={togglePublish}>
                        {item.status === "published" ? "Unpublish" : "Publish"}
                      </Button>
                    ) : null}
                  </div>
                </div>
                {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
                <section className="space-y-2 rounded-lg border p-4">
                  <h2 className="font-medium">Ownership / source</h2>
                  <dl className="grid gap-2 text-sm md:grid-cols-2">
                    <div>
                      <span className="text-muted-foreground">Component key:</span> {item.component_key}
                    </div>
                    <div>
                      <span className="text-muted-foreground">Source:</span> {item.source_type}
                    </div>
                    <div>
                      <span className="text-muted-foreground">Marketplace package:</span>{" "}
                      {item.marketplace_package_key || "—"}
                    </div>
                    <div>
                      <span className="text-muted-foreground">Marketplace version:</span>{" "}
                      {item.marketplace_package_version || "—"}
                    </div>
                  </dl>
                </section>
                <section className="space-y-3 rounded-lg border p-4">
                  <h2 className="font-medium">Versions</h2>
                  {item.versions?.length ? (
                    <ul className="divide-y text-sm">
                      {each(item.versions, (version, __index) => (
                        <li key={version.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                          <div>
                            <p>{version.version}</p>
                            <p className="text-muted-foreground">{version.note || "No note"}</p>
                          </div>
                          {canUpdateComponents ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={($event: any) => {
                                restore(version.id);
                              }}
                            >
                              {" Restore "}
                            </Button>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">No versions recorded.</p>
                  )}
                </section>
              </>
            ) : null}
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Show;
