import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Play, Search } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { AppShell } from "../../components/layout/AppShell";
import { SeverityBadge, StatusBadge } from "../../components/ui/Badges";
import {
  ContentPanel,
  EmptyState,
  InlineError,
  LoadingSkeleton,
} from "../../components/ui/Feedback";
import { apiRequest } from "../../lib/api-client";
import { formatRelativeTime } from "../../lib/formatters";
import type { AuthSessionResponse, IncidentListResponse } from "../../types/api";

export function IncidentsListPage({ session }: { session: AuthSessionResponse }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const tab = searchParams.get("tab") ?? "all";
  const severity = searchParams.get("severity") ?? "all";
  const q = searchParams.get("q") ?? "";

  const statusParam =
    tab === "open" ? "open_group" : tab === "closed" ? "closed_group" : "all";

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["incidents", statusParam, severity, q],
    queryFn: () =>
      apiRequest<IncidentListResponse>(
        `/incidents?status=${encodeURIComponent(statusParam)}&severity=${encodeURIComponent(
          severity
        )}&q=${encodeURIComponent(q)}`
      ),
  });

  const replayMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ incident_id: string }>("/simulator/replay", {
        method: "POST",
        body: JSON.stringify({ variant: "full_recovery", idempotency_key: `list-${Date.now()}` }),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["incidents"] });
      navigate(`/incidents/${res.incident_id}`);
    },
  });

  const updateParam = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    if (!val || val === "all") {
      next.delete(key);
    } else {
      next.set(key, val);
    }
    setSearchParams(next);
  };

  return (
    <AppShell
      session={session}
      breadcrumbs={[{ label: session.organization.slug, to: "/overview" }, { label: "Incidents" }]}
      title="Incidents"
      description="Investigate and track infrastructure events."
      primaryAction={
        <button
          type="button"
          onClick={() => replayMutation.mutate()}
          disabled={replayMutation.isPending}
          className="inline-flex h-9 items-center gap-2 rounded-[6px] px-3.5 text-sm font-semibold disabled:opacity-60"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          {replayMutation.isPending ? "Replaying..." : "Replay scenario"}
        </button>
      }
    >
      <ContentPanel>
        {/* Tabs & Filter Toolbar */}
        <div
          className="flex flex-col gap-3 border-b px-4 py-3 md:flex-row md:items-center md:justify-between"
          style={{ borderColor: "var(--border)" }}
        >
          <div className="flex items-center gap-1" role="tablist" aria-label="Incident state tabs">
            {[
              { key: "open", label: "Open", count: data?.counts.open ?? 0 },
              { key: "closed", label: "Closed", count: data?.counts.closed ?? 0 },
              { key: "all", label: "All", count: data?.counts.all ?? 0 },
            ].map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => updateParam("tab", t.key)}
                  className="inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-medium"
                  style={{
                    backgroundColor: active ? "var(--surface-raised)" : "transparent",
                    color: active ? "var(--text-primary)" : "var(--text-secondary)",
                  }}
                >
                  <span>{t.label}</span>
                  <span
                    className="rounded-full px-1.5 py-0.5 font-mono text-[11px]"
                    style={{ backgroundColor: "var(--canvas)", color: "var(--text-secondary)" }}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex h-8 items-center gap-1.5 rounded-[6px] border px-2.5"
              style={{ backgroundColor: "var(--canvas)", borderColor: "var(--border)" }}
            >
              <Search className="h-3.5 w-3.5" style={{ color: "var(--text-muted)" }} />
              <input
                aria-label="Search incidents"
                value={q}
                onChange={(e) => updateParam("q", e.target.value)}
                placeholder="Search ID or title..."
                className="w-44 bg-transparent text-xs outline-none"
                style={{ color: "var(--text-primary)" }}
              />
            </div>

            <select
              aria-label="Filter by severity"
              value={severity}
              onChange={(e) => updateParam("severity", e.target.value)}
              className="h-8 rounded-[6px] border px-2 text-xs"
              style={{
                backgroundColor: "var(--canvas)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            >
              <option value="all">All severities</option>
              <option value="P1">P1</option>
              <option value="P2">P2</option>
              <option value="P3">P3</option>
            </select>

            {(q || severity !== "all" || tab !== "all") && (
              <button
                type="button"
                onClick={() => setSearchParams({})}
                className="h-8 rounded-[6px] border px-2.5 text-xs"
                style={{
                  backgroundColor: "var(--canvas)",
                  borderColor: "var(--border)",
                  color: "var(--text-secondary)",
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="p-4">
            <InlineError message={error.message} onRetry={() => refetch()} />
          </div>
        )}

        {isLoading && <LoadingSkeleton rows={4} />}

        {data && data.items.length === 0 && (
          <EmptyState
            title="No incidents match these filters."
            description="Try clearing filters or replay the canonical incident scenario."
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
                  <th className="px-4 py-2.5 font-medium">ID</th>
                  <th className="px-4 py-2.5 font-medium">Title</th>
                  <th className="px-4 py-2.5 font-medium">Severity</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Affected services</th>
                  <th className="px-4 py-2.5 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--border)" }}>
                {data.items.map((inc) => (
                  <tr
                    key={inc.id}
                    className="hover:bg-[var(--surface-raised)]"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap">
                      <Link
                        to={`/incidents/${inc.id}`}
                        className="no-underline hover:underline"
                        style={{ color: "var(--info)" }}
                      >
                        #{inc.incident_key}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/incidents/${inc.id}`}
                        className="font-medium no-underline hover:underline"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {inc.title}
                      </Link>
                      {inc.related_deployment && (
                        <span
                          className="ml-2 rounded border px-1.5 py-0.5 font-mono text-[11px]"
                          style={{
                            borderColor: "var(--border)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {inc.related_deployment}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <SeverityBadge severity={inc.severity} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={inc.status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--text-secondary)" }}>
                      {inc.affected_services.join(", ")}
                    </td>
                    <td
                      className="px-4 py-3 font-mono text-xs whitespace-nowrap"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {formatRelativeTime(inc.updated_at)}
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
