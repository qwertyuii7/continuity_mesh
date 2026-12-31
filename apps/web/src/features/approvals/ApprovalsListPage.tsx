import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { AppShell } from "../../components/layout/AppShell";
import { StatusBadge } from "../../components/ui/Badges";
import {
  ContentPanel,
  EmptyState,
  InlineError,
  LoadingSkeleton,
} from "../../components/ui/Feedback";
import { apiRequest } from "../../lib/api-client";
import { formatRelativeTime } from "../../lib/formatters";
import type { AuthSessionResponse, RecoveryPlanSummary } from "../../types/api";

export function ApprovalsListPage({ session }: { session: AuthSessionResponse }) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["recovery-plans"],
    queryFn: () => apiRequest<{ items: RecoveryPlanSummary[] }>("/recovery-plans"),
  });

  return (
    <AppShell
      session={session}
      breadcrumbs={[{ label: session.organization.slug, to: "/overview" }, { label: "Approvals" }]}
      title="Approvals"
      description="Review proposed infrastructure changes before execution."
    >
      <ContentPanel>
        {error && (
          <div className="p-4">
            <InlineError message={error.message} onRetry={() => refetch()} />
          </div>
        )}
        {isLoading && <LoadingSkeleton rows={4} />}
        {data && data.items.length === 0 && (
          <EmptyState
            title="No recovery plans yet"
            description="Run an investigation on an incident to generate a policy-checked recovery proposal."
          />
        )}
        {data && data.items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr
                  className="border-b text-xs"
                  style={{
                    backgroundColor: "var(--surface-raised)",
                    borderColor: "var(--border)",
                    color: "var(--text-secondary)",
                  }}
                >
                  <th className="px-4 py-2.5 font-medium">Plan</th>
                  <th className="px-4 py-2.5 font-medium">Title</th>
                  <th className="px-4 py-2.5 font-medium">Incident</th>
                  <th className="px-4 py-2.5 font-medium">Target</th>
                  <th className="px-4 py-2.5 font-medium">Policy</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--border)" }}>
                {data.items.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-[var(--surface-raised)]"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <td className="px-4 py-3 font-mono text-xs font-semibold">
                      <Link
                        to={`/approvals/${p.id}`}
                        className="no-underline hover:underline"
                        style={{ color: "var(--info)" }}
                      >
                        {p.plan_key}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/approvals/${p.id}`}
                        className="font-medium no-underline hover:underline"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {p.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <Link
                        to={`/incidents/${p.incident_id}`}
                        className="no-underline hover:underline"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        #{p.incident_key}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--text-secondary)" }}>
                      {p.target_service_key}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.policy_passed ? "healthy" : "policy_blocked"} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                      {formatRelativeTime(p.updated_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ContentPanel>
    </AppShell>
  );
}
