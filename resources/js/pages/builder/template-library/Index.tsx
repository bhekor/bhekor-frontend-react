import { screen, viewValues, each } from "@/model";
import { Button } from "@/components/controls";
import { Input } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import {
  importTemplateLibraryItem,
  listTemplateLibrary,
  listTemplateLibraryCategories,
  previewTemplateLibraryItem,
} from "@/lib/builder-components-api";
import type { BreadcrumbItem } from "@/types";
import type { TemplateLibraryCategory } from "@/types/builder-components";
import type { ThemeTemplate } from "@/types/theme-builder";
import { Head, Link } from "@inertiajs/react";

import { mount, field } from "@/model";

const Index = screen(function IndexController(ctx) {
  const { canViewTemplates, canCreateTemplates } = useCmsPermissions();
  const breadcrumbs: BreadcrumbItem[] = [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Builder", href: adminUrl("/builder") },
    { title: "Template library", href: adminUrl("/builder/template-library") },
  ];
  const items = field<ThemeTemplate[]>([]);
  const categories = field<TemplateLibraryCategory[]>([]);
  const loading = field(true);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const message = field<string | null>(null);
  const search = field("");
  const category = field("");
  const preview = field<Record<string, unknown> | null>(null);
  const actingId = field<string | null>(null);
  async function load() {
    if (!canViewTemplates.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      const [result, cats] = await Promise.all([
        listTemplateLibrary({
          q: search.value || undefined,
          category: category.value || undefined,
          perPage: 50,
        }),
        listTemplateLibraryCategories(),
      ]);
      items.value = result.items;
      categories.value = cats;
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load template library.";
      }
    } finally {
      loading.value = false;
    }
  }
  async function showPreview(id: string) {
    try {
      preview.value = await previewTemplateLibraryItem(id);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Preview failed.";
    }
  }
  async function importCopy(id: string) {
    if (!canCreateTemplates.value) return;
    actingId.value = id;
    message.value = null;
    try {
      const result = await importTemplateLibraryItem({
        source_template_id: id,
        copy_assignments: false,
      });
      const template = result.template as { id?: string; title?: string } | undefined;
      message.value = `Imported “${template?.title || "template"}” as a new Theme Builder template without overwriting the source.`;
      if (template?.id) {
        // keep user on library; link is available in message context via reload
      }
      await load();
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Import failed.";
    } finally {
      actingId.value = null;
    }
  }
  mount(() => {
    void load();
  });
  const bindings = {
    canViewTemplates,
    canCreateTemplates,
    breadcrumbs,
    items,
    categories,
    loading,
    forbidden,
    error,
    message,
    search,
    category,
    preview,
    actingId,
  };
  return ($slots) => {
    const {
      canViewTemplates,
      canCreateTemplates,
      breadcrumbs,
      items,
      categories,
      loading,
      forbidden,
      error,
      message,
      search,
      category,
      preview,
      actingId,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Template library" />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="flex flex-col gap-6 p-4 md:p-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-[22px] font-semibold tracking-tight">Template library</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {
                    " Browse Theme Builder templates, preview compatibility, and import safe copies without replacing published templates. "
                  }
                </p>
              </div>
              <Button asChild variant="outline">
                <Link href={adminUrl("/builder/templates")}>Theme templates</Link>
              </Button>
            </div>
            <div className="flex flex-wrap gap-3">
              <Input
                modelValue={search}
                onUpdateModelValue={($value: any) => {
                  bindings.search.value = $value;
                }}
                className="max-w-xs"
                placeholder="Search templates"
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
                {each(categories, (entry, __index) => (
                  <option key={entry.key} value={entry.key}>
                    {entry.name}
                  </option>
                ))}
              </select>
              <Button variant="secondary" onClick={load}>
                Search
              </Button>
            </div>
            {forbidden ? (
              <p className="text-sm text-destructive">You do not have permission to view templates.</p>
            ) : error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : null}
            {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : !forbidden && items.length === 0 ? (
              <div className="text-sm text-muted-foreground">No templates found.</div>
            ) : !forbidden ? (
              <ul className="divide-y rounded-lg border">
                {each(items, (item, __index) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <Link
                        href={adminUrl(`/builder/templates/${item.id}`)}
                        className="font-medium hover:underline"
                      >
                        {item.title}
                      </Link>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {String(item.template_kind || item.meta?.template_kind || "template")}
                        {" · "}
                        {item.status}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={($event: any) => {
                          showPreview(item.id);
                        }}
                      >
                        Preview
                      </Button>
                      {canCreateTemplates ? (
                        <Button
                          size="sm"
                          disabled={actingId === item.id}
                          onClick={($event: any) => {
                            importCopy(item.id);
                          }}
                        >
                          {" Import copy "}
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
            {preview ? (
              <section className="space-y-2 rounded-lg border p-4">
                <h2 className="font-medium">Preview / compatibility</h2>
                <pre className="overflow-x-auto rounded bg-muted/50 p-3 text-xs">
                  {JSON.stringify(preview, null, 2)}
                </pre>
              </section>
            ) : null}
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Index;
