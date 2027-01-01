import { screen, viewValues, each, cssStyle } from "@/model";
import { cn as cx } from "@/lib/utils";
import { createPortal } from "react-dom";
import ThemeAlertBanner from "@/components/themes/ThemeAlertBanner";
import { Button } from "@/components/controls";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError } from "@/lib/api";
import { disconnectThemeDevSession, getThemeDevSession, startThemeDevSession } from "@/lib/theme-dev-api";
import type { ThemeDevSession } from "@/types/themes";
import { Head, Link } from "@inertiajs/react";

import {
  Check,
  Code2,
  Copy,
  Lightbulb,
  Maximize2,
  Minimize2,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
  Unplug,
  X,
} from "lucide-react";
import { derived, mount, cleanupEffect, field, observe } from "@/model";

const Develop = screen(function DevelopController(ctx) {
  const { canDevelopThemes } = useCmsPermissions();
  const PAIRING_STORAGE_KEY = "bhekor.theme_dev.pairing";
  const enabled = field(true);
  const session = field<ThemeDevSession | null>(null);
  const loading = field(true);
  const acting = field(false);
  const forbidden = field(false);
  const error = field<string | null>(null);
  const viewport = field<"desktop" | "tablet" | "mobile">("desktop");
  const previewRoute = field("/");
  const previewMode = field<"auto" | "spa" | "builder">("auto");
  const previewFramework = field<string>("");
  const previewData = field<"demo" | "live">("demo");
  const iframeKey = field(0);
  const copied = field(false);
  const previewFullscreen = field(false);
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  const frontendReady = derived(() => Boolean(session.value?.frontend?.ready));
  const availableFrameworks = derived(() => session.value?.frontend?.frameworks ?? []);
  const effectiveMode = derived<"spa" | "builder">(() => {
    if (previewMode.value === "builder") return "builder";
    if (previewMode.value === "spa") return "spa";
    return frontendReady.value ? "spa" : "builder";
  });
  const activeFramework = derived(() => {
    if (previewFramework.value && availableFrameworks.value.includes(previewFramework.value)) {
      return previewFramework.value;
    }
    return session.value?.frontend?.default_framework || availableFrameworks.value[0] || "";
  });
  const previewSrc = derived(() => {
    const base = session.value?.preview_base_path || "/theme-dev/preview";
    const path = previewRoute.value === "/" ? `${base}/` : `${base}${previewRoute.value}`;
    const params = new URLSearchParams();
    if (previewMode.value !== "auto") {
      params.set("mode", previewMode.value);
    }
    if (effectiveMode.value === "spa") {
      if (activeFramework.value) {
        params.set("framework", activeFramework.value);
      }
      if (previewData.value === "live") {
        params.set("data", "live");
      }
    }
    const qs = params.toString();
    return qs ? `${path}?${qs}` : path;
  });
  const formattedFrontendSize = derived(() => {
    const bytes = session.value?.frontend?.total_bytes ?? 0;
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  });
  const iframeWidth = derived(() => {
    if (viewport.value === "mobile") return "390px";
    if (viewport.value === "tablet") return "768px";
    return "100%";
  });
  const statusLabel = derived(() => {
    if (!enabled.value) return "Disabled";
    if (!session.value) return "Idle";
    return session.value.status;
  });
  const statusBadgeClass = derived(() => {
    const status = session.value?.status;
    if (status === "connected") return "bg-[#d8fbe3] text-[#087536]";
    if (status === "pairing") return "bg-[#fff3d6] text-[#9a6700]";
    if (!enabled.value) return "bg-[#f1eff7] text-[#66637a]";
    return "bg-[#f1eff7] text-[#302d45]";
  });
  const pairingCode = derived(() => {
    if (session.value?.status !== "pairing") {
      return null;
    }
    return session.value.pairing_code || null;
  });
  const pairingHint = derived(() => {
    const code = pairingCode.value;
    if (!code) {
      return null;
    }
    return `node scripts/preview-cms.mjs --url ${window.location.origin} --code ${code}`;
  });
  const canStart = derived(
    () =>
      enabled.value &&
      (!session.value || session.value.status === "disconnected" || session.value.status === "pairing"),
  );
  const validationErrors = derived(() => session.value?.validation?.errors ?? []);
  const validationWarnings = derived(() => session.value?.validation?.warnings ?? []);
  const templateKinds = derived(() => session.value?.template_kinds ?? []);
  function readStoredPairing(): { id: string; code: string } | null {
    try {
      const raw = sessionStorage.getItem(PAIRING_STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as { id?: string; code?: string };
      if (typeof parsed.id === "string" && typeof parsed.code === "string" && parsed.code !== "") {
        return { id: parsed.id, code: parsed.code };
      }
    } catch {
      /* ignore */
    }
    return null;
  }
  function storePairing(id: string, code: string) {
    sessionStorage.setItem(PAIRING_STORAGE_KEY, JSON.stringify({ id, code }));
  }
  function clearStoredPairing() {
    sessionStorage.removeItem(PAIRING_STORAGE_KEY);
  }
  function applySession(next: ThemeDevSession | null) {
    if (!next) {
      clearStoredPairing();
      session.value = null;
      return;
    }

    if (next.status !== "pairing") {
      clearStoredPairing();
      session.value = { ...next, pairing_code: null };
      return;
    }

    const stored = readStoredPairing();
    const code =
      next.pairing_code ||
      (session.value?.id === next.id ? session.value.pairing_code : null) ||
      (stored?.id === next.id ? stored.code : null) ||
      null;

    if (code) {
      storePairing(next.id, code);
    }

    session.value = { ...next, pairing_code: code };
  }
  async function load() {
    if (!canDevelopThemes.value) {
      forbidden.value = true;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      const state = await getThemeDevSession();
      enabled.value = state.enabled;
      applySession(state.session);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        if (err.code === "FORBIDDEN" && err.message.toLowerCase().includes("disabled")) {
          enabled.value = false;
        } else {
          forbidden.value = true;
        }
      } else {
        error.value = err instanceof ApiClientError ? err.message : "Unable to load development session.";
      }
    } finally {
      loading.value = false;
    }
  }
  async function startSession() {
    acting.value = true;
    error.value = null;
    copied.value = false;
    try {
      const state = await startThemeDevSession();
      enabled.value = state.enabled;
      if (state.session?.pairing_code) {
        storePairing(state.session.id, state.session.pairing_code);
      }
      applySession(state.session);
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to start session.";
    } finally {
      acting.value = false;
    }
  }
  async function disconnect() {
    acting.value = true;
    error.value = null;
    try {
      await disconnectThemeDevSession();
      clearStoredPairing();
      enabled.value = true;
      session.value = null;
    } catch (err) {
      error.value = err instanceof ApiClientError ? err.message : "Unable to disconnect.";
    } finally {
      acting.value = false;
    }
  }
  async function copyPairingCommand() {
    if (!pairingHint.value) {
      return;
    }
    try {
      await navigator.clipboard.writeText(pairingHint.value);
      copied.value = true;
      window.setTimeout(() => {
        copied.value = false;
      }, 2000);
    } catch {
      error.value = "Unable to copy to clipboard. Select the command manually.";
    }
  }
  function refreshPreview() {
    iframeKey.value += 1;
  }
  function setRoute(path: string) {
    previewRoute.value = path;
    refreshPreview();
  }
  function openFullscreenPreview() {
    previewFullscreen.value = true;
  }
  function closeFullscreenPreview() {
    previewFullscreen.value = false;
  }
  function onFullscreenKeydown(event: KeyboardEvent) {
    if (event.key === "Escape" && previewFullscreen.value) {
      closeFullscreenPreview();
    }
  }
  observe(previewFullscreen, (open) => {
    document.body.style.overflow = open ? "hidden" : "";
  });
  mount(() => {
    window.addEventListener("keydown", onFullscreenKeydown);
    void load();
    pollTimer = setInterval(() => {
      if (!canDevelopThemes.value || !enabled.value) {
        return;
      }
      void getThemeDevSession()
        .then((state) => {
          const prevSync = session.value?.last_sync_at;
          const prevRev = session.value?.frontend?.revision;
          const prevStatus = session.value?.status;
          enabled.value = state.enabled;
          applySession(state.session);
          const nextRev = state.session?.frontend?.revision;
          if (
            state.session?.status === "connected" &&
            ((state.session.last_sync_at && state.session.last_sync_at !== prevSync) ||
              (nextRev && nextRev !== prevRev))
          ) {
            refreshPreview();
          }
          if (prevStatus === "pairing" && state.session?.status === "connected") {
            clearStoredPairing();
          }
        })
        .catch(() => {
          /* ignore poll errors */
        });
    }, 4000);
  });
  cleanupEffect(() => {
    window.removeEventListener("keydown", onFullscreenKeydown);
    document.body.style.overflow = "";
    if (pollTimer) {
      clearInterval(pollTimer);
    }
  });
  const bindings = {
    canDevelopThemes,
    PAIRING_STORAGE_KEY,
    enabled,
    session,
    loading,
    acting,
    forbidden,
    error,
    viewport,
    previewRoute,
    previewMode,
    previewFramework,
    previewData,
    iframeKey,
    copied,
    previewFullscreen,
    pollTimer,
    frontendReady,
    availableFrameworks,
    effectiveMode,
    activeFramework,
    previewSrc,
    formattedFrontendSize,
    iframeWidth,
    statusLabel,
    statusBadgeClass,
    pairingCode,
    pairingHint,
    canStart,
    validationErrors,
    validationWarnings,
    templateKinds,
  };
  return ($slots) => {
    const {
      canDevelopThemes,
      PAIRING_STORAGE_KEY,
      enabled,
      session,
      loading,
      acting,
      forbidden,
      error,
      viewport,
      previewRoute,
      previewMode,
      previewFramework,
      previewData,
      iframeKey,
      copied,
      previewFullscreen,
      pollTimer,
      frontendReady,
      availableFrameworks,
      effectiveMode,
      activeFramework,
      previewSrc,
      formattedFrontendSize,
      iframeWidth,
      statusLabel,
      statusBadgeClass,
      pairingCode,
      pairingHint,
      canStart,
      validationErrors,
      validationWarnings,
      templateKinds,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Theme Development" />
        <AppLayout>
          <div className="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main className="mx-auto min-h-[calc(100vh-62px)] max-w-[1700px] bg-[#f8f7fb] p-4 text-[#17152b] md:p-6 xl:p-7">
              <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#efe6ff] text-violet-700">
                    <Code2 className="size-[22px]" />
                  </div>
                  <div>
                    <h1 className="text-[22px] font-extrabold leading-tight tracking-[-.03em]">
                      Theme Development
                    </h1>
                    <p className="mt-1 text-[14px] font-medium">
                      {" Connect a local theme package and preview the full site without activating production. "}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <Button
                    variant="outline"
                    className="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                    asChild
                  >
                    <Link href={adminUrl("/themes")}>Back to Themes</Link>
                  </Button>
                  {session?.status === "connected" ? (
                    <Button
                      variant="outline"
                      className="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                      onClick={refreshPreview}
                    >
                      <RefreshCw className="mr-2 size-[17px]" />
                      {"Refresh preview "}
                    </Button>
                  ) : null}
                  {session && (session.status === "pairing" || session.status === "connected") ? (
                    <Button
                      variant="outline"
                      className="h-11 rounded-[10px] border-red-200 bg-white px-4 text-[13px] text-red-600 hover:bg-red-50"
                      disabled={acting}
                      onClick={disconnect}
                    >
                      <Unplug className="mr-2 size-[17px]" />
                      {"Disconnect "}
                    </Button>
                  ) : null}
                  {canStart ? (
                    <Button
                      className="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                      disabled={acting || forbidden || !enabled}
                      onClick={startSession}
                    >
                      {session?.status === "pairing" ? "New pairing code" : "Start session"}
                    </Button>
                  ) : null}
                </div>
              </header>
              {forbidden || error || !enabled ? (
                <div className="mb-4 space-y-2">
                  {forbidden ? (
                    <ThemeAlertBanner
                      variant="error"
                      title="Permission required"
                      message="You need the themes.develop permission."
                      dismissible={false}
                    />
                  ) : !enabled ? (
                    <ThemeAlertBanner
                      variant="warning"
                      title="Feature disabled"
                      message="Set CMS_THEME_DEV_PREVIEW=true on a non-production install to enable local theme development preview."
                      dismissible={false}
                    />
                  ) : error ? (
                    <ThemeAlertBanner
                      variant="error"
                      title="Something went wrong"
                      message={error}
                      onDismiss={($event: any) => {
                        bindings.error.value = null;
                      }}
                    />
                  ) : null}
                </div>
              ) : null}
              {loading ? (
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
                  <div className="h-[420px] animate-pulse rounded-[15px] bg-white" />
                  <div className="h-[420px] animate-pulse rounded-[15px] bg-white" />
                </div>
              ) : enabled && !forbidden ? (
                <>
                  <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
                    <section className="min-w-0 space-y-4">
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <p className="text-[11px] font-bold uppercase tracking-wide text-[#66637a]">Status</p>
                          <span
                            className={cx(
                              "mt-2 inline-flex rounded-full px-3 py-1 text-[11px] font-bold capitalize",
                              cx(statusBadgeClass),
                            )}
                          >
                            {statusLabel}
                          </span>
                        </div>
                        <div className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <p className="text-[11px] font-bold uppercase tracking-wide text-[#66637a]">Package</p>
                          <p className="mt-2 text-[15px] font-extrabold tracking-tight">
                            {session?.package_id || "—"}
                          </p>
                          {session?.project_label ? (
                            <p className="mt-1 text-[12px] text-[#66637a]">{session.project_label}</p>
                          ) : null}
                        </div>
                        <div className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <p className="text-[11px] font-bold uppercase tracking-wide text-[#66637a]">Runtime</p>
                          <p className="mt-2 text-[13px] font-semibold leading-snug">
                            {session?.runtime || "laravel-html+react-admin"}
                          </p>
                          {session?.last_sync_at ? (
                            <p className="mt-1 text-[11px] text-[#66637a]">
                              {" Last sync "}
                              {session.last_sync_at}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      {session?.status === "pairing" ? (
                        <section className="rounded-[15px] border border-[#f0d48a] bg-gradient-to-r from-[#fff8e8] to-[#fff3d6] p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <p className="text-[13px] font-extrabold text-[#7a5a00]">Pairing code</p>
                          {pairingCode ? (
                            <>
                              <p className="mt-3 font-mono text-[34px] font-extrabold tracking-[0.2em] text-[#5c4300]">
                                {pairingCode}
                              </p>
                              <p className="mt-2 text-[12px] text-[#7a5a00]/90">
                                {" Expires "}
                                {session.pairing_expires_at || "soon"}
                                {". Keep this page open until the CLI connects. "}
                              </p>
                              {pairingHint ? (
                                <pre className="mt-4 overflow-x-auto rounded-[12px] border border-[#ead7a0] bg-white/80 p-3 text-[12px] text-[#3f320f]">
                                  {pairingHint}
                                </pre>
                              ) : null}
                              <Button
                                className="mt-3 h-10 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                                variant="outline"
                                onClick={copyPairingCommand}
                              >
                                <Copy className="mr-2 size-4" />
                                {copied ? "Copied" : "Copy CLI command"}
                              </Button>
                            </>
                          ) : (
                            <>
                              <p className="mt-2 text-[13px] leading-6 text-[#7a5a00]">
                                {
                                  " This session is waiting to pair, but the one-time code is only shown right after you create it. Click "
                                }
                                <b>New pairing code</b>
                                {" to generate a fresh code. "}
                              </p>
                            </>
                          )}
                        </section>
                      ) : null}
                      {!session ? (
                        <section className="rounded-[15px] border border-dashed border-[#d9d5e7] bg-white p-10 text-center shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <div className="mx-auto grid size-14 place-items-center rounded-[14px] bg-[#efe6ff] text-violet-700">
                            <Code2 className="size-7" />
                          </div>
                          <h2 className="mt-4 text-[18px] font-extrabold tracking-tight">
                            No active development session
                          </h2>
                          <p className="mx-auto mt-2 max-w-[460px] text-[13px] leading-6 text-[#66637a]">
                            {" Start a session to generate a pairing code, then run "}
                            <code className="rounded bg-[#f1eff7] px-1.5 py-0.5 text-[12px]">
                              scripts/preview-cms.mjs
                            </code>
                            {" from your theme project. "}
                          </p>
                          <Button
                            className="mt-5 h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                            disabled={acting}
                            onClick={startSession}
                          >
                            {" Start session "}
                          </Button>
                        </section>
                      ) : null}
                      {session?.status === "connected" ? (
                        <section className="overflow-hidden rounded-[15px] border border-[#e5e1ed] bg-white shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <div className="flex flex-wrap items-center gap-3 border-b border-[#efedf3] px-4 py-3">
                            <label className="text-[12px] font-bold text-[#66637a]" htmlFor="theme-dev-route">
                              Route
                            </label>
                            <select
                              id="theme-dev-route"
                              value={previewRoute ?? ""}
                              onChange={(arg: any) => {
                                (($event: any) => {
                                  bindings.previewRoute.value = $event.target.value;
                                })(arg);
                                (refreshPreview as Function)(arg);
                              }}
                              className="h-10 min-w-[160px] appearance-none rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] px-3 pr-8 text-[13px] outline-none focus:border-violet-400"
                            >
                              <option value="/">Home</option>
                              {effectiveMode === "spa" ? <option value="/news">News</option> : null}
                              <option value="/search">Search</option>
                              <option value="/__missing-theme-dev-404__">404</option>
                              <option value="/posts">Posts archive</option>
                            </select>
                            {frontendReady ? (
                              <div className="inline-flex h-10 rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] p-1">
                                <button
                                  type="button"
                                  className={cx(
                                    "inline-flex items-center rounded-[8px] px-3 text-[12px] font-semibold",
                                    cx(
                                      effectiveMode === "spa"
                                        ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                                        : "text-[#242039]",
                                    ),
                                  )}
                                  onClick={($event: any) => {
                                    bindings.previewMode.value = "spa";
                                    refreshPreview();
                                  }}
                                >
                                  {" Framework SPA "}
                                </button>
                                <button
                                  type="button"
                                  className={cx(
                                    "inline-flex items-center rounded-[8px] px-3 text-[12px] font-semibold",
                                    cx(
                                      effectiveMode === "builder"
                                        ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                                        : "text-[#242039]",
                                    ),
                                  )}
                                  onClick={($event: any) => {
                                    bindings.previewMode.value = "builder";
                                    refreshPreview();
                                  }}
                                >
                                  {" Builder HTML "}
                                </button>
                              </div>
                            ) : null}
                            {effectiveMode === "spa" && availableFrameworks.length > 1 ? (
                              <select
                                value={activeFramework}
                                aria-label="Frontend framework"
                                className="h-10 appearance-none rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] px-3 pr-7 text-[12px] font-semibold capitalize outline-none focus:border-violet-400"
                                onChange={($event: any) => {
                                  bindings.previewFramework.value = ($event.target as HTMLSelectElement).value;
                                  refreshPreview();
                                }}
                              >
                                {each(availableFrameworks, (fw, __index) => (
                                  <option key={fw} value={fw} className="capitalize">
                                    {fw}
                                  </option>
                                ))}
                              </select>
                            ) : null}
                            {effectiveMode === "spa" ? (
                              <select
                                value={previewData ?? ""}
                                onChange={(arg: any) => {
                                  (($event: any) => {
                                    bindings.previewData.value = $event.target.value;
                                  })(arg);
                                  (refreshPreview as Function)(arg);
                                }}
                                aria-label="Preview data source"
                                className="h-10 appearance-none rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] px-3 pr-7 text-[12px] font-semibold outline-none focus:border-violet-400"
                              >
                                <option value="demo">Demo data</option>
                                <option value="live">Live CMS data</option>
                              </select>
                            ) : null}
                            <div className="ml-auto flex flex-wrap items-center gap-2">
                              <div className="inline-flex h-10 rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] p-1">
                                <button
                                  className={cx(
                                    "inline-flex items-center gap-1.5 rounded-[8px] px-3 text-[12px] font-semibold",
                                    cx(
                                      viewport === "desktop"
                                        ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                                        : "text-[#242039]",
                                    ),
                                  )}
                                  onClick={($event: any) => {
                                    bindings.viewport.value = "desktop";
                                  }}
                                >
                                  <Monitor className="size-3.5" />
                                  {"Desktop "}
                                </button>
                                <button
                                  className={cx(
                                    "inline-flex items-center gap-1.5 rounded-[8px] px-3 text-[12px] font-semibold",
                                    cx(
                                      viewport === "tablet"
                                        ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                                        : "text-[#242039]",
                                    ),
                                  )}
                                  onClick={($event: any) => {
                                    bindings.viewport.value = "tablet";
                                  }}
                                >
                                  <Tablet className="size-3.5" />
                                  {"Tablet "}
                                </button>
                                <button
                                  className={cx(
                                    "inline-flex items-center gap-1.5 rounded-[8px] px-3 text-[12px] font-semibold",
                                    cx(
                                      viewport === "mobile"
                                        ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                                        : "text-[#242039]",
                                    ),
                                  )}
                                  onClick={($event: any) => {
                                    bindings.viewport.value = "mobile";
                                  }}
                                >
                                  <Smartphone className="size-3.5" />
                                  {"Mobile "}
                                </button>
                              </div>
                              <Button
                                variant="outline"
                                className="h-10 rounded-[10px] border-[#ded9eb] bg-white px-3 text-[12px]"
                                onClick={openFullscreenPreview}
                              >
                                <Maximize2 className="mr-1.5 size-3.5" />
                                {"Fullscreen "}
                              </Button>
                            </div>
                          </div>
                          <div className="overflow-auto bg-[#f3f1f8] p-3">
                            <iframe
                              key={iframeKey}
                              src={previewSrc}
                              title="Theme development full-site preview"
                              className="mx-auto min-h-[70vh] rounded-[10px] border border-[#e5e1ed] bg-white shadow-sm"
                              style={cssStyle({ width: iframeWidth })}
                            />
                          </div>
                          <div className="flex flex-wrap gap-2 border-t border-[#efedf3] px-4 py-3">
                            <Button
                              variant="outline"
                              className="h-9 rounded-[8px] border-[#ded9eb] bg-white text-[12px]"
                              onClick={($event: any) => {
                                setRoute("/");
                              }}
                            >
                              {" Home "}
                            </Button>
                            <Button
                              variant="outline"
                              className="h-9 rounded-[8px] border-[#ded9eb] bg-white text-[12px]"
                              onClick={($event: any) => {
                                setRoute("/search");
                              }}
                            >
                              {" Search "}
                            </Button>
                            <Button
                              variant="outline"
                              className="h-9 rounded-[8px] border-[#ded9eb] bg-white text-[12px]"
                              onClick={($event: any) => {
                                setRoute("/__missing-theme-dev-404__");
                              }}
                            >
                              {" Force 404 "}
                            </Button>
                          </div>
                        </section>
                      ) : null}
                      {validationErrors.length || validationWarnings.length ? (
                        <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                          <h2 className="text-[16px] font-extrabold">Validation</h2>
                          {validationErrors.length ? (
                            <ul className="mt-3 space-y-2 text-[12px] text-red-700">
                              {each(validationErrors, (row, idx) => (
                                <li key={"e" + idx} className="rounded-[10px] bg-red-50 px-3 py-2">
                                  <span className="font-mono text-[11px]">{row.field}</span>
                                  {" — "}
                                  {row.message}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                          {validationWarnings.length ? (
                            <ul className="mt-3 space-y-2 text-[12px] text-amber-800">
                              {each(validationWarnings, (row, idx) => (
                                <li key={"w" + idx} className="rounded-[10px] bg-amber-50 px-3 py-2">
                                  <span className="font-mono text-[11px]">{row.field}</span>
                                  {" — "}
                                  {row.message}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </section>
                      ) : null}
                    </section>
                    <aside className="space-y-4">
                      <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <h2 className="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                          <Lightbulb className="size-5 text-violet-700" />
                          {"How to connect "}
                        </h2>
                        <ul className="space-y-3.5 text-[12px] leading-5 text-[#302d45]">
                          <li className="flex gap-3">
                            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-violet-600 text-[10px] font-bold text-white">
                              1
                            </span>
                            <span className="min-w-0">Start a session and copy the pairing code.</span>
                          </li>
                          <li className="flex gap-3">
                            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-violet-600 text-[10px] font-bold text-white">
                              2
                            </span>
                            <span className="min-w-0">
                              {" In your theme repo run "}
                              <code className="mx-0.5 inline-block rounded bg-[#f1eff7] px-1.5 py-0.5 font-mono text-[11px]">
                                preview-cms.mjs
                              </code>
                              {" with the CMS URL and code. "}
                            </span>
                          </li>
                          <li className="flex gap-3">
                            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-violet-600 text-[10px] font-bold text-white">
                              3
                            </span>
                            <span className="min-w-0">
                              {" Edit "}
                              <code className="mx-0.5 inline-block rounded bg-[#f1eff7] px-1.5 py-0.5 font-mono text-[11px]">
                                package/
                              </code>
                              {" — sync updates the preview iframe. "}
                            </span>
                          </li>
                        </ul>
                      </section>
                      <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <h2 className="mb-3 text-[16px] font-extrabold">Synced frontend</h2>
                        {frontendReady ? (
                          <div className="space-y-2">
                            <div className="flex flex-wrap gap-2">
                              {each(availableFrameworks, (fw, __index) => (
                                <span
                                  key={fw}
                                  className="rounded-full bg-[#e8f8ee] px-2.5 py-1 text-[11px] font-bold uppercase text-[#087536]"
                                >
                                  {fw}
                                </span>
                              ))}
                            </div>
                            <p className="text-[12px] text-[#66637a]">
                              {session?.frontend?.files_count ?? 0}
                              {" files · "}
                              {formattedFrontendSize}
                            </p>
                            <p className="text-[11px] text-[#66637a]">
                              {" Default renderer: "}
                              <span className="font-semibold text-[#302d45]">Framework SPA</span>
                            </p>
                          </div>
                        ) : (
                          <p className="text-[12px] text-[#66637a]">
                            {" No Vue/React bundle synced yet. Preview uses Builder HTML fallback until "}
                            <code className="rounded bg-[#f1eff7] px-1 py-0.5 font-mono text-[11px]">
                              preview-cms.mjs
                            </code>
                            {" pushes "}
                            <code className="rounded bg-[#f1eff7] px-1 py-0.5 font-mono text-[11px]">
                              package/frontend/
                            </code>
                            {". "}
                          </p>
                        )}
                      </section>
                      <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <h2 className="mb-3 text-[16px] font-extrabold">Synced templates</h2>
                        {templateKinds.length ? (
                          <div className="flex flex-wrap gap-2">
                            {each(templateKinds, (kind, __index) => (
                              <span
                                key={kind}
                                className="rounded-full bg-[#f1eff7] px-2.5 py-1 text-[11px] font-bold text-[#302d45]"
                              >
                                {kind}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[12px] text-[#66637a]">
                            No overlay templates yet. Pair the CLI to push package templates.
                          </p>
                        )}
                      </section>
                      <section className="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                        <h2 className="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                          <Check className="size-5 text-emerald-600" />
                          {"Tips "}
                        </h2>
                        <ul className="space-y-2.5 text-[12px] leading-5">
                          <li className="flex gap-2.5">
                            <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                            <span className="min-w-0">
                              {" Local "}
                              <code className="mx-0.5 inline-block rounded bg-[#f1eff7] px-1.5 py-0.5 font-mono text-[11px]">
                                *.test
                              </code>
                              {" HTTPS skips Node TLS verification automatically. "}
                            </span>
                          </li>
                          <li className="flex gap-2.5">
                            <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                            <span className="min-w-0">
                              Development overlay never sets the production active theme.
                            </span>
                          </li>
                          <li className="flex gap-2.5">
                            <Check className="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                            <span className="min-w-0">
                              Still validate and ZIP before staging or production installs.
                            </span>
                          </li>
                        </ul>
                      </section>
                    </aside>
                  </div>
                </>
              ) : null}
            </main>
          </div>
          {createPortal(
            <>
              {previewFullscreen && session?.status === "connected" ? (
                <div
                  className="fixed inset-0 z-[80] flex flex-col bg-[#171626]/55 backdrop-blur-[2px]"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Fullscreen theme preview"
                >
                  <div className="flex h-14 shrink-0 items-center gap-3 border-b border-[#e7e5ef] bg-[#faf9fd] px-4 md:px-5">
                    <p className="hidden text-[13px] font-extrabold tracking-tight text-[#17152b] sm:block">
                      Theme preview
                    </p>
                    <label className="sr-only" htmlFor="theme-dev-route-fs">
                      Route
                    </label>
                    <select
                      id="theme-dev-route-fs"
                      value={previewRoute ?? ""}
                      onChange={(arg: any) => {
                        (($event: any) => {
                          bindings.previewRoute.value = $event.target.value;
                        })(arg);
                        (refreshPreview as Function)(arg);
                      }}
                      className="h-9 min-w-[140px] appearance-none rounded-[10px] border border-[#dfdbea] bg-white px-3 pr-8 text-[13px] outline-none focus:border-violet-400"
                    >
                      <option value="/">Home</option>
                      {effectiveMode === "spa" ? <option value="/news">News</option> : null}
                      <option value="/search">Search</option>
                      <option value="/__missing-theme-dev-404__">404</option>
                      <option value="/posts">Posts archive</option>
                    </select>
                    {frontendReady ? (
                      <div className="inline-flex h-9 rounded-[10px] border border-[#dfdbea] bg-white p-1">
                        <button
                          type="button"
                          className={cx(
                            "inline-flex items-center rounded-[8px] px-2.5 text-[12px] font-semibold",
                            cx(
                              effectiveMode === "spa"
                                ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                                : "text-[#242039]",
                            ),
                          )}
                          onClick={($event: any) => {
                            bindings.previewMode.value = "spa";
                            refreshPreview();
                          }}
                        >
                          {" SPA "}
                        </button>
                        <button
                          type="button"
                          className={cx(
                            "inline-flex items-center rounded-[8px] px-2.5 text-[12px] font-semibold",
                            cx(
                              effectiveMode === "builder"
                                ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                                : "text-[#242039]",
                            ),
                          )}
                          onClick={($event: any) => {
                            bindings.previewMode.value = "builder";
                            refreshPreview();
                          }}
                        >
                          {" HTML "}
                        </button>
                      </div>
                    ) : null}
                    {effectiveMode === "spa" && availableFrameworks.length > 1 ? (
                      <select
                        value={activeFramework}
                        aria-label="Frontend framework"
                        className="h-9 appearance-none rounded-[10px] border border-[#dfdbea] bg-white px-2.5 pr-6 text-[12px] font-semibold capitalize outline-none focus:border-violet-400"
                        onChange={($event: any) => {
                          bindings.previewFramework.value = ($event.target as HTMLSelectElement).value;
                          refreshPreview();
                        }}
                      >
                        {each(availableFrameworks, (fw, __index) => (
                          <option key={fw} value={fw}>
                            {fw}
                          </option>
                        ))}
                      </select>
                    ) : null}
                    {effectiveMode === "spa" ? (
                      <select
                        value={previewData ?? ""}
                        onChange={(arg: any) => {
                          (($event: any) => {
                            bindings.previewData.value = $event.target.value;
                          })(arg);
                          (refreshPreview as Function)(arg);
                        }}
                        aria-label="Preview data source"
                        className="h-9 appearance-none rounded-[10px] border border-[#dfdbea] bg-white px-2.5 pr-6 text-[12px] font-semibold outline-none focus:border-violet-400"
                      >
                        <option value="demo">Demo</option>
                        <option value="live">Live CMS</option>
                      </select>
                    ) : null}
                    <div className="inline-flex h-9 rounded-[10px] border border-[#dfdbea] bg-white p-1">
                      <button
                        className={cx(
                          "inline-flex items-center gap-1.5 rounded-[8px] px-2.5 text-[12px] font-semibold",
                          cx(
                            viewport === "desktop"
                              ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                              : "text-[#242039]",
                          ),
                        )}
                        onClick={($event: any) => {
                          bindings.viewport.value = "desktop";
                        }}
                      >
                        <Monitor className="size-3.5" />
                        <span className="hidden sm:inline">Desktop</span>
                      </button>
                      <button
                        className={cx(
                          "inline-flex items-center gap-1.5 rounded-[8px] px-2.5 text-[12px] font-semibold",
                          cx(
                            viewport === "tablet"
                              ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                              : "text-[#242039]",
                          ),
                        )}
                        onClick={($event: any) => {
                          bindings.viewport.value = "tablet";
                        }}
                      >
                        <Tablet className="size-3.5" />
                        <span className="hidden sm:inline">Tablet</span>
                      </button>
                      <button
                        className={cx(
                          "inline-flex items-center gap-1.5 rounded-[8px] px-2.5 text-[12px] font-semibold",
                          cx(
                            viewport === "mobile"
                              ? "bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                              : "text-[#242039]",
                          ),
                        )}
                        onClick={($event: any) => {
                          bindings.viewport.value = "mobile";
                        }}
                      >
                        <Smartphone className="size-3.5" />
                        <span className="hidden sm:inline">Mobile</span>
                      </button>
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                      <Button
                        variant="outline"
                        className="h-9 rounded-[10px] border-[#ded9eb] bg-white px-3 text-[12px]"
                        onClick={refreshPreview}
                      >
                        <RefreshCw className="mr-1.5 size-3.5" />
                        {"Refresh "}
                      </Button>
                      <Button
                        variant="outline"
                        className="h-9 rounded-[10px] border-[#ded9eb] bg-white px-3 text-[12px]"
                        onClick={closeFullscreenPreview}
                      >
                        <Minimize2 className="mr-1.5 size-3.5" />
                        {"Exit "}
                      </Button>
                      <button
                        type="button"
                        className="grid size-9 place-items-center rounded-[10px] border border-[#ded9eb] bg-white text-[#242039] hover:bg-[#f6f2fc]"
                        aria-label="Close fullscreen preview"
                        onClick={closeFullscreenPreview}
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  </div>
                  <div className="flex min-h-0 flex-1 items-stretch justify-center overflow-auto bg-[#f3f1f8] p-3 md:p-4">
                    <iframe
                      key={"fs-" + iframeKey}
                      src={previewSrc}
                      title="Theme development fullscreen preview"
                      className="h-full min-h-[calc(100vh-4.5rem)] rounded-[12px] border border-[#e5e1ed] bg-white shadow-[0_12px_40px_rgba(23,22,38,0.18)]"
                      style={cssStyle({ width: iframeWidth, maxWidth: "100%" })}
                    />
                  </div>
                </div>
              ) : null}
            </>,
            document.body,
          )}
        </AppLayout>
      </>
    );
  };
});
export default Develop;
