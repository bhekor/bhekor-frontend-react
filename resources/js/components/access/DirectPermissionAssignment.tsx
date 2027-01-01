import { screen, viewValues } from "@/model";
import PermissionSelector from "@/components/access/PermissionSelector";
import { Button } from "@/components/controls";
import type { PermissionGroupItem } from "@/types/identity";
import { derived, field, observe } from "@/model";

const DirectPermissionAssignment = screen(function DirectPermissionAssignmentController(ctx) {
  const props = ctx.inputs<{
    groups: PermissionGroupItem[];
    assigned: string[];
    grantableKeys?: string[] | null;
    disabled?: boolean;
    saving?: boolean;
  }>();
  const emit = ctx.emit;
  const draft = field<string[]>([]);
  observe(
    () => props.assigned,
    (value) => {
      draft.value = [...value];
    },
    { immediate: true },
  );
  const dirty = derived(() => {
    const current = [...props.assigned].sort().join(",");
    const next = [...draft.value].sort().join(",");
    return current !== next;
  });
  const bindings = { props, emit, draft, dirty };
  return ($slots) => {
    const { props, emit, draft, dirty } = viewValues(bindings);
    const { groups, assigned, grantableKeys, disabled, saving } = props;
    return (
      <>
        <section className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-medium">Direct permission grants</h3>
              <p className="text-sm text-muted-foreground">
                {
                  " Exceptional grants assigned to this user outside of roles. Saving replaces the full direct-grant set. "
                }
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={disabled || saving || !dirty}
              onClick={($event: any) => {
                emit("save", [...draft]);
              }}
            >
              {saving ? "Saving…" : "Save direct grants"}
            </Button>
          </div>
          <PermissionSelector
            modelValue={draft}
            onUpdateModelValue={($value: any) => {
              bindings.draft.value = $value;
            }}
            groups={groups}
            disabled={disabled || saving}
            grantableKeys={grantableKeys}
          />
        </section>
      </>
    );
  };
});
export default DirectPermissionAssignment;
