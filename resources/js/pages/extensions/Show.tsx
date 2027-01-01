import { Checkbox } from "@/components/ui/checkbox/Checkbox";
import { screen, viewValues, scopeRef, each } from "@/model";
import { Button } from "@/components/controls";
import { Skeleton } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import {
  activateExtension,
  approveExtensionPermissions,
  deactivateExtension,
  getExtension,
  getExtensionPermissions,
  updateExtension,
} from "@/lib/extensions-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BreadcrumbItem } from "@/types";
import type { ExtensionPackage, ExtensionPermissionSummary } from "@/types/extensions";
import { Head, Link } from "@inertiajs/react";

import { derived, mount, field } from "@/model";

const Show = screen(function ShowController(ctx) {
  const props = ctx.inputs<{ extensionId: string }>();
  const {
    canViewExtensions,
    canActivateExtensions,
    canDeactivateExtensions,
    canUpdateExtensions,
    canApproveExtensionPermissions,
  } = useCmsPermissions();
  const extension = field<ExtensionPackage | null>(null);
  const permissionSummary = field<ExtensionPermissionSummary | null>(null);
  const selectedApprovals = field<string[]>([]);
  const loading = field(true);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const acting = field(false);
  const fileInput = field<HTMLInputElement | null>(null);
  const breadcrumbs = derived<BreadcrumbItem[]>(() => [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Extensions", href: adminUrl("/extensions") },
    { title: extension.value?.name ?? "Extension", href: adminUrl(`/extensions/${props.extensionId}`) },
  ]);
  async function load() {
    if (!canViewExtensions.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      extension.value = await getExtension(props.extensionId);
      permissionSummary.value = await getExtensionPermissions(props.extensionId);
      selectedApprovals.value = [...(permissionSummary.value.approved || [])];
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        forbidden.value = true;
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load extension.";
      }
    } finally {
      loading.value = false;
    }
  }
  function toggleApproval(key: string) {
    if (selectedApprovals.value.includes(key)) {
      selectedApprovals.value = selectedApprovals.value.filter((item) => item !== key);
    } else {
      selectedApprovals.value = [...selectedApprovals.value, key];
    }
  }
  async function saveApprovals() {
    if (!extension.value || !canApproveExtensionPermissions.value) {
      return;
    }
    acting.value = true;
    error.value = null;
    try {
      const result = await approveExtensionPermissions(extension.value.id, selectedApprovals.value);
      extension.value = result.extension;
      permissionSummary.value = result.permissions;
      toast.success("Extension permissions updated.");
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Permission approval failed.";
      notifyApiError(err, { fallback: "Permission approval failed.", dedupeKey: "extension-permissions" });
    } finally {
      acting.value = false;
    }
  }
  async function activate() {
    if (!extension.value) return;
    acting.value = true;
    try {
      extension.value = await activateExtension(extension.value.id);
      permissionSummary.value = await getExtensionPermissions(extension.value.id);
      toast.success("Extension activated.");
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Activation failed.";
      notifyApiError(err, { fallback: "Activation failed.", dedupeKey: "extension-show-activate" });
    } finally {
      acting.value = false;
    }
  }
  async function deactivate() {
    if (!extension.value) return;
    acting.value = true;
    try {
      extension.value = await deactivateExtension(extension.value.id);
      toast.success("Extension deactivated.");
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Deactivation failed.";
      notifyApiError(err, { fallback: "Deactivation failed.", dedupeKey: "extension-show-deactivate" });
    } finally {
      acting.value = false;
    }
  }
  async function onUpdate(event: Event) {
    const input = event.target as HTMLInputElement;
    const selected = input.files?.[0];
    if (!selected || !extension.value || !canUpdateExtensions.value) {
      return;
    }
    acting.value = true;
    error.value = null;
    try {
      const result = await updateExtension(extension.value.id, selected);
      extension.value = result.extension;
      permissionSummary.value = await getExtensionPermissions(extension.value.id);
      selectedApprovals.value = [...(permissionSummary.value.approved || [])];
      toast.success("Extension package updated.");
    } catch (err) {
      error.value =
        err instanceof ApiClientError
          ? err.message
          : ((err as { error?: { message?: string } })?.error?.message ?? "Update failed.");
      notifyApiError(err, { fallback: "Update failed.", dedupeKey: "extension-show-update" });
    } finally {
      acting.value = false;
      input.value = "";
    }
  }
  function permissionKey(perm: string | { key: string }): string {
    return typeof perm === "string" ? perm : perm.key;
  }
  mount(() => {
    void load();
  });
  const bindings = {
    props,
    canViewExtensions,
    canActivateExtensions,
    canDeactivateExtensions,
    canUpdateExtensions,
    canApproveExtensionPermissions,
    extension,
    permissionSummary,
    selectedApprovals,
    loading,
    forbidden,
    error,
    acting,
    fileInput,
    breadcrumbs,
  };
  return ($slots) => {
    const {
      props,
      canViewExtensions,
      canActivateExtensions,
      canDeactivateExtensions,
      canUpdateExtensions,
      canApproveExtensionPermissions,
      extension,
      permissionSummary,
      selectedApprovals,
      loading,
      forbidden,
      error,
      acting,
      fileInput,
      breadcrumbs,
    } = viewValues(bindings);
    const { extensionId } = props;
    return (
      <>
        <Head title={extension?.name ?? "Extension"} />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="flex flex-col gap-6 p-4 md:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">
                  <Link href={adminUrl("/extensions")} className="hover:underline">
                    ← Extensions
                  </Link>
                </p>
                <h1 className="mt-2 text-[22px] font-semibold tracking-tight">{extension?.name ?? "Extension"}</h1>
                {extension ? (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {extension.extension_id}
                    {" · v"}
                    {extension.version}
                    {" · "}
                    {extension.package_type} {extension.is_active ? <span>{" · Active"}</span> : null}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                {canActivateExtensions && extension && !extension.is_active ? (
                  <Button disabled={acting} onClick={activate}>
                    {" Activate "}
                  </Button>
                ) : null}
                {canDeactivateExtensions && extension?.is_active ? (
                  <Button variant="outline" disabled={acting} onClick={deactivate}>
                    {" Deactivate "}
                  </Button>
                ) : null}
                {canUpdateExtensions ? (
                  <Button
                    variant="secondary"
                    disabled={acting}
                    onClick={($event: any) => {
                      fileInput?.click();
                    }}
                  >
                    {" Update package "}
                  </Button>
                ) : null}
                <input
                  ref={scopeRef(bindings.fileInput)}
                  type="file"
                  accept=".zip,application/zip"
                  className="hidden"
                  onChange={(event: any) => onUpdate(event.nativeEvent)}
                />
              </div>
            </div>
            {forbidden ? (
              <p className="text-sm text-destructive">You do not have permission to view this extension.</p>
            ) : error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : null}
            {loading ? (
              <div>
                <Skeleton className="h-48 w-full" />
              </div>
            ) : extension && !forbidden ? (
              <>
                <section className="space-y-2">
                  <h2 className="text-lg font-medium">Details</h2>
                  <p className="text-sm text-muted-foreground">
                    {extension.description || "No description provided."}
                  </p>
                  <p className="text-sm">
                    {"Requires Branble "}
                    {extension.required_bhekor_version || "—"}
                  </p>
                  {extension.runtime_target ? (
                    <p className="text-sm">
                      {" Runtime: "}
                      {extension.runtime_target}{" "}
                      {extension.runtime_min_version ? (
                        <span>
                          {" (≥ "}
                          {extension.runtime_min_version})
                        </span>
                      ) : null}
                    </p>
                  ) : null}
                </section>
                <section className="space-y-3">
                  <h2 className="text-lg font-medium">Permission approval</h2>
                  <p className="text-sm text-muted-foreground">
                    Review each requested capability. There is no generic “trust this plugin” switch.
                  </p>
                  {permissionSummary?.requested?.length ? (
                    <ul className="divide-y rounded-lg border text-sm">
                      {each(permissionSummary.requested, (perm, __index) => (
                        <li
                          key={permissionKey(perm)}
                          className="flex flex-wrap items-start justify-between gap-3 p-3"
                        >
                          <div>
                            <p className="font-medium">{permissionKey(perm)}</p>
                            <p className="text-muted-foreground">
                              {typeof perm === "string"
                                ? ""
                                : perm.description || perm.reason || "Requested by package"}
                            </p>
                          </div>
                          {canApproveExtensionPermissions ? (
                            <label className="flex items-center gap-2">
                              <Checkbox
                                checked={selectedApprovals.includes(permissionKey(perm))}
                                onChange={($event: any) => {
                                  toggleApproval(permissionKey(perm));
                                }}
                              />
                              {" Approve "}
                            </label>
                          ) : (
                            <span className="text-muted-foreground">
                              {selectedApprovals.includes(permissionKey(perm)) ? "Approved" : "Pending"}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">This extension did not request permissions.</p>
                  )}
                  {canApproveExtensionPermissions && permissionSummary?.requested?.length ? (
                    <Button disabled={acting} onClick={saveApprovals}>
                      {" Save approvals "}
                    </Button>
                  ) : null}
                </section>
                <section className="space-y-2">
                  <h2 className="text-lg font-medium">Contributions</h2>
                  {extension.contributions?.length ? (
                    <ul className="divide-y rounded-lg border text-sm">
                      {each(extension.contributions, (row, __index) => (
                        <li key={row.id} className="flex justify-between gap-2 p-3">
                          <span>
                            <span className="font-medium">{row.contribution_type}</span>
                            {" · "}
                            {row.contribution_key}
                          </span>
                          <span className="text-muted-foreground">
                            {row.is_registered ? "Registered" : "Stored"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">No contributions declared.</p>
                  )}
                </section>
                {extension.events?.length ? (
                  <section className="space-y-2">
                    <h2 className="text-lg font-medium">History</h2>
                    <ul className="divide-y rounded-lg border text-sm">
                      {each(extension.events, (event, __index) => (
                        <li key={event.id} className="p-3">
                          {event.event_type}{" "}
                          {event.from_version ? (
                            <span>
                              {" from "}
                              {event.from_version}
                            </span>
                          ) : null}
                          {event.to_version ? (
                            <span>
                              {" to "}
                              {event.to_version}
                            </span>
                          ) : null}
                          <span className="text-muted-foreground">
                            {" · "}
                            {event.created_at}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </>
            ) : null}
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Show;
