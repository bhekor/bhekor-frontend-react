import { Activity, CircleCheck, Database, Globe, HardDrive, TriangleAlert } from "lucide-react";
import { checkSummary, type HealthCheck } from "../../../../../../packages/admin-core/src/lib/infrastructure";

const icons = { website: Globe, database: Database, storage: HardDrive };

export default function Health({ checks }: { checks: HealthCheck[] }) {
  const passed = checks.length > 0 && checks.every((check) => check.status === "healthy");
  const Status = passed ? CircleCheck : TriangleAlert;
  return (
    <section id="system-health" className="infra-card" aria-labelledby="health-heading">
      <header>
        <h2 id="health-heading">
          <Activity /> System health
        </h2>
        <span role="status" className="infra-summary" data-ok={passed}>
          <Status /> {checkSummary(checks)}
        </span>
      </header>
      <ul>
        {checks.map((check) => {
          const Icon = icons[check.key];
          return (
            <li key={check.key}>
              <span className="infra-symbol">
                <Icon />
              </span>
              <div>
                <h3>{check.label}</h3>
                <p>{check.detail}</p>
              </div>
              <span className="infra-badge" data-status={check.status}>
                {check.value}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
