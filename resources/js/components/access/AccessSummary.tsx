import { screen, viewValues, each } from "@/model";
import type { UserAccess } from "@/types/identity";
import { derived } from "@/model";

const AccessSummary = screen(function AccessSummaryController(ctx) {
  const props = ctx.inputs<{
    access: UserAccess;
  }>();
  const direct = derived(() => new Set(props.access.direct_permissions ?? []));
  const effectiveRows = derived(() =>
    (props.access.effective_permissions ?? []).map((key) => ({
      key,
      source: direct.value.has(key) ? ("direct" as const) : ("role" as const),
    })),
  );
  const bindings = { props, direct, effectiveRows };
  return ($slots) => {
    const { props, direct, effectiveRows } = viewValues(bindings);
    const { access } = props;
    return (
      <>
        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-medium">{access.name}</h3>
            <p className="text-sm text-muted-foreground">{access.email}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {" Public ID: "}
              <code>{access.id}</code>
              {access.is_active === false ? (
                <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs">Inactive</span>
              ) : access.is_active === true ? (
                <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-xs text-primary">Active</span>
              ) : null}
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-sidebar-border/70 p-3 dark:border-sidebar-border">
              <p className="text-xs text-muted-foreground">Roles</p>
              <p className="text-lg font-semibold tabular-nums">{access.roles?.length ?? 0}</p>
            </div>
            <div className="rounded-xl border border-sidebar-border/70 p-3 dark:border-sidebar-border">
              <p className="text-xs text-muted-foreground">Direct grants</p>
              <p className="text-lg font-semibold tabular-nums">{access.direct_permissions?.length ?? 0}</p>
            </div>
            <div className="rounded-xl border border-sidebar-border/70 p-3 dark:border-sidebar-border">
              <p className="text-xs text-muted-foreground">Effective permissions</p>
              <p className="text-lg font-semibold tabular-nums">{access.effective_permissions.length}</p>
            </div>
          </div>
          <div>
            <h4 className="mb-2 text-sm font-medium">Effective permissions</h4>
            {effectiveRows.length ? (
              <ul className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-sidebar-border/70 p-3 dark:border-sidebar-border">
                {each(effectiveRows, (row, __index) => (
                  <li key={row.key} className="flex items-center justify-between gap-3 text-sm">
                    <code className="text-xs">{row.key}</code>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {row.source === "direct" ? "Direct grant" : "Via role"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No effective permissions.</p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              {
                " “Via role” means the permission is present in effective access and is not listed as a direct grant. A permission may also be covered by both a role and a direct grant; the API marks it as a direct grant in that case. "
              }
            </p>
          </div>
        </div>
      </>
    );
  };
});
export default AccessSummary;
