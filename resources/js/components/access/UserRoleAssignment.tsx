import { screen, viewValues, each } from "@/model";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import type { RoleItem, UserRoleSummary } from "@/types/identity";
import { derived, field, observe } from "@/model";

const UserRoleAssignment = screen(function UserRoleAssignmentController(ctx) {
  const props = ctx.inputs<{
    roles: RoleItem[];
    assigned: UserRoleSummary[];
    disabled?: boolean;
    saving?: boolean;
  }>();
  const emit = ctx.emit;
  const draft = field<string[]>([]);
  observe(
    () => props.assigned,
    (value) => {
      draft.value = value.map((role) => role.key);
    },
    { immediate: true },
  );
  const dirty = derived(() => {
    const current = [...props.assigned.map((role) => role.key)].sort().join(",");
    const next = [...draft.value].sort().join(",");
    return current !== next;
  });
  function toggle(key: string, checked: boolean | "indeterminate") {
    const on = checked === true;
    if (on) {
      draft.value = [...new Set([...draft.value, key])];
      return;
    }
    draft.value = draft.value.filter((item) => item !== key);
  }
  const bindings = { props, emit, draft, dirty };
  return ($slots) => {
    const { props, emit, draft, dirty } = viewValues(bindings);
    const { roles, assigned, disabled, saving } = props;
    return (
      <>
        <section className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-medium">Assigned roles</h3>
              <p className="text-sm text-muted-foreground">
                Roles contribute their permissions to the user’s effective access.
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
              {saving ? "Saving…" : "Save roles"}
            </Button>
          </div>
          <ul className="space-y-2 rounded-xl border border-sidebar-border/70 p-3 dark:border-sidebar-border">
            {each(roles, (role, __index) => (
              <li key={role.id} className="flex items-start gap-3">
                <Checkbox
                  className="mt-0.5"
                  checked={draft.includes(role.key)}
                  disabled={disabled}
                  onUpdateChecked={(value: boolean) => toggle(role.key, value)}
                />
                <div>
                  <p className="text-sm font-medium">
                    {role.name}{" "}
                    {role.is_system ? (
                      <span className="ml-2 inline-flex rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
                        {" System "}
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    <code>{role.key}</code>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </>
    );
  };
});
export default UserRoleAssignment;
