import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Play, ShieldCheck, XCircle } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { AppShell } from "../../components/layout/AppShell";
import { StatusBadge } from "../../components/ui/Badges";
import { DiffViewer } from "../../components/ui/DiffViewer";
import { ContentPanel, InlineError, LoadingSkeleton } from "../../components/ui/Feedback";
import { apiRequest } from "../../lib/api-client";
import { formatTimestamp } from "../../lib/formatters";
import type { AuthSessionResponse, RecoveryPlanDetailResponse } from "../../types/api";

export function ApprovalDetailPage({ session }: { session: AuthSessionResponse }) {
  const { planId } = useParams<{ planId: string }>();
  const queryClient = useQueryClient();
  const [comment, setComment] = useState("");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["recovery-plan", planId],
    queryFn: () => apiRequest<RecoveryPlanDetailResponse>(`/recovery-plans/${planId}`),
    enabled: Boolean(planId),
  });

  const approveMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/recovery-plans/${planId}/approve`, {
        method: "POST",
        body: JSON.stringify({
          comment: comment || "Reviewed diff, policy checks, and rollback. Approve simulator execution.",
          plan_hash: data?.plan.plan_hash,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["recovery-plan", planId] });
      queryClient.invalidateQueries({ queryKey: ["recovery-plans"] });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/recovery-plans/${planId}/reject`, {
        method: "POST",
        body: JSON.stringify({
          comment: comment || "Rejected by operator.",
          plan_hash: data?.plan.plan_hash,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["recovery-plan", planId] });
      queryClient.invalidateQueries({ queryKey: ["recovery-plans"] });
    },
  });

  const executeMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/recovery-plans/${planId}/execute`, {
        method: "POST",
        body: JSON.stringify({ idempotency_key: `ui-exec-${planId}-${Date.now()}` }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["recovery-plan", planId] });
      queryClient.invalidateQueries({ queryKey: ["recovery-plans"] });
      queryClient.invalidateQueries({ queryKey: ["services"] });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      if (data?.plan.incident.id) {
        queryClient.invalidateQueries({ queryKey: ["incident", data.plan.incident.id] });
      }
    },
  });

  const plan = data?.plan;

  return (
    <AppShell
      session={session}
      breadcrumbs={[
        { label: session.organization.slug, to: "/overview" },
        { label: "Approvals", to: "/approvals" },
        { label: plan ? plan.plan_key : "..." },
      ]}
      title={plan ? plan.title : "Recovery review"}
      description={
        plan
          ? `${plan.plan_key} · Target: ${plan.target_service.service_key} · Incident #${plan.incident.incident_key}`
          : undefined
      }
      primaryAction={
        plan && (
          <div className="flex items-center gap-2">
            <StatusBadge status={plan.status} />
            {plan.incident.id && (
              <Link
                to={`/incidents/${plan.incident.id}`}
                className="inline-flex h-8 items-center rounded-[6px] border px-3 text-xs font-medium no-underline"
                style={{
                  backgroundColor: "var(--surface)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              >
                View #{plan.incident.incident_key}
              </Link>
            )}
          </div>
        )
      }
    >
      {error && <InlineError message={error.message} onRetry={() => refetch()} />}
      {isLoading && <LoadingSkeleton rows={6} />}

      {plan && data && (
        <div className="space-y-5">
          {(approveMutation.error || rejectMutation.error || executeMutation.error) && (
            <InlineError
              message={
                approveMutation.error?.message ||
                rejectMutation.error?.message ||
                executeMutation.error?.message ||
                "Action failed"
              }
            />
          )}

          {/* Summary & Diff */}
          <ContentPanel
            title="Proposed configuration change"
            subtitle={plan.summary}
            action={
              <span
                className="rounded-full border px-2.5 py-0.5 font-mono text-xs"
                style={{
                  backgroundColor: "var(--warning-subtle)",
                  borderColor: "rgba(210,153,34,0.4)",
                  color: "var(--warning)",
                }}
              >
                SIMULATED ENVIRONMENT
              </span>
            }
          >
            <div className="p-4 space-y-4">
              <DiffViewer
                fileLabel={plan.target_service.service_key}
                beforeConfig={plan.before_config}
                afterConfig={plan.after_config}
              />
              <div className="flex flex-wrap items-center gap-4 font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                <span>Action: {plan.action_key}</span>
                <span>Plan hash: {plan.plan_hash.slice(0, 16)}...</span>
              </div>
            </div>
          </ContentPanel>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Policy checks */}
            <ContentPanel title="Deterministic policy checks">
              <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                {plan.policy_results.map((chk) => (
                  <div
                    key={chk.rule_id}
                    className="flex items-start gap-2.5 px-4 py-2.5 text-xs"
                    style={{ borderColor: "var(--border)" }}
                  >
                    {chk.passed ? (
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0"
                        style={{ color: "var(--success)" }}
                      />
                    ) : (
                      <XCircle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        style={{ color: "var(--danger)" }}
                      />
                    )}
                    <div>
                      <div className="font-mono font-semibold" style={{ color: "var(--text-primary)" }}>
                        {chk.rule_id}
                      </div>
                      <div style={{ color: "var(--text-secondary)" }}>{chk.message}</div>
                    </div>
                  </div>
                ))}
              </div>
            </ContentPanel>

            {/* Expected impact, risks & rollback */}
            <div className="space-y-4">
              <ContentPanel title="Expected outcome & risks">
                <div className="space-y-3 p-4 text-xs">
                  <div>
                    <div className="font-semibold" style={{ color: "var(--text-primary)" }}>
                      Expected outcome
                    </div>
                    <ul className="mt-1 list-disc pl-4 space-y-1" style={{ color: "var(--text-secondary)" }}>
                      {plan.expected_outcome.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="font-semibold" style={{ color: "var(--text-primary)" }}>
                      Risks
                    </div>
                    <ul className="mt-1 list-disc pl-4 space-y-1" style={{ color: "var(--text-secondary)" }}>
                      {(plan.risk_assessment.risks ?? []).map((r, idx) => (
                        <li key={idx}>{r}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </ContentPanel>

              <ContentPanel title="Rollback configuration">
                <div className="p-4">
                  <pre
                    className="overflow-x-auto rounded-[6px] border p-3 font-mono text-xs"
                    style={{
                      backgroundColor: "var(--canvas)",
                      borderColor: "var(--border)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {JSON.stringify(plan.rollback_config, null, 2)}
                  </pre>
                </div>
              </ContentPanel>
            </div>
          </div>

          {/* Human Review Controls */}
          <ContentPanel title="Human approval & simulator execution">
            <div className="p-4 space-y-4">
              {plan.status === "awaiting_approval" && (
                <div className="space-y-3">
                  <label className="block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                    Review comment (optional)
                    <textarea
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      rows={2}
                      placeholder="Reviewed diff, policy checks, and rollback configuration..."
                      className="mt-1.5 w-full rounded-[6px] border p-2.5 text-sm outline-none"
                      style={{
                        backgroundColor: "var(--canvas)",
                        borderColor: "var(--border)",
                        color: "var(--text-primary)",
                      }}
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => approveMutation.mutate()}
                      disabled={approveMutation.isPending}
                      className="inline-flex h-9 items-center gap-2 rounded-[6px] px-4 text-sm font-medium text-white disabled:opacity-60"
                      style={{ backgroundColor: "var(--success)" }}
                    >
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      {approveMutation.isPending ? "Approving..." : "Approve plan"}
                    </button>
                    <button
                      type="button"
                      onClick={() => rejectMutation.mutate()}
                      disabled={rejectMutation.isPending}
                      className="inline-flex h-9 items-center gap-2 rounded-[6px] border px-4 text-sm font-medium disabled:opacity-60"
                      style={{
                        backgroundColor: "var(--danger-subtle)",
                        borderColor: "rgba(248,81,73,0.4)",
                        color: "var(--danger)",
                      }}
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      {rejectMutation.isPending ? "Rejecting..." : "Reject"}
                    </button>
                  </div>
                </div>
              )}

              {plan.status === "approved" && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                    Approval recorded for hash{" "}
                    <span className="font-mono" style={{ color: "var(--text-primary)" }}>
                      {plan.plan_hash.slice(0, 12)}
                    </span>
                    . Ready to execute in the demo simulator.
                  </div>
                  <button
                    type="button"
                    onClick={() => executeMutation.mutate()}
                    disabled={executeMutation.isPending}
                    className="inline-flex h-9 items-center gap-2 rounded-[6px] px-4 text-sm font-semibold disabled:opacity-60"
                    style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    {executeMutation.isPending ? "Executing..." : "Execute in simulator"}
                  </button>
                </div>
              )}

              {data.approvals.length > 0 && (
                <div className="border-t pt-3 space-y-2" style={{ borderColor: "var(--border)" }}>
                  <div className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                    Approval history
                  </div>
                  {data.approvals.map((a) => (
                    <div key={a.id} className="flex items-center justify-between text-xs">
                      <div>
                        <StatusBadge status={a.decision} />
                        {a.comment && (
                          <span className="ml-2" style={{ color: "var(--text-secondary)" }}>
                            {a.comment}
                          </span>
                        )}
                      </div>
                      <span className="font-mono" style={{ color: "var(--text-muted)" }}>
                        {formatTimestamp(a.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {data.executions.length > 0 && (
                <div className="border-t pt-3 space-y-2" style={{ borderColor: "var(--border)" }}>
                  <div className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                    Simulator execution & telemetry comparison
                  </div>
                  {data.executions.map((ex) => (
                    <div
                      key={ex.id}
                      className="rounded-[6px] border p-3 text-xs space-y-2"
                      style={{ backgroundColor: "var(--canvas)", borderColor: "var(--border)" }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold" style={{ color: "var(--success)" }}>
                          {ex.action_key} (simulated={String(ex.simulated)})
                        </span>
                        <span className="font-mono" style={{ color: "var(--text-muted)" }}>
                          {formatTimestamp(ex.finished_at)}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <div className="mb-1 font-semibold" style={{ color: "var(--text-secondary)" }}>
                            Before state
                          </div>
                          <pre className="overflow-x-auto font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                            {JSON.stringify(ex.before_state, null, 2)}
                          </pre>
                        </div>
                        <div>
                          <div className="mb-1 font-semibold" style={{ color: "var(--success)" }}>
                            After state
                          </div>
                          <pre className="overflow-x-auto font-mono text-[11px]" style={{ color: "var(--text-primary)" }}>
                            {JSON.stringify(ex.after_state, null, 2)}
                          </pre>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </ContentPanel>
        </div>
      )}
    </AppShell>
  );
}
