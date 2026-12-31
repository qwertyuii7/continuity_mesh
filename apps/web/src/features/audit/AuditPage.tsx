import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";

import { AppShell } from "../../components/layout/AppShell";
import {
  ContentPanel,
  EmptyState,
  InlineError,
  LoadingSkeleton,
} from "../../components/ui/Feedback";
import { apiRequest } from "../../lib/api-client";
import { formatTimestamp } from "../../lib/formatters";
import type { AuditEventItem, AuthSessionResponse } from "../../types/api";

export function AuditPage({ session }: { session: AuthSessionResponse }) {
  const [actorType, setActorType] = useState("all");
  const [chainResult, setChainResult] = useState<{
    valid: boolean;
    checked_count: number;
  } | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["audit", actorType],
    queryFn: () =>
      apiRequest<{ items: AuditEventItem[]; total: number }>(
        `/audit?actor_type=${encodeURIComponent(actorType)}`
      ),
  });

  const verifyChain = async () => {
    const res = await apiRequest<{ valid: boolean; checked_count: number }>("/audit/verify-chain");
    setChainResult(res);
  };

  return (
    <AppShell
      session={session}
      breadcrumbs={[{ label: session.organization.slug, to: "/overview" }, { label: "Audit log" }]}
      title="Audit log"
      description="A chronological record of incident and recovery activity."
      primaryAction={
        <div className="flex items-center gap-2">
          <select
            aria-label="Filter by actor type"
            value={actorType}
            onChange={(e) => setActorType(e.target.value)}
            className="h-9 rounded-[6px] border px-2.5 text-xs"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
              color: "var(--text-primary)",
            }}
          >
            <option value="all">All actors</option>
            <option value="user">User</option>
            <option value="agent">Agent</option>
            <option value="system">System</option>
          </select>
          <button
            type="button"
            onClick={verifyChain}
            className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border px-3 text-xs font-medium"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
              color: "var(--text-primary)",
            }}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Verify hash chain
          </button>
        </div>
      }
    >
      {chainResult && (
        <div
          className="mb-4 rounded-[6px] border px-4 py-2.5 text-xs"
          style={{
            backgroundColor: chainResult.valid ? "var(--success-subtle)" : "var(--danger-subtle)",
            borderColor: chainResult.valid ? "rgba(63,185,80,0.4)" : "rgba(248,81,73,0.4)",
            color: chainResult.valid ? "var(--success)" : "var(--danger)",
          }}
        >
          SHA-256 audit chain {chainResult.valid ? "verified" : "broken"} across{" "}
          {chainResult.checked_count} events.
        </div>
      )}

      <ContentPanel>
        {error && (
          <div className="p-4">
            <InlineError message={error.message} onRetry={() => refetch()} />
          </div>
        )}
        {isLoading && <LoadingSkeleton rows={5} />}
        {data && data.items.length === 0 && (
          <EmptyState
            title="No audit events"
            description="State transitions, approvals, and simulator executions are recorded here."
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
                  <th className="px-4 py-2.5 font-medium">Time</th>
                  <th className="px-4 py-2.5 font-medium">Actor</th>
                  <th className="px-4 py-2.5 font-medium">Event type</th>
                  <th className="px-4 py-2.5 font-medium">Summary</th>
                  <th className="px-4 py-2.5 font-medium">Event hash</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--border)" }}>
                {data.items.map((ev) => (
                  <tr key={ev.id} style={{ borderColor: "var(--border)" }}>
                    <td className="px-4 py-3 font-mono text-xs whitespace-nowrap" style={{ color: "var(--text-muted)" }}>
                      {formatTimestamp(ev.created_at)}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span
                        className="rounded px-1.5 py-0.5 font-mono"
                        style={{
                          backgroundColor: "var(--surface-raised)",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {ev.actor_label}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--info)" }}>
                      {ev.event_type}
                    </td>
                    <td className="px-4 py-3 text-xs" style={{ color: "var(--text-primary)" }}>
                      {ev.summary}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                      {ev.event_hash ? ev.event_hash.slice(0, 12) : "—"}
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
