import { url } from "../lib/routes";
import { Head, Link } from "@inertiajs/react";
import { Eye, EyeOff, Layers3, LoaderCircle, LockKeyhole, Mail, Palette, Puzzle, UserRound } from "lucide-react";
import { useState, type ReactNode } from "react";

import "../../css/auth.css";

/** Common responsive shell for account creation and recovery. */
export function Auth({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="auth-split">
      <Head title={title} />
      <aside className="auth-split-hero" aria-label="Branble CMS features">
        <img className="auth-split-waves" src="/images/auth/purple-gradient-waves.jpg" alt="" />
        <div className="auth-split-hero-content">
          <a href="/" className="auth-split-brand-light">
            <span className="auth-split-mark light">B</span>
            <span>Branble CMS</span>
          </a>
          <div className="auth-split-pitch">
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
            className="auth-split-art"
            src="/images/auth/page-builder-mockup.png"
            alt="Illustration of the Branble visual page builder"
          />
          <div className="auth-split-features">
            <article>
              <span>
                <Layers3 />
              </span>
              <h2>Visual Page Builder</h2>
              <p>
                Design stunning pages
                <br />
                with drag and drop.
              </p>
            </article>
            <article>
              <span>
                <Palette />
              </span>
              <h2>Theme Builder</h2>
              <p>
                Create complete
                <br />
                website themes visually.
              </p>
            </article>
            <article>
              <span>
                <Puzzle />
              </span>
              <h2>Extend with Plugins</h2>
              <p>
                Add new features and
                <br />
                integrations easily.
              </p>
            </article>
          </div>
        </div>
      </aside>
      <section className="auth-split-panel">
        <div className="auth-split-form">
          <a href="/" className="auth-split-brand-dark">
            <span className="auth-split-mark">B</span>
            <span>Branble CMS</span>
          </a>
          <header>
            <h2>{title}</h2>
            <p>{description}</p>
          </header>
          {children}
        </div>
      </section>
    </main>
  );
}

type FieldProps = {
  name: string;
  label: string;
  value: string;
  change: (value: string) => void;
  error?: string;
  current?: boolean;
  readOnly?: boolean;
  placeholder: string;
};
export function Field({ name, label, value, change, error, current, readOnly, placeholder }: FieldProps) {
  const [visible, toggle] = useState(false);
  const password = name.startsWith("password");
  const Icon = password ? LockKeyhole : name === "email" ? Mail : UserRound;
  return (
    <div className="mt-5">
      <label htmlFor={name} className="auth-field-label">
        {label}
      </label>
      <div className="auth-field-input">
        <Icon />
        <input
          id={name}
          name={name}
          required
          readOnly={readOnly}
          placeholder={placeholder}
          value={value}
          onChange={(e) => change(e.target.value)}
          type={password && !visible ? "password" : name === "email" ? "email" : "text"}
          autoComplete={password ? (current ? "current-password" : "new-password") : name}
        />
        {password && !current && (
          <button
            type="button"
            aria-label={(visible ? "Hide " : "Show ") + label}
            onClick={() => toggle(!visible)}
          >
            {visible ? <Eye /> : <EyeOff />}
          </button>
        )}
      </div>
      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function Submit({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button type="submit" className="auth-submit mt-7 w-full" disabled={busy}>
      {busy ? <LoaderCircle className="mx-auto size-4 animate-spin" /> : children}
    </button>
  );
}

export function Back({ children }: { children: ReactNode }) {
  return (
    <div className="mt-8 text-center text-sm">
      {children}{" "}
      <Link className="auth-text-link" href={url("login")}>
        Log in
      </Link>
    </div>
  );
}
