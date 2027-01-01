import { useEffect, useState } from "react";
import { Head, router } from "@inertiajs/react";
import { Cpu, RefreshCw } from "lucide-react";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import {
  checkedTime,
  runtimeRows,
  type Infrastructure,
} from "../../../../../../packages/admin-core/src/lib/infrastructure";
import "../../../../../../packages/admin-core/src/styles/infrastructure.css";
import Health from "./Health";

export default function Runtime({ runtime, checks, checked_at }: Infrastructure) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  function refresh() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    router.reload({
      only: ["runtime", "checks", "checked_at"],
      onError: () => setFailed(true),
      onFinish: () => setBusy(false),
    });
  }
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);
  return (
    <AppLayout
      breadcrumbs={[{ title: "Dashboard", href: adminUrl("/dashboard") }, { title: "Infrastructure" }]}
    >
      <Head title="Runtime & system health" />
      <div className="infra-page">
        <div className="infra-heading">
          <div>
            <h1>Runtime &amp; system health</h1>
            <p aria-live="polite">
              {failed ? (
                "Refresh failed. Showing previous results."
              ) : (
                <>
                  Last checked <time dateTime={checked_at}>{checkedTime(checked_at)}</time>
                </>
              )}
            </p>
          </div>
          <button type="button" onClick={refresh} disabled={busy}>
            <RefreshCw />
            {busy ? "Checking…" : "Run checks"}
          </button>
        </div>
        <div className="infra-grid">
          <Health checks={checks} />
          <section id="runtime-details" className="infra-card" aria-labelledby="runtime-heading">
            <header>
              <h2 id="runtime-heading">
                <Cpu /> Runtime details
              </h2>
            </header>
            <div className="infra-engine">
              <strong>{runtime.name}</strong>
              <span>Laravel {runtime.laravel_version}</span>
              <span>PHP {runtime.php_version}</span>
            </div>
            <dl>
              {runtimeRows(runtime).map(([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
