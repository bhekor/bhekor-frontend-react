import { screen, viewValues, each } from "@/model";
import { Button } from "@/components/controls";
import { Input } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import {
  listBuilderComponents,
  publishBuilderComponent,
  unpublishBuilderComponent,
} from "@/lib/builder-components-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BreadcrumbItem } from "@/types";
import type { BuilderComponent } from "@/types/builder-components";
import { Head, Link } from "@inertiajs/react";

import { mount, field } from "@/model";

const Index = screen(function IndexController(ctx) {
  const { canViewComponents, canPublishComponents } = useCmsPermissions();
  const breadcrumbs: BreadcrumbItem[] = [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Builder", href: adminUrl("/builder") },
    { title: "Components", href: adminUrl("/builder/components") },
  ];
  const items = field<BuilderComponent[]>([]);
  const loading = field(true);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const search = field("");
  const category = field("");
  const actingId = field<string | null>(null);
  async function load() {
    if (!canViewComponents.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      const result = await listBuilderComponents({
        q: search.value || undefined,
        category: category.value || undefined,
        perPage: 50,
      });
      items.value = result.items;
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load components.";
      }
    } finally {
      loading.value = false;
    }
  }
  async function togglePublish(item: BuilderComponent) {
    actingId.value = item.id;
    try {
      if (item.status === "published") {
        await unpublishBuilderComponent(item.id);
        toast.success(`“${item.name}” unpublished.`);
      } else {
        await publishBuilderComponent(item.id);
        toast.success(`“${item.name}” published.`);
      }
      await load();
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Publish update failed.";
      notifyApiError(err, { fallback: "Publish update failed.", dedupeKey: "component-publish" });
    } finally {
      actingId.value = null;
    }
  }
  mount(() => {
    void load();
  });
  const bindings = {
    canViewComponents,
    canPublishComponents,
    breadcrumbs,
    items,
    loading,
    forbidden,
    error,
    search,
    category,
    actingId,
  };
  return ($slots) => {
    const {
      canViewComponents,
      canPublishComponents,
      breadcrumbs,
      items,
      loading,
      forbidden,
      error,
      search,
      category,
      actingId,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Reusable components" />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="flex flex-col gap-6 p-4 md:p-6">
            <div>
              <h1 className="text-[22px] font-semibold tracking-tight">Reusable components</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {
                  " Library of Builder document snapshots. Insertions into pages are copies; library updates do not rewrite pages. "
                }
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Input
                modelValue={search}
                onUpdateModelValue={($value: any) => {
                  bindings.search.value = $value;
                }}
                className="max-w-xs"
                placeholder="Search"
                onKeyUp={($event: any) => {
                  if ($event.key !== "Enter") return;
                  (load as Function)($event);
                }}
              />
              <select
                value={category ?? ""}
                onChange={($event: any) => {
                  bindings.category.value = $event.target.value;
                }}
                className="h-9 rounded-md border bg-background px-3 text-sm"
              >
                <option value="">All categories</option>
                <option value="section">section</option>
                <option value="container">container</option>
                <option value="content_block">content_block</option>
                <option value="reusable_layout">reusable_layout</option>
                <option value="custom">custom</option>
              </select>
              <Button variant="secondary" onClick={load}>
                Search
              </Button>
            </div>
            {forbidden ? (
              <p className="text-sm text-destructive">You do not have permission to view components.</p>
            ) : error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : null}
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : !forbidden && items.length === 0 ? (
              <div className="text-sm text-muted-foreground">
                {" No components yet. Save a selection from the Visual Builder. "}
              </div>
            ) : !forbidden ? (
              <ul className="divide-y rounded-lg border">
                {each(items, (item, __index) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <Link
                        href={adminUrl(`/builder/components/${item.id}`)}
                        className="font-medium hover:underline"
                      >
                        {item.name}
                      </Link>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {item.category}
                        {" · "}
                        {item.status}
                        {" · v"}
                        {item.current_version}
                        {" · "}
                        {item.source_type}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {item.document_id ? (
                        <Button asChild size="sm" variant="outline">
                          <Link href={adminUrl(`/builder/${item.document_id}/edit`)}>Edit document</Link>
                        </Button>
                      ) : null}
                      {canPublishComponents ? (
                        <Button
                          size="sm"
                          disabled={actingId === item.id}
                          onClick={($event: any) => {
                            togglePublish(item);
                          }}
                        >
                          {item.status === "published" ? "Unpublish" : "Publish"}
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Index;
