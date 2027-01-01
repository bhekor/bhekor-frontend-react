import { screen, viewValues, each } from "@/model";
import InputError from "@/components/InputError";
import MediaPicker from "@/components/media/MediaPicker";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Textarea } from "@/components/controls";
import type { FieldDefinition } from "@/types/content";
import type { ContentMediaAssociation } from "@/types/media";
import { derived, field } from "@/model";

const CustomFieldsForm = screen(function CustomFieldsFormController(ctx) {
  const props = ctx.inputs<{
    definitions: FieldDefinition[];
    modelValue: Record<string, unknown>;
    errors?: Record<string, string>;
    disabled?: boolean;
    /** Hide the built-in heading when the parent supplies its own section title. */
    bare?: boolean;
  }>();
  const emit = ctx.emit;
  const mediaOpen = field(false);
  const mediaFieldKey = field<string | null>(null);
  const ordered = derived(() =>
    [...props.definitions].sort((a, b) => a.sort_order - b.sort_order || a.label.localeCompare(b.label)),
  );
  const grouped = derived(() => {
    const map = new Map<string, FieldDefinition[]>();
    for (const field of ordered.value) {
      const group = field.group?.trim() || "Fields";
      const list = map.get(group) ?? [];
      list.push(field);
      map.set(group, list);
    }
    return [...map.entries()];
  });
  function setField(key: string, value: unknown) {
    emit("update:modelValue", {
      ...props.modelValue,
      [key]: value,
    });
  }
  function fieldError(key: string): string | undefined {
    return props.errors?.[`fields.${key}`] ?? props.errors?.[key];
  }
  function choices(field: FieldDefinition): string[] {
    const settings = field.settings as { choices?: string[] } | undefined;
    return Array.isArray(settings?.choices) ? settings.choices : [];
  }
  function jsonDisplay(value: unknown): string {
    if (typeof value === "string") {
      return value;
    }
    try {
      return JSON.stringify(value ?? {}, null, 2);
    } catch {
      return "";
    }
  }
  function onJsonInput(key: string, raw: string | number) {
    const text = String(raw);
    try {
      setField(key, JSON.parse(text));
    } catch {
      setField(key, text);
    }
  }
  function openMedia(key: string) {
    mediaFieldKey.value = key;
    mediaOpen.value = true;
  }
  function onMediaConfirm(items: ContentMediaAssociation[]) {
    mediaOpen.value = false;
    if (!mediaFieldKey.value) {
      return;
    }
    setField(mediaFieldKey.value, items[0]?.id ?? null);
  }
  const bindings = { props, emit, mediaOpen, mediaFieldKey, ordered, grouped };
  return ($slots) => {
    const { props, emit, mediaOpen, mediaFieldKey, ordered, grouped } = viewValues(bindings);
    const { definitions, modelValue, errors, disabled, bare } = props;
    return (
      <>
        {ordered.length ? (
          <div className="space-y-6">
            {!bare ? (
              <div>
                <h3 className="text-sm font-medium">Custom fields</h3>
                <p className="text-sm text-muted-foreground">Fields defined for this content type.</p>
              </div>
            ) : null}
            {each(grouped, ([groupName, fields]) => (
              <section key={groupName} className="space-y-5">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {groupName}
                </h4>
                {each(fields, (field, __index) => (
                  <div key={field.key} className="grid gap-2">
                    <Label htmlFor={`field-${field.key}`}>
                      {field.label} {field.required ? <span className="text-destructive">*</span> : null}
                    </Label>
                    {field.help_text ? <p className="text-xs text-muted-foreground">{field.help_text}</p> : null}
                    {field.data_type === "text" || field.data_type === "email" || field.data_type === "url" ? (
                      <Input
                        id={`field-${field.key}`}
                        type={field.data_type === "email" ? "email" : field.data_type === "url" ? "url" : "text"}
                        modelValue={(modelValue[field.key] as string | number | undefined) ?? ""}
                        disabled={disabled}
                        onUpdateModelValue={($event: any) => {
                          setField(field.key, $event);
                        }}
                      />
                    ) : field.data_type === "long_text" ? (
                      <Textarea
                        id={`field-${field.key}`}
                        rows={5}
                        modelValue={(modelValue[field.key] as string | number | undefined) ?? ""}
                        disabled={disabled}
                        onUpdateModelValue={($event: any) => {
                          setField(field.key, $event);
                        }}
                      />
                    ) : field.data_type === "integer" || field.data_type === "decimal" ? (
                      <Input
                        id={`field-${field.key}`}
                        type="number"
                        step={field.data_type === "integer" ? "1" : "any"}
                        modelValue={(modelValue[field.key] as string | number | undefined) ?? ""}
                        disabled={disabled}
                        onUpdateModelValue={($event: any) => {
                          setField(
                            field.key,
                            $event === ""
                              ? null
                              : field.data_type === "integer"
                                ? Number.parseInt(String($event), 10)
                                : Number($event),
                          );
                        }}
                      />
                    ) : field.data_type === "boolean" ? (
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id={`field-${field.key}`}
                          checked={Boolean(modelValue[field.key])}
                          disabled={disabled}
                          onUpdateChecked={($event: any) => {
                            setField(field.key, Boolean($event));
                          }}
                        />
                        <Label htmlFor={`field-${field.key}`} className="font-normal text-muted-foreground">
                          Enabled
                        </Label>
                      </div>
                    ) : field.data_type === "date" ? (
                      <Input
                        id={`field-${field.key}`}
                        type="date"
                        modelValue={(modelValue[field.key] as string | number | undefined) ?? ""}
                        disabled={disabled}
                        onUpdateModelValue={($event: any) => {
                          setField(field.key, $event);
                        }}
                      />
                    ) : field.data_type === "select" ? (
                      <select
                        id={`field-${field.key}`}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                        value={(modelValue[field.key] as string | undefined) ?? ""}
                        disabled={disabled}
                        onChange={($event: any) => {
                          setField(field.key, ($event.target as HTMLSelectElement).value || null);
                        }}
                      >
                        <option value="">Select…</option>
                        {each(choices(field), (choice, __index) => (
                          <option key={choice} value={choice}>
                            {choice}
                          </option>
                        ))}
                      </select>
                    ) : field.data_type === "media" ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="text-xs text-muted-foreground">
                          {(modelValue[field.key] as string) || "No media"}
                        </code>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={disabled}
                          onClick={($event: any) => {
                            openMedia(field.key);
                          }}
                        >
                          Choose media
                        </Button>
                        {modelValue[field.key] ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={disabled}
                            onClick={($event: any) => {
                              setField(field.key, null);
                            }}
                          >
                            {" Clear "}
                          </Button>
                        ) : null}
                      </div>
                    ) : field.data_type === "json" ? (
                      <Textarea
                        id={`field-${field.key}`}
                        rows={6}
                        className="font-mono text-xs"
                        modelValue={jsonDisplay(modelValue[field.key])}
                        disabled={disabled}
                        onUpdateModelValue={($event: any) => {
                          onJsonInput(field.key, $event);
                        }}
                      />
                    ) : (
                      <Input
                        id={`field-${field.key}`}
                        modelValue={(modelValue[field.key] as string | number | undefined) ?? ""}
                        disabled={disabled}
                        onUpdateModelValue={($event: any) => {
                          setField(field.key, $event);
                        }}
                      />
                    )}
                    <InputError message={fieldError(field.key)} />
                  </div>
                ))}
              </section>
            ))}
            <MediaPicker
              open={mediaOpen}
              multiple={false}
              onUpdateOpen={($event: any) => {
                bindings.mediaOpen.value = $event;
              }}
              onConfirm={onMediaConfirm}
            />
          </div>
        ) : null}
      </>
    );
  };
});
export default CustomFieldsForm;
