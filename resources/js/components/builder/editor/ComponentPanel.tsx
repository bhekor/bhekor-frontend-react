import { screen, viewValues, each } from "@/model";
import { Button } from "@/components/controls";
import { Input } from "@/components/controls";
import { ApiClientError } from "@/lib/api";
import { listBuilderComponents } from "@/lib/builder-components-api";
import type { BuilderComponent } from "@/types/builder-components";
import { mount, field, observe } from "@/model";

const ComponentPanel = screen(function ComponentPanelController(ctx) {
  const inputProps = ctx.inputs<{
    disabled?: boolean;
  }>();
  const emit = ctx.emit;
  const items = field<BuilderComponent[]>([]);
  const loading = field(true);
  const error = field<string | null>(null);
  const search = field("");
  const category = field("");
  const categories = [
    { value: "", label: "All categories" },
    { value: "section", label: "Section" },
    { value: "container", label: "Container" },
    { value: "content_block", label: "Content block" },
    { value: "reusable_layout", label: "Reusable layout" },
    { value: "custom", label: "Custom" },
  ];
  async function load() {
    loading.value = true;
    error.value = null;
    try {
      const result = await listBuilderComponents({
        q: search.value || undefined,
        category: category.value || undefined,
        publishedOnly: true,
        perPage: 50,
      });
      items.value = result.items;
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to load components.";
    } finally {
      loading.value = false;
    }
  }
  observe(category, () => {
    void load();
  });
  mount(() => {
    void load();
  });
  const bindings = { emit, items, loading, error, search, category, categories };
  return ($slots) => {
    const { emit, items, loading, error, search, category, categories } = viewValues(bindings);
    const { disabled } = inputProps;
    return (
      <>
        <div className="space-y-3 p-3">
          <p className="text-xs text-muted-foreground">
            {
              " Insert published reusable components as snapshots. Updating a library component does not change pages already using it. "
            }
          </p>
          <Input
            modelValue={search}
            onUpdateModelValue={($value: any) => {
              bindings.search.value = $value;
            }}
            placeholder="Search components"
            className="h-8"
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
            className="h-8 w-full rounded-md border bg-background px-2 text-sm"
          >
            {each(categories, (option, __index) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <Button size="sm" variant="secondary" className="w-full" onClick={load}>
            Search
          </Button>
          {error ? (
            <p className="text-xs text-destructive">{error}</p>
          ) : loading ? (
            <p className="text-xs text-muted-foreground">Loading…</p>
          ) : items.length === 0 ? (
            <p className="text-xs text-muted-foreground">No published components found.</p>
          ) : (
            <ul className="space-y-2">
              {each(items, (item, __index) => (
                <li key={item.id} className="rounded-lg border border-sidebar-border/70 bg-background p-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {item.category}
                        {" · v"}
                        {item.current_version}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={disabled}
                      onClick={($event: any) => {
                        emit("insert", item.id);
                      }}
                    >
                      Insert
                    </Button>
                  </div>
                  {item.description ? (
                    <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{item.description}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </>
    );
  };
});
export default ComponentPanel;
