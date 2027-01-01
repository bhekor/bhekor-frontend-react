import { screen, viewValues, scopeRef, each, cssStyle, Dynamic } from "@/model";
import { Input } from "@/components/controls";
import SettingsActions from "@/components/website-settings/SettingsActions";
import SettingsSwitch from "@/components/website-settings/SettingsSwitch";
import { useCmsPermissions } from "@/composables/useCmsPermissions";
import AppLayout from "@/layouts/Administration";
import { apiData } from "@/lib/api";
import { notifyApiError, toast } from "@core/notifications/index";
import { Head } from "@inertiajs/react";
import { pageData } from "@/model";

import {
  ChartColumn,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  Layers,
  Megaphone,
  Puzzle,
  RefreshCw,
  Settings,
  Users,
} from "lucide-react";
import { field } from "@/model";
import IntegrationLogo from "./IntegrationLogo";
import SettingsHeading from "./SettingsHeading";
import SettingsNav from "./SettingsNav";
import { usePreferences } from "./usePreferences";
import "./Integrations.css";

const Integrations = screen(function IntegrationsController(ctx) {
  const groups = [
    {
      title: "OAuth & Social Login",
      icon: Users,
      description: "Allow users to sign in using their existing accounts.",
      services: ["Google", "Facebook", "GitHub", "X (Twitter)", "LinkedIn"],
    },
    {
      title: "Analytics & Tracking",
      icon: ChartColumn,
      description: "Connect analytics and tracking services to monitor your site.",
      services: ["Google Analytics", "Google Tag Manager", "Matomo"],
    },
    {
      title: "Marketing & Communication",
      icon: Megaphone,
      description: "Integrate with email marketing and communication platforms.",
      services: ["Mailchimp", "Brevo (Sendinblue)", "SendGrid"],
    },
    {
      title: "Payment Gateways",
      icon: CreditCard,
      description: "Accept payments and manage transactions on your site.",
      services: ["Stripe", "PayPal"],
    },
    {
      title: "Other Integrations",
      icon: Puzzle,
      description: "Connect additional services and external tools.",
      services: ["reCAPTCHA", "Cloudflare"],
    },
  ];
  const baseUrl = window.location.origin + "/api/v1";
  const apiKey = field("");
  const reveal = field(false);
  function defaults() {
    const enabled: Record<string, boolean> = {};
    return { rest: true, webhooks: true, enabled, measurement: "", container: "", matomoSite: "" };
  }
  const { form, loading, saving, disabled, save, discard, reset, error, load, ready } = usePreferences(
    "integrations",
    defaults(),
  );
  const { canManageSettings } = useCmsPermissions();
  const rotating = field(false);
  async function regenerate() {
    if (
      !canManageSettings.value ||
      rotating.value ||
      !confirm("Replace the existing read-only API key immediately? Clients using it will lose access.")
    )
      return;
    rotating.value = true;
    try {
      const { data } = await apiData<{ key: string }>("/api/v1/settings/rotate-key", { method: "POST" });
      apiKey.value = data.key;
      toast.success("API key rotated. Copy it before leaving this page.");
    } catch (e) {
      notifyApiError(e, { fallback: "Key rotation failed." });
    } finally {
      rotating.value = false;
    }
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.info("Copied to clipboard.");
    } catch {
      toast.info("Clipboard unavailable. Select the value to copy it.");
    }
  }
  const urls = pageData().props.cms as { integration_urls?: Record<string, string> };
  const serviceFields: Record<string, "measurement" | "container" | "matomoSite"> = {
    "Google Analytics": "measurement",
    "Google Tag Manager": "container",
    Matomo: "matomoSite",
  };
  const selected = field("");
  const configDialog = field<HTMLDialogElement>();
  function configure(name: string) {
    selected.value = name;
    configDialog.value?.showModal();
  }
  const bindings = {
    groups,
    baseUrl,
    apiKey,
    reveal,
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
    canManageSettings,
    rotating,
    urls,
    serviceFields,
    selected,
    configDialog,
  };
  return ($slots) => {
    const {
      groups,
      baseUrl,
      apiKey,
      reveal,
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
      canManageSettings,
      rotating,
      urls,
      serviceFields,
      selected,
      configDialog,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Integrations" />
        <AppLayout>
          <dialog
            data-s2b64a2d8b=""
            ref={scopeRef(bindings.configDialog)}
            className="m-auto max-w-lg rounded-xl bg-white p-6 shadow-xl backdrop:bg-black/40"
          >
            <h2 data-s2b64a2d8b="" className="text-lg font-bold">
              {selected}
            </h2>
            {serviceFields[selected] ? (
              <label data-s2b64a2d8b="" className="my-4 block">
                {selected === "Matomo"
                  ? "Site ID (set CMS_MATOMO_URL on the server)"
                  : selected === "Google Analytics"
                    ? "Measurement ID (G-…)"
                    : "Container ID (GTM-…)"}{" "}
                <Input
                  modelValue={form[serviceFields[selected]]}
                  onUpdateModelValue={($value: any) => {
                    form[serviceFields[selected]] = $value;
                  }}
                  disabled={disabled}
                />
              </label>
            ) : urls?.integration_urls?.[selected] ? (
              <a
                data-s2b64a2d8b=""
                className="block py-4 text-violet-700"
                href={urls.integration_urls[selected]}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open provider configuration
              </a>
            ) : (
              <p data-s2b64a2d8b="" className="my-4">
                {" No provider adapter is configured. Install and configure the "}
                {selected}
                {" integration on the server to enable this service. "}
              </p>
            )}
            <button
              data-s2b64a2d8b=""
              className="text-violet-700"
              onClick={($event: any) => {
                configDialog?.close();
              }}
            >
              Close
            </button>
          </dialog>
          <form
            data-s2b64a2d8b=""
            onSubmit={($event: any) => {
              $event.preventDefault();
              (save as Function)($event);
            }}
            className="settings-editor text-[#171626]"
          >
            {error ? (
              <div data-s2b64a2d8b="" role="alert" className="p-3 text-red-700">
                {error}{" "}
                {!ready ? (
                  <button data-s2b64a2d8b="" type="button" onClick={load}>
                    Retry
                  </button>
                ) : null}
              </div>
            ) : null}
            {saving ? (
              <div data-s2b64a2d8b="" role="status">
                Saving…
              </div>
            ) : null}
            <main data-s2b64a2d8b="" scroll-region="" className="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
              <SettingsHeading
                title="Integrations"
                description="Connect Branble CMS with third-party services and external platforms."
              />
              <div data-s2b64a2d8b="" className="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)]">
                <SettingsNav
                  loading={loading}
                  className="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3"
                  active="Integrations"
                />
                <fieldset data-s2b64a2d8b="" style={cssStyle("display: contents")} disabled={disabled}>
                  <div data-s2b64a2d8b="" className="panels">
                    <article data-s2b64a2d8b="">
                      <header data-s2b64a2d8b="">
                        <span data-s2b64a2d8b="">
                          <Layers />
                        </span>
                        <div data-s2b64a2d8b="">
                          <h2 data-s2b64a2d8b="">API Access</h2>
                          <p data-s2b64a2d8b="">Enable and manage API access for external applications.</p>
                        </div>
                      </header>
                      <div data-s2b64a2d8b="" className="api">
                        <label data-s2b64a2d8b="" className="flex items-center gap-3">
                          <SettingsSwitch
                            modelValue={form.rest}
                            onUpdateModelValue={($value: any) => {
                              form.rest = $value;
                            }}
                          />
                          Enable anonymous REST API reads
                        </label>
                        <label data-s2b64a2d8b="" className="flex items-center gap-3">
                          <SettingsSwitch
                            modelValue={form.webhooks}
                            onUpdateModelValue={($value: any) => {
                              form.webhooks = $value;
                            }}
                          />
                          Enable Webhooks
                        </label>
                        <div data-s2b64a2d8b="" className="field">
                          <label data-s2b64a2d8b="" htmlFor="api-url">
                            API Base URL
                          </label>
                          <Input id="api-url" readOnly modelValue={baseUrl} />
                          <button
                            data-s2b64a2d8b=""
                            type="button"
                            aria-label="Copy API base URL"
                            onClick={($event: any) => {
                              copy(baseUrl);
                            }}
                          >
                            <Copy />
                          </button>
                        </div>
                        <div data-s2b64a2d8b="" className="field">
                          <label
                            data-s2b64a2d8b=""
                            title="Bearer key for read-only /public endpoints when anonymous access is off"
                            htmlFor="api-key"
                          >
                            API Key
                          </label>
                          <span data-s2b64a2d8b="" className="relative min-w-0 flex-1">
                            <Input
                              id="api-key"
                              placeholder="Shown once after rotation"
                              readOnly
                              className="!pr-10"
                              type={reveal ? "text" : "password"}
                              modelValue={apiKey}
                            />
                            <button
                              data-s2b64a2d8b=""
                              type="button"
                              className="eye"
                              aria-label={reveal ? "Hide API key" : "Show API key"}
                              onClick={($event: any) => {
                                bindings.reveal.value = !reveal;
                              }}
                            >
                              <Dynamic as={reveal ? EyeOff : Eye} />
                            </button>
                          </span>
                          <button
                            data-s2b64a2d8b=""
                            type="button"
                            aria-label="Copy API key"
                            disabled={!apiKey}
                            onClick={($event: any) => {
                              copy(apiKey);
                            }}
                          >
                            <Copy />
                          </button>
                          <button
                            data-s2b64a2d8b=""
                            type="button"
                            aria-label="Refresh API key"
                            disabled={rotating || !canManageSettings}
                            onClick={regenerate}
                          >
                            <RefreshCw />
                          </button>
                        </div>
                      </div>
                    </article>
                    {each(groups, (group, __index) => (
                      <article data-s2b64a2d8b="" key={group.title}>
                        <header data-s2b64a2d8b="">
                          <span data-s2b64a2d8b="">
                            <Dynamic as={group.icon} />
                          </span>
                          <div data-s2b64a2d8b="">
                            <h2 data-s2b64a2d8b="">{group.title}</h2>
                            <p data-s2b64a2d8b="">{group.description}</p>
                          </div>
                        </header>
                        <div data-s2b64a2d8b="" className="services">
                          {each(group.services, (name, __index) => (
                            <div data-s2b64a2d8b="" key={name} className="service">
                              <label data-s2b64a2d8b="">
                                <IntegrationLogo name={name} />
                                <span data-s2b64a2d8b="">{name}</span>
                                <SettingsSwitch
                                  disabled={!serviceFields[name] && !urls?.integration_urls?.[name]}
                                  modelValue={form.enabled[name]}
                                  onUpdateModelValue={($value: any) => {
                                    form.enabled[name] = $value;
                                  }}
                                />
                              </label>
                              <button
                                data-s2b64a2d8b=""
                                type="button"
                                aria-label={"Configure " + name}
                                onClick={($event: any) => {
                                  configure(name);
                                }}
                              >
                                <Settings />
                                {"Configure "}
                              </button>
                            </div>
                          ))}
                        </div>
                      </article>
                    ))}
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
export default Integrations;
