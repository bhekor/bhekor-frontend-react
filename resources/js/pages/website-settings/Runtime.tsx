import { screen, viewValues, each, cssStyle, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import { clearWebsiteCache } from "@/lib/settings-api";
import { Textarea } from "@/components/controls";
import SettingsActions from "@/components/website-settings/SettingsActions";
import SettingsSwitch from "@/components/website-settings/SettingsSwitch";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { toast } from "@core/notifications/index";
import { Head, Link } from "@inertiajs/react";

import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  CircleCheck,
  CodeXml,
  Database,
  FlaskConical,
  Layers,
  Monitor,
  RefreshCcw,
  Settings,
  ShieldCheck,
  Terminal,
  Wrench,
} from "lucide-react";
import { usePreferences } from "./usePreferences";
import SettingsHeading from "./SettingsHeading";
import SettingsNav from "./SettingsNav";
import { apiData } from "@/lib/api";
import { router } from "@inertiajs/react";

import { mount, field } from "@/model";
import "./Runtime.css";

const Runtime = screen(function RuntimeController(ctx) {
  async function clearPages() {
    try {
      if (await clearWebsiteCache()) toast.success("Website caches cleared.");
    } catch {
      toast.error("Unable to clear caches. Settings management permission is required.");
    }
  }
  const environment = field<string[][]>([]);
  const information = field<string[][][]>([]);
  const checks = field<Record<string, string>>({});
  async function check() {
    try {
      const { data } = await apiData<{
        environment: string[][];
        information: string[][][];
        checks: Record<string, string>;
      }>("/api/v1/settings/diagnostics");
      environment.value = data.environment;
      information.value = data.information;
      checks.value = data.checks;
    } catch {
      checks.value = {};
      toast.error("Unable to run diagnostics.");
    }
  }
  mount(check);
  const steps = [
    ["Backup", Database],
    ["Check Compatibility", ShieldCheck],
    ["Migrate Database", Database],
    ["Health Check", Activity],
    ["Complete", CircleCheck],
  ] as const;
  const components = ["Application", "Database", "Cache", "Queue", "Storage"];
  const tools = [
    ["System Logs", Terminal],
    ["Backups", Database],
    ["Cache Management", Database],
    ["Optimize System", Layers],
    ["Queue Management", RefreshCcw],
    ["System Diagnostics", FlaskConical],
  ] as const;
  function defaults() {
    return {
      maintenance: false,
      message: "We're currently performing scheduled maintenance. Please check back soon.",
    };
  }
  const { form, loading, saving, disabled, save, discard, reset, error, load, ready } = usePreferences(
    "runtime",
    defaults(),
  );
  const output = field<string[]>([]);
  const running = field(false);
  async function runTool(tool: string) {
    if (tool === "Backups") {
      router.visit(adminUrl("/website-settings") + "?backups=1");
      return;
    }
    if (tool === "Cache Management") return clearPages();
    if (tool === "System Diagnostics") {
      await check();
      output.value = Object.entries(checks.value).map(([name, status]) => name + " — " + status);
      return;
    }
    if (tool === "Optimize System" && !confirm("Rebuild settings and clear rendered pages?")) return;
    running.value = true;
    output.value = [];
    try {
      const { data } = await apiData<{ lines: string[] }>("/api/v1/settings/tools", {
        method: "POST",
        body: JSON.stringify({ tool }),
      });
      output.value = data.lines.length ? data.lines : ["No local log files found."];
    } catch {
      toast.error("Unable to run this tool. Check settings management permissions and the server configuration.");
    } finally {
      running.value = false;
    }
  }
  const bindings = {
    environment,
    information,
    checks,
    steps,
    components,
    tools,
    form,
    loading,
    saving,
    disabled,
    save,
    discard,
    reset,
    error,
    load,
    ready,
    output,
    running,
  };
  return ($slots) => {
    const {
      environment,
      information,
      checks,
      steps,
      components,
      tools,
      form,
      loading,
      saving,
      disabled,
      save,
      discard,
      reset,
      error,
      load,
      ready,
      output,
      running,
    } = viewValues(bindings);
    return (
      <>
        <Head title={"Runtime & System"} />
        <AppLayout>
          <form
            data-se570e209d=""
            onSubmit={($event: any) => {
              $event.preventDefault();
              (save as Function)($event);
            }}
            className="settings-editor text-[#171626]"
          >
            {error ? (
              <div data-se570e209d="" role="alert" className="p-3 text-red-700">
                {error}{" "}
                {!ready ? (
                  <button data-se570e209d="" type="button" onClick={load}>
                    Retry
                  </button>
                ) : null}
              </div>
            ) : null}
            {saving ? (
              <div data-se570e209d="" role="status">
                Saving…
              </div>
            ) : null}
            <main data-se570e209d="" scroll-region="" className="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
              <SettingsHeading
                title={"Runtime & System"}
                description="Manage the CMS runtime, system health, maintenance, and advanced system settings."
              />
              <div data-se570e209d="" className="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)]">
                <SettingsNav
                  loading={loading}
                  className="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3"
                  active={"Runtime & System"}
                />
                <fieldset data-se570e209d="" style={cssStyle("display: contents")} disabled={disabled}>
                  <div data-se570e209d="" className="panels">
                    <section data-se570e209d="">
                      <article data-se570e209d="">
                        <header data-se570e209d="">
                          <span data-se570e209d="">
                            <CodeXml />
                          </span>
                          <div data-se570e209d="">
                            <h2 data-se570e209d="">Runtime Environment</h2>
                            <p data-se570e209d="">View and manage the current backend runtime.</p>
                          </div>
                        </header>
                        <dl data-se570e209d="" className="environment">
                          {each(environment, ([label, value]) => (
                            <div data-se570e209d="" key={label}>
                              <dt data-se570e209d="">{label}</dt>
                              <dd data-se570e209d="">
                                <span data-se570e209d="" className={cx({ badge: label === "Active Runtime" })}>
                                  {value}
                                </span>
                              </dd>
                            </div>
                          ))}
                        </dl>
                        <Link href={adminUrl("/infrastructure/runtime")} className="migration">
                          <ArrowLeftRight />
                          Migrate Runtime
                        </Link>
                      </article>
                      <article data-se570e209d="" className="flex flex-col">
                        <header data-se570e209d="">
                          <span data-se570e209d="">
                            <Layers />
                          </span>
                          <div data-se570e209d="">
                            <h2 data-se570e209d="">Runtime Migration</h2>
                            <p data-se570e209d="">
                              Review runtime compatibility. Migration requires server deployment access.
                            </p>
                          </div>
                        </header>
                        <ol data-se570e209d="" className="steps">
                          {each(steps, ([label, icon], index) => (
                            <li data-se570e209d="" key={label}>
                              <span data-se570e209d="">
                                <Dynamic as={icon} />
                              </span>
                              {label}
                              {index < steps.length - 1 ? <ArrowRight className="arrow" /> : null}
                            </li>
                          ))}
                        </ol>
                        <Link href={adminUrl("/infrastructure/runtime")} className="migration primary">
                          <ArrowLeftRight />
                          Review Runtime Migration
                        </Link>
                      </article>
                    </section>
                    <section data-se570e209d="">
                      <article data-se570e209d="">
                        <header data-se570e209d="">
                          <span data-se570e209d="">
                            <Activity />
                          </span>
                          <div data-se570e209d="">
                            <h2 data-se570e209d="">System Health</h2>
                            <p data-se570e209d="">Monitor the status of critical system components.</p>
                          </div>
                        </header>
                        <ul data-se570e209d="" className="health" aria-label="Health checks">
                          {each(components, (name, __index) => (
                            <li data-se570e209d="" key={name}>
                              <span data-se570e209d="">{name}</span>
                              <span data-se570e209d="" className="badge">
                                {checks[name] ?? "Unchecked"}
                              </span>
                              <button
                                data-se570e209d=""
                                type="button"
                                aria-label={"Check " + name}
                                onClick={($event: any) => {
                                  check();
                                }}
                              >
                                <RefreshCcw />
                                Check
                              </button>
                            </li>
                          ))}
                        </ul>
                      </article>
                      <article data-se570e209d="">
                        <header data-se570e209d="">
                          <span data-se570e209d="">
                            <Wrench />
                          </span>
                          <div data-se570e209d="">
                            <h2 data-se570e209d="">Maintenance Mode</h2>
                            <p data-se570e209d="">Temporarily make your site unavailable for visitors.</p>
                          </div>
                        </header>
                        <label data-se570e209d="" className="maintenance">
                          <SettingsSwitch
                            modelValue={form.maintenance}
                            onUpdateModelValue={($value: any) => {
                              form.maintenance = $value;
                            }}
                          />
                          <span data-se570e209d="">
                            Enable maintenance mode
                            <span data-se570e209d="" className="block text-[13px] font-normal text-[#282653]">
                              When enabled, only administrators can access the site.
                            </span>
                          </span>
                        </label>
                        <label data-se570e209d="" className="message">
                          <span data-se570e209d="" className="pt-1.5">
                            Maintenance message
                          </span>
                          <span data-se570e209d="">
                            <Textarea
                              modelValue={form.message}
                              onUpdateModelValue={($value: any) => {
                                form.message = $value;
                              }}
                              maxLength={250}
                            />
                            <small data-se570e209d="">
                              {form.message.length}
                              {" / 250 characters"}
                            </small>
                          </span>
                        </label>
                      </article>
                    </section>
                    <section data-se570e209d="">
                      <article data-se570e209d="">
                        <header data-se570e209d="">
                          <span data-se570e209d="">
                            <Monitor />
                          </span>
                          <div data-se570e209d="">
                            <h2 data-se570e209d="">System Information</h2>
                            <p data-se570e209d="">Key information about your site and server environment.</p>
                          </div>
                        </header>
                        <div data-se570e209d="" className="info">
                          {each(information, (column, index) => (
                            <dl data-se570e209d="" key={index}>
                              {each(column, ([label, value]) => (
                                <div data-se570e209d="" key={label}>
                                  <dt data-se570e209d="">{label}</dt>
                                  <dd data-se570e209d="">{value}</dd>
                                </div>
                              ))}
                            </dl>
                          ))}
                        </div>
                      </article>
                      <article data-se570e209d="">
                        <header data-se570e209d="">
                          <span data-se570e209d="">
                            <Settings />
                          </span>
                          <div data-se570e209d="">
                            <h2 data-se570e209d="">Advanced System</h2>
                            <p data-se570e209d="">Additional system tools and configuration options.</p>
                          </div>
                        </header>
                        <div data-se570e209d="" className="tools">
                          {each(tools, ([label, icon]) => (
                            <button
                              data-se570e209d=""
                              key={label}
                              type="button"
                              disabled={running}
                              onClick={($event: any) => {
                                runTool(label);
                              }}
                            >
                              <Dynamic as={icon} />
                              {label}
                            </button>
                          ))}
                        </div>
                        <div data-se570e209d="" aria-live="polite">
                          {running ? <p data-se570e209d="">Running…</p> : null}
                          {each(output, (line, __index) => (
                            <p data-se570e209d="" key={line}>
                              {line}
                            </p>
                          ))}
                        </div>
                      </article>
                    </section>
                  </div>
                </fieldset>
              </div>
            </main>
            <SettingsActions disabled={disabled} onReset={reset} onDiscard={discard} />
          </form>
        </AppLayout>
      </>
    );
  };
});
export default Runtime;
