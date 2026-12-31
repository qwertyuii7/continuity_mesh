import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { AppShell } from "../../components/layout/AppShell";
import { SeverityBadge, StatusBadge } from "../../components/ui/Badges";
import {
  ContentPanel,
  EmptyState,
  InlineError,
  LoadingSkeleton,
  StatPanel,
} from "../../components/ui/Feedback";
import { apiRequest } from "../../lib/api-client";
import { formatRelativeTime } from "../../lib/formatters";
import type { AuthSessionResponse, OverviewResponse } from "../../types/api";

export function OverviewPage({ session }: { session: AuthSessionResponse }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [variant, setVariant] = useState<"full_recovery" | "partial_recovery">("full_recovery");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["overview"],
    queryFn: () => apiRequest<OverviewResponse>("/overview"),
  });

  const replayMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ incident_id: string; incident_key: string }>("/simulator/replay", {
        method: "POST",
        body: JSON.stringify({
          variant,
          idempotency_key: `replay-${Date.now()}`,
        }),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      queryClient.invalidateQueries({ queryKey: ["incidents"] });
      queryClient.invalidateQueries({ queryKey: ["services"] });
      navigate(`/incidents/${res.incident_id}`);
    },
  });

  return (
    <AppShell
      session={session}
      breadcrumbs={[{ label: session.organization.slug }, { label: "Overview" }]}
      title="Overview"
      description="Infrastructure health and incident activity."
      primaryAction={
        <div className="flex items-center gap-2">
          <select
            aria-label="Scenario variant"
            value={variant}
            onChange={(e) => setVariant(e.target.value as "full_recovery" | "partial_recovery")}
            className="h-9 rounded-[6px] border px-2.5 text-xs"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
              color: "var(--text-primary)",
            }}
          >
            <option value="full_recovery">Canonical: Full recovery</option>
            <option value="partial_recovery">Variant: Partial recovery (re-investigate)</option>
          </select>
          <button
            type="button"
            onClick={() => replayMutation.mutate()}
            disabled={replayMutation.isPending}
            className="inline-flex h-9 items-center gap-2 rounded-[6px] px-3.5 text-sm font-semibold disabled:opacity-60"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            {replayMutation.isPending ? "Replaying..." : "Replay incident scenario"}
          </button>
        </div>
      }
    >
      {replayMutation.error && (
        <div className="mb-4">
          <InlineError message={replayMutation.error.message} />
        </div>
      )}

      {error && (
        <InlineError message={error.message} onRetry={() => refetch()} />
      )}

      {isLoading && <LoadingSkeleton rows={5} />}

      {data && (
        <div className="space-y-5">
          {/* Stat row */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatPanel
              label="Monitored services"
              value={data.counts.services_total}
              meta={`${data.counts.services_by_health.healthy ?? 0} healthy · ${
                (data.counts.services_by_health.degraded ?? 0) +
                (data.counts.services_by_health.critical ?? 0)
              } impacted`}
              onClick={() => navigate("/services")}
            />
            <StatPanel
              label="Open incidents"
              value={data.counts.open_incidents}
              meta="Active in storefront-platform"
              onClick={() => navigate("/incidents?tab=open")}
            />
            <StatPanel
              label="Active investigations"
              value={data.counts.active_investigations}
              meta="LangGraph workflow runs"
              onClick={() => navigate("/agents")}
            />
            <StatPanel
              label="Pending approvals"
              value={data.counts.pending_approvals}
              meta="Awaiting human decision"
              onClick={() => navigate("/approvals")}
            />
          </div>

          {/* Second row: 2/3 Recent incidents, 1/3 Service health */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <ContentPanel
                title="Recent incidents"
                action={
                  <Link
                    to="/incidents"
                    className="text-xs no-underline hover:underline"
                    style={{ color: "var(--info)" }}
                  >
                    View all
                  </Link>
                }
              >
                {data.recent_incidents.length === 0 ? (
                  <EmptyState
                    title="No incidents yet"
                    description="Click Replay incident scenario to generate the canonical checkout-api retry amplification incident."
                  />
                ) : (
                  <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                    {data.recent_incidents.map((inc) => (
                      <Link
                        key={inc.id}
                        to={`/incidents/${inc.id}`}
                        className="flex items-center justify-between gap-3 px-4 py-3 no-underline hover:bg-[var(--surface-raised)]"
                        style={{ borderColor: "var(--border)" }}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="font-mono text-xs font-semibold"
                              style={{ color: "var(--info)" }}
                            >
                              #{inc.incident_key}
                            </span>
                            <span
                              className="truncate text-sm font-medium"
                              style={{ color: "var(--text-primary)" }}
                            >
                              {inc.title}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-xs" style={{ color: "var(--text-secondary)" }}>
                            <span className="font-mono">{inc.affected_services.join(", ")}</span>
                            <span>·</span>
                            <span>Updated {formatRelativeTime(inc.updated_at)}</span>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <SeverityBadge severity={inc.severity} />
                          <StatusBadge status={inc.status} />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </ContentPanel>
            </div>

            <div>
              <ContentPanel
                title="Service health"
                action={
                  <Link
                    to="/services"
                    className="text-xs no-underline hover:underline"
                    style={{ color: "var(--info)" }}
                  >
                    Inventory
                  </Link>
                }
              >
                <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                  {data.services.map((svc) => (
                    <div
                      key={svc.id}
                      className="flex items-center justify-between gap-2 px-4 py-2.5"
                      style={{ borderColor: "var(--border)" }}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                          {svc.display_name}
                        </div>
                        <div className="font-mono text-xs" style={{ color: "var(--text-secondary)" }}>
                          {svc.service_key}
                        </div>
                      </div>
                      <StatusBadge status={svc.health_status} />
                    </div>
                  ))}
                </div>
              </ContentPanel>
            </div>
          </div>

          {/* Third row: Recent activity */}
          <ContentPanel
            title="Recent activity"
            action={
              <Link
                to="/audit"
                className="text-xs no-underline hover:underline"
                style={{ color: "var(--info)" }}
              >
                Full audit log
              </Link>
            }
          >
            {data.recent_activity.length === 0 ? (
              <EmptyState
                title="No activity recorded"
                description="Actions, workflow steps, and approvals appear here chronologically."
              />
            ) : (
              <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                {data.recent_activity.map((act) => (
                  <div
                    key={act.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="rounded px-1.5 py-0.5 font-mono text-[11px]"
                        style={{
                          backgroundColor: "var(--surface-raised)",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {act.actor_label}
                      </span>
                      <span className="truncate" style={{ color: "var(--text-primary)" }}>
                        {act.summary}
                      </span>
                    </div>
                    <span className="font-mono" style={{ color: "var(--text-muted)" }}>
                      {formatRelativeTime(act.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </ContentPanel>
        </div>
      )}
    </AppShell>
  );
}
