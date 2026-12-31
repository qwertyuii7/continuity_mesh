import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { AppShell } from "../../components/layout/AppShell";
import { StatusBadge } from "../../components/ui/Badges";
import {
  ContentPanel,
  EmptyState,
  InlineError,
  LoadingSkeleton,
} from "../../components/ui/Feedback";
import { apiRequest } from "../../lib/api-client";
import { formatAgentName, formatRelativeTime } from "../../lib/formatters";
import type { AuthSessionResponse } from "../../types/api";

interface AgentsResponse {
  catalogue: {
    agent_key: string;
    name: string;
    role: string;
    status: string;
    last_task: string | null;
    last_run_id: string | null;
    last_run_at: string | null;
  }[];
  recent_runs: {
    id: string;
    workflow_run_id: string;
    incident_id: string;
    agent_key: string;
    status: string;
    task_summary: string;
    output: Record<string, unknown>;
    started_at: string | null;
    finished_at: string | null;
  }[];
}

export function AgentsPage({ session }: { session: AuthSessionResponse }) {
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["agents"],
    queryFn: () => apiRequest<AgentsResponse>("/agents"),
  });

  const selectedRun =
    data?.recent_runs.find((r) => r.id === selectedRunId) ?? data?.recent_runs[0] ?? null;

  return (
    <AppShell
      session={session}
      breadcrumbs={[{ label: session.organization.slug, to: "/overview" }, { label: "Agents" }]}
      title="Agents"
      description="Specialists coordinating the incident workflow."
    >
      {error && <InlineError message={error.message} onRetry={() => refetch()} />}
      {isLoading && <LoadingSkeleton rows={5} />}

      {data && (
        <div className="space-y-5">
          <ContentPanel title="Agent catalogue">
            <div className="grid grid-cols-1 divide-y md:grid-cols-2 md:divide-y-0" style={{ borderColor: "var(--border)" }}>
              {data.catalogue.map((a) => (
                <div
                  key={a.agent_key}
                  className="flex items-start justify-between gap-3 border-b p-4"
                  style={{ borderColor: "var(--border)" }}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                      {a.name}
                    </div>
                    <div className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                      {a.role}
                    </div>
                    <div className="mt-1.5 font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                      {a.last_run_at ? `Last run ${formatRelativeTime(a.last_run_at)}` : "No runs yet"}
                    </div>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </div>
          </ContentPanel>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <ContentPanel title="Recent agent runs">
              {data.recent_runs.length === 0 ? (
                <EmptyState
                  title="No agent runs yet."
                  description="Start an investigation from an incident to execute the LangGraph workflow."
                />
              ) : (
                <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                  {data.recent_runs.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedRunId(r.id)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs hover:bg-[var(--surface-raised)]"
                      style={{
                        borderColor: "var(--border)",
                        backgroundColor:
                          selectedRun?.id === r.id ? "var(--surface-raised)" : "transparent",
                      }}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold" style={{ color: "var(--text-primary)" }}>
                          {formatAgentName(r.agent_key)}
                        </div>
                        <div className="mt-0.5 truncate" style={{ color: "var(--text-secondary)" }}>
                          {r.task_summary}
                        </div>
                      </div>
                      <StatusBadge status={r.status} />
                    </button>
                  ))}
                </div>
              )}
            </ContentPanel>

            <ContentPanel title="Structured run output">
              {!selectedRun ? (
                <EmptyState
                  title="Select a run"
                  description="Inspect structured outputs, tool results, and evidence references."
                />
              ) : (
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono" style={{ color: "var(--text-secondary)" }}>
                      Run ID: {selectedRun.id}
                    </span>
                    <StatusBadge status={selectedRun.status} />
                  </div>
                  <pre
                    className="max-h-96 overflow-auto rounded-[6px] border p-3 font-mono text-xs"
                    style={{
                      backgroundColor: "var(--canvas)",
                      borderColor: "var(--border)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {JSON.stringify(selectedRun.output, null, 2)}
                  </pre>
                </div>
              )}
            </ContentPanel>
          </div>
        </div>
      )}
    </AppShell>
  );
}
