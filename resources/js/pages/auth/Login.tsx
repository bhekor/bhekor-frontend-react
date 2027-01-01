import { Checkbox } from "@/components/ui/checkbox/Checkbox";
import { url } from "../../lib/routes";
import { Head, Link, useForm } from "@inertiajs/react";
import { Eye, EyeOff, Layers3, LoaderCircle, LockKeyhole, Mail, Palette, Puzzle } from "lucide-react";
import { useEffect, useState } from "react";

import { toast } from "@core/notifications";
import "../../../css/login.css";

const features = [
  [Layers3, "Visual Page Builder", "Design stunning pages", "with drag and drop."],
  [Palette, "Theme Builder", "Create complete", "website themes visually."],
  [Puzzle, "Extend with Plugins", "Add new features and", "integrations easily."],
] as const;

/** Use the Laravel session form and clear the password on every outcome. */
export default function Login({ status, canResetPassword }: { status?: string; canResetPassword: boolean }) {
  const form = useForm({ email: "", password: "", remember: false });
  const [visible, show] = useState(false);
  useEffect(() => {
    if (status) toast.success(status, { dedupeKey: "auth-status:" + status });
  }, [status]);
  return (
    <>
      <Head title="Log in" />
      <main className="login-page min-h-[100dvh] lg:grid lg:grid-cols-[48.25%_51.75%]">
        <section
          className="login-hero relative flex min-h-[540px] flex-col overflow-hidden px-[9.4%] pb-10 pt-[46px] text-white lg:min-h-[100dvh]"
          aria-label="Branble CMS features"
        >
          <img className="login-hero-waves" src="/images/auth/purple-gradient-waves.jpg" alt="" />
          <div className="login-hero-content relative z-10 flex h-full flex-1 flex-col">
            <a
              href="/"
              className="login-brand-light inline-flex w-fit items-center gap-[13px]"
              aria-label="Branble CMS home"
            >
              <span className="branble-mark branble-mark-light">B</span>Branble CMS
            </a>
            <div className="login-pitch mt-[43px]">
              <h1>
                Build, Manage and
                <br className="hidden xl:block" /> Grow Your Website
              </h1>
              <p>
                A powerful content management system with
                <br className="hidden xl:block" /> a visual builder, theme builder, and more.
              </p>
            </div>
            <img
              className="login-builder-art"
              src="/images/auth/page-builder-mockup.png"
              alt="Illustration of the Branble visual page builder"
            />
            <div className="login-features mt-auto grid grid-cols-3 gap-5 text-center">
              {features.map(([Icon, title, a, b]) => (
                <article key={title}>
                  <span>
                    <Icon />
                  </span>
                  <h2>{title}</h2>
                  <p>
                    {a}
                    <br />
                    {b}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section className="login-panel flex min-h-[620px] items-center justify-center px-6 py-12 sm:px-12 lg:min-h-[100dvh] lg:px-[8%] lg:py-10">
          <div className="login-form-wrap w-full max-w-[542px]">
            <div className="login-brand-dark mb-[39px] hidden items-center justify-center gap-[18px] max-sm:flex">
              <span className="branble-mark branble-mark-purple">B</span>Branble CMS
            </div>
            <header className="mb-[40px] text-center">
              <h1>Welcome Back</h1>
              <p>Sign in to your Branble CMS account</p>
            </header>
            {status && (
              <div role="status" className="login-message login-message-success">
                {status}
              </div>
            )}
            <form
              className="flex flex-col"
              onSubmit={(e) => {
                e.preventDefault();
                form.post(url("login"), {
                  onFinish: () => form.reset("password"),
                });
              }}
            >
              <div className="login-field">
                <label htmlFor="email">Username or Email</label>
                <div className="login-input-wrap">
                  <Mail className="login-field-icon" />
                  <input
                    id="email"
                    type="text"
                    required
                    autoFocus
                    autoComplete="username"
                    placeholder="Enter your username or email"
                    value={form.data.email}
                    onChange={(e) => form.setData("email", e.target.value)}
                  />
                </div>
                {form.errors.email && <p role="alert">{form.errors.email}</p>}
              </div>
              <div className="login-field mt-[26px]">
                <label htmlFor="password">Password</label>
                <div className="login-input-wrap">
                  <LockKeyhole className="login-field-icon" />
                  <input
                    id="password"
                    type={visible ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={form.data.password}
                    onChange={(e) => form.setData("password", e.target.value)}
                  />
                  <button
                    type="button"
                    className="login-password-toggle"
                    aria-label={visible ? "Hide password" : "Show password"}
                    onClick={() => show(!visible)}
                  >
                    {visible ? <Eye /> : <EyeOff />}
                  </button>
                </div>
                {form.errors.password && <p role="alert">{form.errors.password}</p>}
              </div>
              <div className="mt-[27px] flex items-center justify-between gap-4">
                <label className="login-remember">
                  <Checkbox
                    checked={form.data.remember}
                    onChange={(e) => form.setData("remember", e.target.checked)}
                  />
                  Remember me
                </label>
                {canResetPassword && (
                  <Link href={url("password.request")} className="login-forgot">
                    Forgot your password?
                  </Link>
                )}
              </div>
              <button className="login-submit mt-[34px] w-full" disabled={form.processing}>
                {form.processing ? <LoaderCircle className="mx-auto size-4 animate-spin" /> : "Log In"}
              </button>
              <p className="login-register mt-[43px] text-center">
                Don't have an account? <Link href={url("register")}>Create one</Link>
              </p>
            </form>
          </div>
        </section>
      </main>
    </>
  );
}
