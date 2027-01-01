import { screen, viewValues, each } from "@/model";
import { cn as cx } from "@/lib/utils";
import { Button } from "@/components/controls";
import { Input } from "@/components/controls";
import { listContents } from "@/lib/content-api";
import type { ContentItem } from "@/types/content";
import { mount, field, observe } from "@/model";

const ContentPicker = screen(function ContentPickerController(ctx) {
  const props = ctx.inputs<{
    modelValue: string | null;
    disabled?: boolean;
  }>();
  const emit = ctx.emit;
  const q = field("");
  const results = field<ContentItem[]>([]);
  const loading = field(false);
  const error = field<string | null>(null);
  const selectedLabel = field<string | null>(null);
  async function search() {
    loading.value = true;
    error.value = null;
    try {
      const result = await listContents({ q: q.value || undefined, per_page: 10, sort: "-updated_at" });
      results.value = result.items;
    } catch {
      error.value = "Unable to search content.";
      results.value = [];
    } finally {
      loading.value = false;
    }
  }
  function choose(item: ContentItem) {
    selectedLabel.value = item.title;
    emit("update:modelValue", item.id);
    emit("select", item);
  }
  observe(
    () => props.modelValue,
    (value) => {
      if (!value) {
        selectedLabel.value = null;
      }
    },
  );
  mount(search);
  const bindings = { props, emit, q, results, loading, error, selectedLabel };
  return ($slots) => {
    const { props, emit, q, results, loading, error, selectedLabel } = viewValues(bindings);
    const { modelValue, disabled } = props;
    return (
      <>
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              modelValue={q}
              onUpdateModelValue={($value: any) => {
                bindings.q.value = $value;
              }}
              className="flex-1"
              placeholder="Search content…"
              disabled={disabled}
              onKeyUp={($event: any) => {
                if ($event.key !== "Enter") return;
                (search as Function)($event);
              }}
            />
            <Button type="button" variant="secondary" disabled={disabled || loading} onClick={search}>
              {loading ? "Searching…" : "Search"}
            </Button>
          </div>
          {selectedLabel ? (
            <p className="text-sm text-muted-foreground">
              {" Selected: "}
              <span className="font-medium text-foreground">{selectedLabel}</span>
            </p>
          ) : null}
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <ul className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-sidebar-border/70 p-2 dark:border-sidebar-border">
            {each(results, (item, __index) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={cx(
                    "flex w-full flex-col rounded-md px-2 py-1.5 text-left hover:bg-muted/50",
                    cx(modelValue === item.id ? "bg-muted" : ""),
                  )}
                  disabled={disabled}
                  onClick={($event: any) => {
                    choose(item);
                  }}
                >
                  <span className="text-sm font-medium">{item.title}</span>
                  <span className="text-xs text-muted-foreground">
                    <code>{item.slug}</code>
                    {" · "}
                    {item.status}
                  </span>
                </button>
              </li>
            ))}
            {!loading && results.length === 0 ? (
              <li className="px-2 py-3 text-sm text-muted-foreground">No content found.</li>
            ) : null}
          </ul>
        </div>
      </>
    );
  };
});
export default ContentPicker;
