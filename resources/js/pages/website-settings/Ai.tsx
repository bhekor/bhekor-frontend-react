import { screen, viewValues, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import ProviderModel, { type ModelOption } from "@/components/ai/ProviderModel";
import { Button } from "@/components/controls";
import { ConfirmDialog } from "@/components/controls";
import { Input } from "@/components/controls";
import SettingsSelect from "@/components/website-settings/SettingsSelect";
import SettingsSwitch from "@/components/website-settings/SettingsSwitch";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, apiRequest } from "@/lib/api";
import { Head, Link } from "@inertiajs/react";

import { Eye, EyeOff, KeyRound, Sparkles } from "lucide-react";
import { derived, field } from "@/model";
import SettingsHeading from "./SettingsHeading";
import SettingsNav from "./SettingsNav";
import "./Ai.css";

const Ai = screen(function AiController(ctx) {
  type Profile = { endpoint: string; model: string; enabled: boolean };
  type Preferences = {
    mode: string;
    prefer: string;
    fallback: boolean;
    primary: string;
    profiles: Record<string, Profile>;
  };
  const props = ctx.inputs<{
    editable: boolean;
    preferences: Preferences;
    platform: ModelOption[];
    catalog: Record<string, { name: string; endpoint: string; suggestion: string }>;
  }>();
  const prefs = field(props.preferences);
  const mode = field(prefs.value.mode);
  const prefer = field(prefs.value.prefer);
  const fallback = field(prefs.value.fallback);
  const provider = field(prefs.value.primary);
  const current = derived(() => props.catalog[provider.value]);
  const saved = derived(() => prefs.value.profiles[provider.value]);
  const endpoint = field("");
  const model = field("");
  const key = field("");
  const enabled = field(true);
  const visible = field(false);
  const busy = field("");
  const notice = field("");
  const failed = field(false);
  const changed = derived(
    () =>
      !!key.value ||
      endpoint.value !== saved.value?.endpoint ||
      model.value !== saved.value?.model ||
      enabled.value !== saved.value?.enabled,
  );
  const removeOpen = field(false);
  const locked = derived(() => !!busy.value || !props.editable);
  const providerOptions = derived(() =>
    Object.entries(props.catalog).map(([value, item]) => ({
      value,
      label: item.name + (prefs.value.profiles[value] ? " · Saved" : ""),
    })),
  );
  function selectProvider(id: string) {
    if (provider.value === id) return;
    provider.value = id;
    load();
  }
  function load() {
    endpoint.value = saved.value?.endpoint ?? current.value.endpoint;
    model.value = saved.value?.model ?? current.value.suggestion;
    enabled.value = saved.value?.enabled ?? true;
    key.value = "";
    visible.value = false;
    notice.value = "";
    failed.value = false;
  }
  load();
  async function submit(action: string) {
    if (locked.value) return;
    removeOpen.value = false;
    busy.value = action;
    notice.value = "";
    failed.value = false;
    try {
      const values =
        action === "save"
          ? {
              mode: mode.value,
              prefer: prefer.value,
              fallback: fallback.value,
              enabled: enabled.value,
              ...(mode.value === "platform"
                ? {}
                : { endpoint: endpoint.value, model: model.value, key: key.value }),
            }
          : {};
      const result = await apiRequest<{ data: Preferences | { status: string } }>(
        adminUrl("/website-settings/ai"),
        {
          method: "PUT",
          body: JSON.stringify({ action, provider: provider.value, ...values }),
        },
      );
      if ("status" in result.data) {
        notice.value = result.data.status;
        failed.value = result.data.status !== "Connected";
      } else {
        prefs.value = result.data;
        load();
        notice.value = action === "remove" ? "Configuration removed." : "Configuration saved.";
      }
    } catch (error) {
      failed.value = true;
      notice.value = error instanceof ApiClientError ? error.message : "Unable to reach the server.";
    } finally {
      busy.value = "";
    }
  }
  const bindings = {
    props,
    prefs,
    mode,
    prefer,
    fallback,
    provider,
    current,
    saved,
    endpoint,
    model,
    key,
    enabled,
    visible,
    busy,
    notice,
    failed,
    changed,
    removeOpen,
    locked,
    providerOptions,
  };
  return ($slots) => {
    const {
      props,
      prefs,
      mode,
      prefer,
      fallback,
      provider,
      current,
      saved,
      endpoint,
      model,
      key,
      enabled,
      visible,
      busy,
      notice,
      failed,
      changed,
      removeOpen,
      locked,
      providerOptions,
    } = viewValues(bindings);
    const { editable, preferences, platform, catalog } = props;
    return (
      <>
        <Head title="AI Configuration" />
        <AppLayout>
          <div data-sa5300fc51="" className="settings-editor text-[#171626]">
            <main data-sa5300fc51="" scroll-region="" className="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
              <SettingsHeading
                title="AI Configuration"
                description="Choose how AI Chat connects to a model for your account."
              />
              <div data-sa5300fc51="" className="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)]">
                <SettingsNav
                  active="AI Configuration"
                  className="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3"
                />
                <form
                  data-sa5300fc51=""
                  className="min-w-0 space-y-4 text-sm"
                  onSubmit={($event: any) => {
                    $event.preventDefault();
                    submit("save");
                  }}
                  onInput={($event: any) => {
                    bindings.notice.value = "";
                  }}
                >
                  <fieldset data-sa5300fc51="" disabled={locked} className="space-y-4">
                    <section data-sa5300fc51="" className="settings-surface rounded-2xl bg-white p-5">
                      <h2 data-sa5300fc51="">
                        <Sparkles />
                        AI provider mode
                      </h2>
                      <div data-sa5300fc51="" className="grid gap-3 lg:grid-cols-3">
                        {each(
                          [
                            ["platform", "Platform default", "Use the server’s providers and credits."],
                            ["personal", "My own API", "Use only my saved keys."],
                            ["hybrid", "Hybrid / Automatic", "Choose which account to try first."],
                          ],
                          ([id, name, description]) => (
                            <label
                              data-sa5300fc51=""
                              key={id}
                              className="cursor-pointer rounded-xl p-4 ring-1 ring-violet-100 has-[:checked]:bg-violet-50 has-[:checked]:ring-violet-500"
                            >
                              <input
                                data-sa5300fc51=""
                                checked={mode === id}
                                onChange={(arg: any) => {
                                  (($event: any) => {
                                    bindings.mode.value = id;
                                  })(arg);
                                  (load as Function)(arg);
                                }}
                                type="radio"
                                value={id}
                                className="mr-2 accent-violet-700"
                              />
                              {name} <p data-sa5300fc51="">{description}</p>
                            </label>
                          ),
                        )}
                      </div>
                      {mode !== "personal" ? (
                        <div data-sa5300fc51="" className="mt-5">
                          <h3 data-sa5300fc51="" className="mb-2 text-sm font-bold">
                            Platform models
                          </h3>
                          {platform.length ? (
                            <ul
                              data-sa5300fc51=""
                              className="divide-y divide-violet-100 rounded-xl bg-[#faf9fd] px-4"
                            >
                              {each(platform, (option, index) => (
                                <li data-sa5300fc51="" key={option.id} className="flex items-center gap-3 py-3">
                                  <ProviderModel option={option} />
                                  {index === 0 ? (
                                    <span
                                      data-sa5300fc51=""
                                      className="rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-700"
                                    >
                                      Default
                                    </span>
                                  ) : null}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p data-sa5300fc51="">No platform provider configured.</p>
                          )}
                        </div>
                      ) : null}
                      {mode === "hybrid" ? (
                        <div data-sa5300fc51="" className="mt-4 grid gap-2">
                          <label data-sa5300fc51="" htmlFor="ai-preference">
                            Preferred account
                          </label>
                          <SettingsSelect
                            id="ai-preference"
                            modelValue={prefer}
                            onUpdateModelValue={(arg: any) => {
                              (($value: any) => {
                                bindings.prefer.value = $value;
                              })(arg);
                              (
                                (($event: any) => {
                                  bindings.notice.value = "";
                                }) as Function
                              )(arg);
                            }}
                            disabled={locked}
                            label="Preferred account"
                            options={[
                              { value: "personal", label: "My own API" },
                              { value: "platform", label: "Platform" },
                            ]}
                          />
                        </div>
                      ) : null}
                      {mode !== "platform" ? (
                        <label data-sa5300fc51="" className="mt-4 flex items-center gap-3">
                          <SettingsSwitch
                            modelValue={fallback}
                            onUpdateModelValue={($value: any) => {
                              bindings.fallback.value = $value;
                            }}
                          />
                          {" Allow fallback to other enabled providers "}
                          {mode === "hybrid"
                            ? "including the other account and its credits"
                            : "using my keys only"}
                        </label>
                      ) : null}
                    </section>
                    {mode !== "platform" ? (
                      <section data-sa5300fc51="" className="settings-surface rounded-2xl bg-white p-5">
                        <h2 data-sa5300fc51="">
                          <KeyRound />
                          Personal API details
                        </h2>
                        <div data-sa5300fc51="" className="grid gap-4 md:grid-cols-2">
                          <div data-sa5300fc51="" className="grid content-start gap-2">
                            <label data-sa5300fc51="" htmlFor="ai-provider">
                              Provider
                            </label>
                            <SettingsSelect
                              id="ai-provider"
                              label="Provider"
                              modelValue={provider}
                              options={providerOptions}
                              disabled={locked}
                              onUpdateModelValue={selectProvider}
                            />
                          </div>
                          <label data-sa5300fc51="">
                            Model ID
                            <Input
                              className="field"
                              modelValue={model}
                              onUpdateModelValue={($value: any) => {
                                bindings.model.value = $value;
                              }}
                              required
                              placeholder={current.suggestion || "Your model ID"}
                              maxLength={160}
                            />
                          </label>
                          <label data-sa5300fc51="" className="md:col-span-2">
                            API endpoint
                            <Input
                              className="field"
                              modelValue={endpoint}
                              onUpdateModelValue={($value: any) => {
                                bindings.endpoint.value = $value;
                              }}
                              type="url"
                              required
                              placeholder={current.endpoint || "https://gateway.example.com/v1/chat/completions"}
                            />
                            <p data-sa5300fc51="">
                              {" Use the default or a server-approved HTTPS URL. "}
                              {provider === "gemini"
                                ? "The model and generation method are appended automatically."
                                : ""}
                            </p>
                          </label>
                          <div data-sa5300fc51="" className="md:col-span-2">
                            <label data-sa5300fc51="" htmlFor="ai-key">
                              API key
                            </label>
                            <div data-sa5300fc51="" className="relative">
                              <Input
                                id="ai-key"
                                modelValue={key}
                                onUpdateModelValue={($value: any) => {
                                  bindings.key.value = $value;
                                }}
                                type={visible ? "text" : "password"}
                                required={!saved || saved.endpoint !== endpoint}
                                autoComplete="new-password"
                                spellCheck="false"
                                className="field pr-12"
                                placeholder={
                                  saved && saved.endpoint === endpoint
                                    ? "Key saved · Leave blank to keep it"
                                    : "Enter your API key"
                                }
                              />
                              <Button
                                variant="ghost"
                                size="icon"
                                type="button"
                                className="absolute right-1 top-1/2 size-8 -translate-y-1/2"
                                aria-label={visible ? "Hide key" : "Show key"}
                                onClick={($event: any) => {
                                  bindings.visible.value = !visible;
                                }}
                              >
                                <Dynamic as={visible ? EyeOff : Eye} className="size-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                        <label data-sa5300fc51="" className="mt-4 flex items-center gap-3">
                          <SettingsSwitch
                            modelValue={enabled}
                            onUpdateModelValue={($value: any) => {
                              bindings.enabled.value = $value;
                            }}
                          />
                          Enable this provider
                        </label>
                        <p data-sa5300fc51="">
                          {
                            " Saving makes this your preferred personal provider. Testing sends a short message using the saved key and may incur charges. "
                          }
                        </p>
                        <div data-sa5300fc51="" className="mt-4 flex flex-wrap gap-4">
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={!saved || changed}
                            onClick={($event: any) => {
                              submit("test");
                            }}
                          >
                            {busy === "test" ? "Testing…" : "Test Connection"}
                          </Button>
                          {saved ? (
                            <Button
                              type="button"
                              variant="ghost"
                              className="text-red-600 hover:text-red-700"
                              onClick={($event: any) => {
                                bindings.removeOpen.value = true;
                              }}
                            >
                              Remove Configuration
                            </Button>
                          ) : null}
                        </div>
                      </section>
                    ) : null}
                    <div data-sa5300fc51="" className="flex flex-wrap items-center gap-4">
                      <Button type="submit">{busy === "save" ? "Saving…" : "Save Configuration"}</Button>
                      <Link href={adminUrl("/ai-chat")} className="font-semibold text-violet-700">
                        Open AI Chat
                      </Link>
                      <span
                        data-sa5300fc51=""
                        role="status"
                        className={cx(failed ? "text-red-600" : "text-emerald-700")}
                      >
                        {notice}
                      </span>
                    </div>
                  </fieldset>
                  {!editable ? <p data-sa5300fc51="">You need permission to update website settings.</p> : null}
                </form>
                <ConfirmDialog
                  open={removeOpen}
                  onUpdateOpen={($value: any) => {
                    bindings.removeOpen.value = $value;
                  }}
                  title="Remove configuration?"
                  description={"Remove the saved API key and settings for " + current.name + "?"}
                  confirmLabel="Remove Configuration"
                  variant="destructive"
                  onConfirm={($event: any) => {
                    submit("remove");
                  }}
                />
              </div>
            </main>
          </div>
        </AppLayout>
      </>
    );
  };
});
export default Ai;
