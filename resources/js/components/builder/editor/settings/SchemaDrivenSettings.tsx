import { Checkbox } from "@/components/ui/checkbox/Checkbox";
import { screen, viewValues, each } from "@/model";
import FontFamilyPicker from "@/components/FontFamilyPicker";
import MediaPicker from "@/components/media/MediaPicker";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Textarea } from "@/components/controls";
import type { ContentMediaAssociation } from "@/types/media";
import { derived, field } from "@/model";

const SchemaDrivenSettings = screen(function SchemaDrivenSettingsController(ctx) {
  type JsonSchemaProperty = {
    type?: string;
    title?: string;
    description?: string;
    enum?: Array<string | number | boolean>;
    format?: string;
    "x-control"?: string;
    minimum?: number;
    maximum?: number;
  };
  const props = ctx.inputs<{
    schema: Record<string, unknown>;
    settings: Record<string, unknown>;
    disabled?: boolean;
  }>();
  const emit = ctx.emit;
  const mediaKey = field<string | null>(null);
  const pickerOpen = field(false);
  const properties = derived(() => {
    const schemaProps = (props.schema.properties ?? {}) as Record<string, JsonSchemaProperty>;
    return Object.entries(schemaProps).map(([key, property]) => ({
      key,
      property,
      control: resolveControl(property),
      label: property.title || key.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase()),
      description: property.description || null,
    }));
  });
  function resolveControl(property: JsonSchemaProperty): string {
    if (property["x-control"]) {
      return property["x-control"];
    }
    if (property.enum) {
      return "select";
    }
    if (property.format === "uri" || property.format === "url") {
      return "url";
    }
    if (property.format === "uuid" || property.format === "media") {
      return "media";
    }
    if (property.type === "boolean") {
      return "boolean";
    }
    if (property.type === "number" || property.type === "integer") {
      return "number";
    }
    if (property["x-control"] === "textarea" || property.format === "textarea") {
      return "textarea";
    }
    return "text";
  }
  function valueOf(key: string): unknown {
    return props.settings?.[key];
  }
  function onMediaConfirm(items: ContentMediaAssociation[]) {
    if (!mediaKey.value) {
      return;
    }
    const item = items[0];
    emit("updateSettings", { [mediaKey.value]: item?.id ?? null });
    mediaKey.value = null;
    pickerOpen.value = false;
  }
  function openMedia(key: string) {
    mediaKey.value = key;
    pickerOpen.value = true;
  }
  const mediaSelected = derived<ContentMediaAssociation[]>(() => {
    if (!mediaKey.value) {
      return [];
    }
    const id = valueOf(mediaKey.value);
    if (typeof id !== "string" || !id) {
      return [];
    }
    return [{ id, role: "attachment", sort_order: 0 }];
  });
  const bindings = { props, emit, mediaKey, pickerOpen, properties, mediaSelected };
  return ($slots) => {
    const { props, emit, mediaKey, pickerOpen, properties, mediaSelected } = viewValues(bindings);
    const { schema, settings, disabled } = props;
    return (
      <>
        <div className="space-y-3">
          {properties.length === 0 ? (
            <p className="text-sm text-muted-foreground">This widget has no configurable settings.</p>
          ) : null}
          {each(properties, (field, __index) => (
            <div key={field.key} className="space-y-1">
              <Label className="text-xs">{field.label}</Label>
              {field.description ? <p className="text-[11px] text-muted-foreground">{field.description}</p> : null}
              {field.control === "textarea" ? (
                <Textarea
                  rows={3}
                  aria-label={field.label}
                  modelValue={String(valueOf(field.key) ?? "")}
                  disabled={disabled}
                  onUpdateModelValue={($event: any) => {
                    emit("updateSettings", { [field.key]: String($event) });
                  }}
                />
              ) : field.control === "number" ? (
                <Input
                  className="h-8"
                  type="number"
                  min={field.property.minimum}
                  max={field.property.maximum}
                  aria-label={field.label}
                  modelValue={valueOf(field.key) == null ? "" : String(valueOf(field.key))}
                  disabled={disabled}
                  onUpdateModelValue={($event: any) => {
                    emit("updateSettings", { [field.key]: $event === "" ? null : Number($event) });
                  }}
                />
              ) : field.control === "boolean" ? (
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={Boolean(valueOf(field.key))}
                    disabled={disabled}
                    onChange={($event: any) => {
                      emit("updateSettings", { [field.key]: ($event.target as HTMLInputElement).checked });
                    }}
                  />
                  {" Enabled "}
                </label>
              ) : field.control === "select" ? (
                <select
                  className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                  disabled={disabled}
                  aria-label={field.label}
                  value={String(valueOf(field.key) ?? "")}
                  onChange={($event: any) => {
                    emit("updateSettings", { [field.key]: ($event.target as HTMLSelectElement).value });
                  }}
                >
                  {each(field.property.enum ?? [], (option, __index) => (
                    <option key={String(option)} value={String(option)}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : field.control === "color" ? (
                <Input
                  className="h-8"
                  type="color"
                  aria-label={field.label}
                  modelValue={String(valueOf(field.key) ?? "#000000")}
                  disabled={disabled}
                  onUpdateModelValue={($event: any) => {
                    emit("updateSettings", { [field.key]: String($event) });
                  }}
                />
              ) : field.control === "media" ? (
                <div className="space-y-1">
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {String(valueOf(field.key) || "No media selected")}
                  </p>
                  <button
                    type="button"
                    className="text-xs text-primary underline-offset-2 hover:underline"
                    disabled={disabled}
                    onClick={($event: any) => {
                      openMedia(field.key);
                    }}
                  >
                    {" Choose media "}
                  </button>
                </div>
              ) : /^font[-_]?family$/i.test(field.key) ? (
                <FontFamilyPicker
                  className="h-8 w-full rounded-md border border-input px-2 text-sm"
                  aria-label={field.label}
                  modelValue={String(valueOf(field.key) ?? "")}
                  disabled={disabled}
                  onUpdateModelValue={($event: any) => {
                    emit("updateSettings", { [field.key]: $event });
                  }}
                />
              ) : (
                <Input
                  className="h-8"
                  type={field.control === "url" ? "url" : "text"}
                  aria-label={field.label}
                  modelValue={String(valueOf(field.key) ?? "")}
                  disabled={disabled}
                  onUpdateModelValue={($event: any) => {
                    emit("updateSettings", { [field.key]: String($event) });
                  }}
                />
              )}
            </div>
          ))}
          <MediaPicker
            open={pickerOpen}
            onUpdateOpen={($value: any) => {
              bindings.pickerOpen.value = $value;
            }}
            selected={mediaSelected}
            multiple={false}
            onConfirm={onMediaConfirm}
          />
        </div>
      </>
    );
  };
});
export default SchemaDrivenSettings;
