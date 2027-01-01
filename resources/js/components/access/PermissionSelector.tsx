import { screen, viewValues, each } from "@/model";
import { Button } from "@/components/controls";
import { Checkbox } from "@/components/controls";
import { Input } from "@/components/controls";
import type { PermissionGroupItem } from "@/types/identity";
import { derived, field } from "@/model";

const PermissionSelector = screen(function PermissionSelectorController(ctx) {
  const props = ctx.inputs<{
    groups: PermissionGroupItem[];
    modelValue: string[];
    disabled?: boolean;
    /** When set, only these permission keys may be toggled on (actor must hold them). */
    grantableKeys?: string[] | null;
  }>();
  const emit = ctx.emit;
  const search = field("");
  const selected = derived(() => new Set(props.modelValue));
  const filteredGroups = derived(() => {
    const q = search.value.trim().toLowerCase();
    return props.groups
      .map((group) => {
        const permissions = (group.permissions ?? []).filter((permission) => {
          if (!q) {
            return true;
          }
          return (
            permission.name.toLowerCase().includes(q) ||
            permission.key.toLowerCase().includes(q) ||
            (permission.description ?? "").toLowerCase().includes(q)
          );
        });
        return { ...group, permissions };
      })
      .filter((group) => (group.permissions?.length ?? 0) > 0);
  });
  const selectedCount = derived(() => props.modelValue.length);
  function canGrant(key: string): boolean {
    if (!props.grantableKeys) {
      return true;
    }
    return props.grantableKeys.includes(key);
  }
  function setSelected(next: string[]) {
    emit("update:modelValue", Array.from(new Set(next)).sort());
  }
  function toggle(key: string, checked: boolean | "indeterminate") {
    const on = checked === true;
    if (on && !canGrant(key)) {
      return;
    }
    if (on) {
      setSelected([...props.modelValue, key]);
      return;
    }
    setSelected(props.modelValue.filter((item) => item !== key));
  }
  function selectGroup(group: PermissionGroupItem, on: boolean) {
    const keys = (group.permissions ?? [])
      .map((permission) => permission.key)
      .filter((key) => (on ? canGrant(key) : true));
    if (on) {
      setSelected([...props.modelValue, ...keys]);
      return;
    }
    const remove = new Set(keys);
    setSelected(props.modelValue.filter((key) => !remove.has(key)));
  }
  function groupSelectedCount(group: PermissionGroupItem): number {
    return (group.permissions ?? []).filter((permission) => selected.value.has(permission.key)).length;
  }
  const bindings = { props, emit, search, selected, filteredGroups, selectedCount };
  return ($slots) => {
    const { props, emit, search, selected, filteredGroups, selectedCount } = viewValues(bindings);
    const { groups, modelValue, disabled, grantableKeys } = props;
    return (
      <>
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Input
              modelValue={search}
              onUpdateModelValue={($value: any) => {
                bindings.search.value = $value;
              }}
              className="max-w-sm"
              placeholder="Search permissions…"
              disabled={disabled}
            />
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{selectedCount}</span>
              {" selected "}
            </p>
          </div>
          {!filteredGroups.length ? (
            <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
              {" No permissions match your search. "}
            </div>
          ) : null}
          {each(filteredGroups, (group, __index) => (
            <section
              key={group.key}
              className="space-y-3 rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-medium">{group.name}</h3>
                  <p className="text-xs text-muted-foreground">
                    <code>{group.key}</code>
                    {" · "}
                    {groupSelectedCount(group)}/{group.permissions?.length ?? 0}
                    {" selected "}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={disabled}
                    onClick={($event: any) => {
                      selectGroup(group, true);
                    }}
                  >
                    {" Select all "}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={disabled}
                    onClick={($event: any) => {
                      selectGroup(group, false);
                    }}
                  >
                    {" Clear "}
                  </Button>
                </div>
              </div>
              <ul className="space-y-2">
                {each(group.permissions, (permission, __index) => (
                  <li
                    key={permission.key}
                    className="flex items-start gap-3 rounded-md px-1 py-1.5 hover:bg-muted/40"
                  >
                    <Checkbox
                      className="mt-0.5"
                      checked={selected.has(permission.key)}
                      disabled={disabled || (!selected.has(permission.key) && !canGrant(permission.key))}
                      onUpdateChecked={(value: boolean) => toggle(permission.key, value)}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{permission.name}</p>
                      <p className="text-xs text-muted-foreground">
                        <code>{permission.key}</code>
                      </p>
                      {permission.description ? (
                        <p className="mt-0.5 text-xs text-muted-foreground">{permission.description}</p>
                      ) : null}
                      {grantableKeys && !canGrant(permission.key) && !selected.has(permission.key) ? (
                        <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-200">
                          {" You cannot grant a permission you do not hold. "}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </>
    );
  };
});
export default PermissionSelector;
