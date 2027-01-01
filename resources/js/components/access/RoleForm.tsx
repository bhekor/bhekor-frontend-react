import { screen, viewValues } from "@/model";
import InputError from "@/components/InputError";
import { Button } from "@/components/controls";
import { Input } from "@/components/controls";
import { Label } from "@/components/controls";
import { Textarea } from "@/components/controls";
import { slugify } from "@/lib/slug";
import { field, observe } from "@/model";

const RoleForm = screen(function RoleFormController(ctx) {
  const props = ctx.inputs<{
    mode: "create" | "edit";
    initial?: { key: string; name: string; description: string | null };
    systemLocked?: boolean;
    saving?: boolean;
    errors?: Record<string, string>;
  }>();
  const emit = ctx.emit;
  const form = field({
    key: props.initial?.key ?? "",
    name: props.initial?.name ?? "",
    description: props.initial?.description ?? "",
  });
  const keyManual = field(props.mode === "edit");
  observe(
    () => props.initial,
    (value) => {
      if (!value) {
        return;
      }
      form.value = {
        key: value.key,
        name: value.name,
        description: value.description ?? "",
      };
      keyManual.value = true;
    },
  );
  function onNameInput(value: string | number) {
    form.value.name = String(value);
    if (!keyManual.value && props.mode === "create") {
      form.value.key = slugify(form.value.name).replace(/-/g, "_").slice(0, 64);
    }
  }
  function submit() {
    emit("submit", {
      key: form.value.key,
      name: form.value.name,
      description: form.value.description || null,
    });
  }
  const bindings = { props, emit, form, keyManual };
  return ($slots) => {
    const { props, emit, form, keyManual } = viewValues(bindings);
    const { mode, initial, systemLocked, saving, errors } = props;
    return (
      <>
        <form
          className="space-y-4"
          onSubmit={($event: any) => {
            $event.preventDefault();
            (submit as Function)($event);
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="role-name">Name</Label>
              <Input id="role-name" modelValue={form.name} required onUpdateModelValue={onNameInput} />
              <InputError message={errors?.name} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="role-key">Key</Label>
              <Input
                id="role-key"
                modelValue={form.key}
                onUpdateModelValue={(arg: any) => {
                  (($value: any) => {
                    form.key = $value;
                  })(arg);
                  (
                    (($event: any) => {
                      bindings.keyManual.value = true;
                    }) as Function
                  )(arg);
                }}
                disabled={systemLocked || mode === "edit"}
                required
              />
              {systemLocked || mode === "edit" ? (
                <p className="text-xs text-muted-foreground">
                  {" Role keys cannot be changed after creation"}
                  {systemLocked ? " for system roles" : ""}
                  {". "}
                </p>
              ) : null}
              <InputError message={errors?.key} />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="role-description">Description</Label>
            <Textarea
              id="role-description"
              modelValue={form.description}
              onUpdateModelValue={($value: any) => {
                form.description = $value;
              }}
              rows={3}
            />
            <InputError message={errors?.description} />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save role"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={($event: any) => {
                emit("cancel");
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      </>
    );
  };
});
export default RoleForm;
