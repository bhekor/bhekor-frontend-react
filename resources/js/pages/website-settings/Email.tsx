import { screen, viewValues, each, cssStyle, Dynamic } from "@/model";
import { Input } from "@/components/controls";
import SettingsActions from "@/components/website-settings/SettingsActions";
import SettingsSelect from "@/components/website-settings/SettingsSelect";
import SettingsSwitch from "@/components/website-settings/SettingsSwitch";
import AppLayout from "@/layouts/Administration";
import { apiData } from "@/lib/api";
import { notifyApiError, toast } from "@core/notifications/index";
import { Head } from "@inertiajs/react";

import { Bell, Eye, EyeOff, Info, Layers, Mail, Send, Settings } from "lucide-react";
import { field } from "@/model";
import SettingsHeading from "./SettingsHeading";
import SettingsNav from "./SettingsNav";
import { usePreferences } from "./usePreferences";
import "./Email.css";

const Email = screen(function EmailController(ctx) {
  const providers = [
    ["Gmail", "smtp.gmail.com"],
    ["Outlook", "smtp.office365.com"],
    ["SendGrid", "smtp.sendgrid.net"],
    ["Mailgun", "smtp.mailgun.org"],
    ["Amazon SES", "email-smtp.us-east-1.amazonaws.com"],
  ] as const;
  const notifications = [
    ["registration", "User registration", "Send a welcome email to new users."],
    ["passwordReset", "Password reset", "Allow users to reset their password via email."],
    ["published", "Content published", "Notify relevant users when content is published."],
    ["comments", "Comments", "Send comment notifications to authors and moderators."],
    ["updates", "System updates", "Send important system and security notifications."],
  ] as const;
  function defaults() {
    return {
      name: "",
      from: "",
      reply: "",
      method: "SMTP",
      host: "",
      port: 587,
      encryption: "TLS",
      username: "",
      password: "",
      auth: true,
      registration: true,
      passwordReset: true,
      published: true,
      comments: false,
      updates: true,
    };
  }
  const { form, loading, saving, disabled, save, discard, reset, error, load, ready, dirty } = usePreferences(
    "email",
    defaults(),
  );
  const reveal = field(false);
  const recipient = field("");
  function preset(host: string) {
    Object.assign(form.value, {
      method: "SMTP",
      host,
      port: 587,
      encryption: "TLS",
      auth: true,
      username: "",
      password: "",
    });
    reveal.value = false;
  }
  const testing = field(false);
  async function testEmail() {
    if (testing.value || disabled.value) return;
    if (dirty.value) {
      toast.info("Save email settings before sending a test.");
      return;
    }
    if (!recipient.value) {
      toast.info("Enter a recipient.");
      return;
    }
    testing.value = true;
    try {
      await apiData("/api/v1/settings/test-email", {
        method: "POST",
        body: JSON.stringify({ recipient: recipient.value }),
      });
      toast.success("Test email accepted by the mail transport.");
    } catch (e) {
      notifyApiError(e, { fallback: "Unable to send test email." });
    } finally {
      testing.value = false;
    }
  }
  const bindings = {
    providers,
    notifications,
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
    dirty,
    reveal,
    recipient,
    testing,
  };
  return ($slots) => {
    const {
      providers,
      notifications,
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
      dirty,
      reveal,
      recipient,
      testing,
    } = viewValues(bindings);
    return (
      <>
        <Head title="Email" />
        <AppLayout>
          <form
            data-s7400581df=""
            onSubmit={($event: any) => {
              $event.preventDefault();
              (save as Function)($event);
            }}
            className="settings-editor text-[#171626]"
          >
            {error ? (
              <div data-s7400581df="" role="alert" className="p-3 text-red-700">
                {error}{" "}
                {!ready ? (
                  <button data-s7400581df="" type="button" onClick={load}>
                    Retry
                  </button>
                ) : null}
              </div>
            ) : null}
            {saving ? (
              <div data-s7400581df="" role="status">
                Saving…
              </div>
            ) : null}
            <main data-s7400581df="" scroll-region="" className="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
              <SettingsHeading
                title="Email"
                description="Configure how your site sends emails, including mail server, sender details, and email options."
              />
              <div data-s7400581df="" className="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)_minmax(0,1.08fr)]">
                <SettingsNav
                  loading={loading}
                  className="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3"
                  active="Email"
                />
                <fieldset data-s7400581df="" style={cssStyle("display: contents")} disabled={disabled}>
                  <section data-s7400581df="" className="grid min-w-0 content-start gap-3.5">
                    <article data-s7400581df="">
                      <header data-s7400581df="">
                        <span data-s7400581df="">
                          <Mail />
                        </span>
                        <div data-s7400581df="">
                          <h2 data-s7400581df="">Email Settings</h2>
                          <p data-s7400581df="">Set up the default email sender and delivery method.</p>
                        </div>
                      </header>
                      <div data-s7400581df="" className="fields">
                        <label data-s7400581df="">
                          From name
                          <Input
                            modelValue={form.name}
                            onUpdateModelValue={($value: any) => {
                              form.name = $value;
                            }}
                          />
                        </label>
                        <label data-s7400581df="">
                          From email
                          <Input
                            type="email"
                            modelValue={form.from}
                            onUpdateModelValue={($value: any) => {
                              form.from = $value;
                            }}
                          />
                        </label>
                        <label data-s7400581df="">
                          Reply-to email
                          <Input
                            type="email"
                            modelValue={form.reply}
                            onUpdateModelValue={($value: any) => {
                              form.reply = $value;
                            }}
                          />
                        </label>
                        <label data-s7400581df="">
                          Mail method
                          <SettingsSelect
                            modelValue={form.method}
                            onUpdateModelValue={($value: any) => {
                              form.method = $value;
                            }}
                            label="Mail method"
                            options={["SMTP", "PHP Mail", "Sendmail"]}
                          />
                        </label>
                      </div>
                    </article>
                    <article data-s7400581df="">
                      <header data-s7400581df="">
                        <span data-s7400581df="">
                          <Layers />
                        </span>
                        <div data-s7400581df="">
                          <h2 data-s7400581df="">SMTP Configuration</h2>
                          <p data-s7400581df="">Configure your SMTP mail server settings.</p>
                        </div>
                      </header>
                      <div data-s7400581df="" className="fields smtp">
                        <label data-s7400581df="">
                          SMTP host
                          <Input
                            modelValue={form.host}
                            onUpdateModelValue={($value: any) => {
                              form.host = $value;
                            }}
                          />
                        </label>
                        <label data-s7400581df="">
                          SMTP port
                          <Input
                            type="number"
                            min="1"
                            max="65535"
                            className="max-w-[137px]"
                            modelValue={form.port}
                            onUpdateModelValue={($value: any) => {
                              form.port = $value;
                            }}
                          />
                        </label>
                        <label data-s7400581df="">
                          Encryption
                          <SettingsSelect
                            modelValue={form.encryption}
                            onUpdateModelValue={($value: any) => {
                              form.encryption = $value;
                            }}
                            label="Encryption"
                            options={["TLS", "SSL", "None"]}
                          />
                        </label>
                        <label data-s7400581df="">
                          SMTP username
                          <Input
                            autoComplete="off"
                            modelValue={form.username}
                            onUpdateModelValue={($value: any) => {
                              form.username = $value;
                            }}
                          />
                        </label>
                        <div data-s7400581df="" className="field">
                          <label data-s7400581df="" htmlFor="smtp-password">
                            SMTP password
                          </label>
                          <span data-s7400581df="" className="relative min-w-0">
                            <Input
                              id="smtp-password"
                              placeholder="Leave blank to keep existing password"
                              type={reveal ? "text" : "password"}
                              modelValue={form.password}
                              onUpdateModelValue={($value: any) => {
                                form.password = $value;
                              }}
                              autoComplete="new-password"
                              className="!pr-10"
                            />
                            <button
                              data-s7400581df=""
                              type="button"
                              className="absolute inset-y-0 right-0 grid w-10 place-items-center"
                              aria-label={reveal ? "Hide password" : "Show password"}
                              onClick={($event: any) => {
                                bindings.reveal.value = !reveal;
                              }}
                            >
                              <Dynamic as={reveal ? EyeOff : Eye} className="size-[18px]" />
                            </button>
                          </span>
                        </div>
                      </div>
                      <label data-s7400581df="" className="mt-3 flex items-center gap-3">
                        <SettingsSwitch
                          modelValue={form.auth}
                          onUpdateModelValue={($value: any) => {
                            form.auth = $value;
                          }}
                        />
                        Use SMTP authentication
                      </label>
                    </article>
                    <article data-s7400581df="">
                      <header data-s7400581df="">
                        <span data-s7400581df="">
                          <Settings />
                        </span>
                        <div data-s7400581df="">
                          <h2 data-s7400581df="">Email Provider Presets</h2>
                          <p data-s7400581df="">Quickly configure popular email providers.</p>
                        </div>
                      </header>
                      <div data-s7400581df="" className="presets">
                        {each(providers, ([name, host]) => (
                          <button
                            data-s7400581df=""
                            key={name}
                            type="button"
                            aria-pressed={form.host === host}
                            onClick={($event: any) => {
                              preset(host);
                            }}
                          >
                            <svg data-s7400581df="" viewBox="0 0 32 26" aria-hidden="true">
                              {name === "Gmail" ? (
                                <g data-s7400581df="" fill="none" strokeWidth="4.5">
                                  <path data-s7400581df="" d="M23 6A10 10 0 0 0 7 8" stroke="#ea4335" />
                                  <path data-s7400581df="" d="M7 8Q4 13 7 18" stroke="#fbbc05" />
                                  <path data-s7400581df="" d="M7 18A10 10 0 0 0 23 20" stroke="#34a853" />
                                  <path data-s7400581df="" d="M23 20Q26 17 26 13H16" stroke="#4285f4" />
                                </g>
                              ) : name === "Outlook" ? (
                                <g data-s7400581df="">
                                  <rect data-s7400581df="" x="10" y="2" width="19" height="21" fill="#0777d3" />
                                  <path data-s7400581df="" d="M11 8H31V24H11Z" fill="#28a8ea" />
                                  <path data-s7400581df="" d="M11 8L21 16L31 8" fill="#0756a6" />
                                  <path data-s7400581df="" d="M1 5L17 1V25L1 21Z" fill="#0054b7" />
                                  <ellipse
                                    data-s7400581df=""
                                    cx="9"
                                    cy="13"
                                    rx="3.5"
                                    ry="5"
                                    stroke="white"
                                    strokeWidth="2"
                                    fill="none"
                                  />
                                </g>
                              ) : name === "SendGrid" ? (
                                <g data-s7400581df="">
                                  <path data-s7400581df="" fill="#42c7f5" d="M5 12H18V25H5ZM15 2H28V15H15Z" />
                                  <path
                                    data-s7400581df=""
                                    fill="#0088ea"
                                    d="M5 18H12V25H5ZM21 2H28V9H21ZM12 8H21V18H12Z"
                                  />
                                  <path data-s7400581df="" fill="#1665be" d="M15 8H21V15H15Z" />
                                </g>
                              ) : name === "Mailgun" ? (
                                <g data-s7400581df="" fill="none" stroke="#e50018" strokeWidth="2.6">
                                  <circle data-s7400581df="" cx="16" cy="13" r="5" />
                                  <path data-s7400581df="" d="M21 8V15C21 20 27 18 27 13A11 11 0 1 0 24 21" />
                                </g>
                              ) : (
                                <g data-s7400581df="">
                                  <text data-s7400581df="" x="1" y="15" fontSize="17" fontWeight="600">
                                    aws
                                  </text>
                                  <path
                                    data-s7400581df=""
                                    d="M1 18Q13 28 28 18M24 18L30 17L28 22"
                                    fill="none"
                                    stroke="#ff9900"
                                    strokeWidth="1.8"
                                  />
                                </g>
                              )}
                            </svg>
                            {name}
                          </button>
                        ))}
                      </div>
                    </article>
                  </section>
                  <section data-s7400581df="" className="grid min-w-0 content-start gap-3.5">
                    <article data-s7400581df="">
                      <header data-s7400581df="">
                        <span data-s7400581df="">
                          <Send />
                        </span>
                        <div data-s7400581df="">
                          <h2 data-s7400581df="">Test Email</h2>
                          <p data-s7400581df="">Send a test email to verify your configuration.</p>
                        </div>
                      </header>
                      <div data-s7400581df="" className="fields test">
                        <label data-s7400581df="">
                          Recipient email
                          <Input
                            modelValue={recipient}
                            onUpdateModelValue={($value: any) => {
                              bindings.recipient.value = $value;
                            }}
                            placeholder="Enter email address"
                            inputMode="email"
                            onKeyDown={($event: any) => {
                              if ($event.key !== "Enter") return;
                              $event.preventDefault();
                              (testEmail as Function)($event);
                            }}
                          />
                        </label>
                        <button
                          data-s7400581df=""
                          className="primary mt-[26px] flex h-[38px] items-center gap-3 justify-self-end rounded-[9px] px-5"
                          type="button"
                          disabled={testing}
                          onClick={testEmail}
                        >
                          <Send className="size-[22px]" />
                          {"Send Test Email "}
                        </button>
                      </div>
                    </article>
                    <article data-s7400581df="">
                      <header data-s7400581df="">
                        <span data-s7400581df="">
                          <Bell />
                        </span>
                        <div data-s7400581df="">
                          <h2 data-s7400581df="">Email Notifications</h2>
                          <p data-s7400581df="">Choose which system emails are sent from your site.</p>
                        </div>
                      </header>
                      <div data-s7400581df="" className="grid gap-3">
                        {each(notifications, ([key, title, description]) => (
                          <label data-s7400581df="" key={key} className="notification">
                            <SettingsSwitch
                              modelValue={form[key]}
                              onUpdateModelValue={($value: any) => {
                                form[key] = $value;
                              }}
                            />
                            <span data-s7400581df="">{title}</span>
                            <small data-s7400581df="">{description}</small>
                          </label>
                        ))}
                      </div>
                    </article>
                    <aside data-s7400581df="">
                      <div data-s7400581df="" className="rounded-xl bg-[#efe8ff] px-3.5 py-2.5">
                        <h2 data-s7400581df="" className="mb-1 flex items-center gap-4">
                          <Info className="size-6 text-violet-700" />
                          Email Tip
                        </h2>
                        <p data-s7400581df="">
                          {
                            " Use SMTP for better email deliverability. For production sites, we recommend a dedicated email service (e.g., SendGrid, Mailgun, or AWS SES). "
                          }
                        </p>
                      </div>
                    </aside>
                  </section>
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
export default Email;
