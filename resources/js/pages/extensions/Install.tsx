import { Checkbox } from "@/components/ui/checkbox/Checkbox";
import { screen, viewValues, scopeRef, each, toggleValue, checkedValue } from "@/model";
import { Button } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import { inspectExtension, installExtension } from "@/lib/extensions-api";
import { notifyApiError, toast } from "@core/notifications/index";
import type { BreadcrumbItem } from "@/types";
import type { ExtensionInspectResult } from "@/types/extensions";
import { Head, Link, router } from "@inertiajs/react";

import { field } from "@/model";

const Install = screen(function InstallController(ctx) {
  const { canInstallExtensions } = useCmsPermissions();
  const breadcrumbs: BreadcrumbItem[] = [
    { title: "Dashboard", href: adminUrl("/dashboard") },
    { title: "Extensions", href: adminUrl("/extensions") },
    { title: "Install", href: adminUrl("/extensions/install") },
  ];
  const file = field<File | null>(null);
  const inspection = field<ExtensionInspectResult | null>(null);
  const confirmInstall = field(false);
  const error = field<string | null>(null);
  const busy = field(false);
  const fileInput = field<HTMLInputElement | null>(null);
  async function onFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const selected = input.files?.[0] ?? null;
    file.value = selected;
    inspection.value = null;
    confirmInstall.value = false;
    error.value = null;
    if (!selected || !canInstallExtensions.value) {
      return;
    }
    busy.value = true;
    try {
      inspection.value = await inspectExtension(selected);
      toast.info("Package inspected. Review the details before installing.");
    } catch (err) {
      error.value =
        err instanceof ApiClientError
          ? err.message
          : ((err as { error?: { message?: string } })?.error?.message ?? "Inspection failed.");
      notifyApiError(err, { fallback: "Inspection failed.", dedupeKey: "extension-inspect" });
    } finally {
      busy.value = false;
    }
  }
  async function install() {
    if (!file.value || !confirmInstall.value || !canInstallExtensions.value) {
      return;
    }
    busy.value = true;
    error.value = null;
    try {
      const result = await installExtension(file.value);
      toast.success(`“${result.extension.name}” installed.`);
      router.visit(adminUrl(`/extensions/${result.extension.id}`));
    } catch (err) {
      error.value =
        err instanceof ApiClientError
          ? err.message
          : ((err as { error?: { message?: string } })?.error?.message ?? "Install failed.");
      notifyApiError(err, { fallback: "Install failed.", dedupeKey: "extension-install" });
    } finally {
      busy.value = false;
    }
  }
  function permissionLabel(perm: unknown): string {
    if (typeof perm === "string") {
      return perm;
    }
    if (perm && typeof perm === "object" && "key" in perm && typeof (perm as { key: unknown }).key === "string") {
      return (perm as { key: string }).key;
    }
    return "—";
  }
  const bindings = { canInstallExtensions, breadcrumbs, file, inspection, confirmInstall, error, busy, fileInput };
  return ($slots) => {
    const { canInstallExtensions, breadcrumbs, file, inspection, confirmInstall, error, busy, fileInput } =
      viewValues(bindings);
    return (
      <>
        <Head title="Install extension" />
        <AppLayout breadcrumbs={breadcrumbs}>
          <div className="flex flex-col gap-6 p-4 md:p-6">
            <div>
              <p className="text-sm text-muted-foreground">
                <Link href={adminUrl("/extensions")} className="hover:underline">
                  ← Extensions
                </Link>
              </p>
              <h1 className="mt-2 text-[22px] font-semibold tracking-tight">Install extension</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {
                  " Upload a package to inspect it. Installation does not grant permissions or activate the extension. "
                }
              </p>
            </div>
            {!canInstallExtensions ? (
              <p className="text-sm text-destructive">You do not have permission to install extensions.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={($event: any) => {
                      fileInput?.click();
                    }}
                  >
                    {busy && !inspection ? "Inspecting…" : "Choose ZIP package"}
                  </Button>
                  <input
                    ref={scopeRef(bindings.fileInput)}
                    type="file"
                    accept=".zip,application/zip"
                    className="hidden"
                    onChange={(event: any) => onFile(event.nativeEvent)}
                  />
                  {file ? <span className="text-sm text-muted-foreground">{file.name}</span> : null}
                </div>
                {error ? <p className="text-sm text-destructive">{error}</p> : null}
                {inspection ? (
                  <section className="space-y-4">
                    <h2 className="text-lg font-medium">Inspection</h2>
                    <dl className="grid gap-2 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-muted-foreground">Name</dt>
                        <dd>{inspection.preview.name}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Identifier</dt>
                        <dd>{inspection.preview.extension_id}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Version</dt>
                        <dd>{inspection.preview.version}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Type</dt>
                        <dd>{inspection.preview.package_type}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Contributions</dt>
                        <dd>{(inspection.preview.contribution_types || []).join(", ") || "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Runtime</dt>
                        <dd>{String(inspection.preview.runtime?.target || "n/a")}</dd>
                      </div>
                    </dl>
                    {inspection.preview.requested_permissions?.length ? (
                      <div>
                        <h3 className="font-medium">Requested permissions</h3>
                        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                          {each(inspection.preview.requested_permissions, (perm, index) => (
                            <li key={index}>{permissionLabel(perm)}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {inspection.warnings.length ? (
                      <div>
                        <h3 className="font-medium">Security warnings</h3>
                        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-800 dark:text-amber-300">
                          {each(inspection.warnings, (warning, index) => (
                            <li key={index}>{warning}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    <label className="flex items-start gap-2 text-sm">
                      <Checkbox
                        checked={checkedValue(confirmInstall, "on")}
                        onChange={($event: any) => {
                          bindings.confirmInstall.value = toggleValue(confirmInstall, "on", $event.target.checked);
                        }}
                        className="mt-1"
                      />
                      <span>
                        {
                          " I understand this package is not activated automatically, requested permissions are not granted until approved, and package contents are not cryptographically trusted. "
                        }
                      </span>
                    </label>
                    <Button disabled={busy || !confirmInstall} onClick={install}>
                      {busy ? "Installing…" : "Confirm install"}
                    </Button>
                  </section>
                ) : null}
              </>
            )}
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Install;
