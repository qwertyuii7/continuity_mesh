import * as Tabs from "@radix-ui/react-tabs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  GitPullRequest,
  Play,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { AppShell } from "../../components/layout/AppShell";
import { SeverityBadge, StatusBadge, SupportBadge } from "../../components/ui/Badges";
import { DiffViewer } from "../../components/ui/DiffViewer";
import {
  ContentPanel,
  EmptyState,
  InlineError,
  LoadingSkeleton,
} from "../../components/ui/Feedback";
import { API_BASE, apiRequest } from "../../lib/api-client";
import { formatAgentName, formatTimestamp } from "../../lib/formatters";
import type {
  AuthSessionResponse,
  EvidenceItem,
  IncidentDetailResponse,
  TimelineItem,
} from "../../types/api";

export function IncidentDetailPage({ session }: { session: AuthSessionResponse }) {
  const { incidentId } = useParams<{ incidentId: string }>();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("overview");
  const [highlightedEvidenceId, setHighlightedEvidenceId] = useState<string | null>(null);
  const [expandedEvidenceIds, setExpandedEvidenceIds] = useState<Record<string, boolean>>({});
  const [liveEvents, setLiveEvents] = useState<string[]>([]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["incident", incidentId],
    queryFn: () => apiRequest<IncidentDetailResponse>(`/incidents/${incidentId}`),
    enabled: Boolean(incidentId),
    refetchInterval: (q) => {
      const wfStatus = q.state.data?.latest_workflow?.status;
      return wfStatus === "queued" || wfStatus === "running" ? 1500 : false;
    },
  });

  const { data: evidenceData } = useQuery({
    queryKey: ["incident", incidentId, "evidence"],
    queryFn: () => apiRequest<{ items: EvidenceItem[] }>(`/incidents/${incidentId}/evidence`),
    enabled: Boolean(incidentId),
  });

  const { data: timelineData } = useQuery({
    queryKey: ["incident", incidentId, "timeline"],
    queryFn: () => apiRequest<{ items: TimelineItem[] }>(`/incidents/${incidentId}/timeline`),
    enabled: Boolean(incidentId),
  });

  const runInvestigationMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ workflow_run_id: string }>(`/incidents/${incidentId}/investigations`, {
        method: "POST",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["incident", incidentId] });
    },
  });

  const wfId = data?.latest_workflow?.id;
  const wfStatus = data?.latest_workflow?.status;

  useEffect(() => {
    if (!wfId || (wfStatus !== "queued" && wfStatus !== "running")) return;
    const es = new EventSource(`${API_BASE}/workflows/${wfId}/events`, { withCredentials: true });
    const handleEvent = (ev: MessageEvent) => {
      setLiveEvents((prev) => [...prev.slice(-14), `${ev.type}: ${ev.data}`]);
      queryClient.invalidateQueries({ queryKey: ["incident", incidentId] });
      queryClient.invalidateQueries({ queryKey: ["incident", incidentId, "timeline"] });
    };
    es.addEventListener("workflow.started", handleEvent);
    es.addEventListener("agent.started", handleEvent);
    es.addEventListener("agent.completed", handleEvent);
    es.addEventListener("workflow.interrupted", handleEvent);
    es.addEventListener("workflow.completed", handleEvent);
    es.onerror = () => {
      queryClient.invalidateQueries({ queryKey: ["incident", incidentId] });
    };
    return () => es.close();
  }, [wfId, wfStatus, incidentId, queryClient]);

  const evidenceById = new Map<string, EvidenceItem>();
  for (const ev of evidenceData?.items ?? []) {
    evidenceById.set(ev.id, ev);
  }

  const focusEvidence = (evId: string) => {
    setHighlightedEvidenceId(evId);
    setExpandedEvidenceIds((prev) => ({ ...prev, [evId]: true }));
    setActiveTab("evidence");
  };

  const canRunInvestigation =
    !data?.latest_workflow ||
    data.latest_workflow.status === "failed" ||
    data.incident.status === "open";

  return (
    <AppShell
      session={session}
      breadcrumbs={[
        { label: session.organization.slug, to: "/overview" },
        { label: "Incidents", to: "/incidents" },
        { label: data ? `#${data.incident.incident_key}` : "..." },
      ]}
      title={data ? `${data.incident.title}` : "Incident detail"}
      description={
        data
          ? `#${data.incident.incident_key} opened ${formatTimestamp(data.incident.started_at)} in ${
              data.incident.environment.name
            }`
          : undefined
      }
      primaryAction={
        data && (
          <div className="flex items-center gap-2">
            {data.recovery_plans[0] && (
              <Link
                to={`/approvals/${data.recovery_plans[0].id}`}
                className="inline-flex h-9 items-center gap-2 rounded-[6px] border px-3 text-sm font-medium no-underline"
                style={{
                  backgroundColor: "var(--surface)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              >
                <GitPullRequest className="h-4 w-4" aria-hidden="true" />
                Review recovery ({data.recovery_plans[0].plan_key})
              </Link>
            )}
            {canRunInvestigation && (
              <button
                type="button"
                onClick={() => runInvestigationMutation.mutate()}
                disabled={runInvestigationMutation.isPending}
                className="inline-flex h-9 items-center gap-2 rounded-[6px] px-3.5 text-sm font-semibold disabled:opacity-60"
                style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                {runInvestigationMutation.isPending ? "Starting..." : "Run investigation"}
              </button>
            )}
          </div>
        )
      }
    >
      {error && <InlineError message={error.message} onRetry={() => refetch()} />}
      {isLoading && <LoadingSkeleton rows={6} />}

      {data && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
          {/* Main Column */}
          <div className="min-w-0">
            <Tabs.Root value={activeTab} onValueChange={setActiveTab}>
              <Tabs.List
                className="mb-4 flex items-center gap-1 border-b"
                style={{ borderColor: "var(--border)" }}
              >
                {[
                  { id: "overview", label: "Overview", icon: FileText },
                  {
                    id: "evidence",
                    label: `Evidence (${evidenceData?.items.length ?? 0})`,
                    icon: ShieldAlert,
                  },
                  { id: "agents", label: `Agents (${data.agents.length})`, icon: Bot },
                  {
                    id: "recovery",
                    label: `Recovery (${data.recovery_plans.length})`,
                    icon: GitPullRequest,
                  },
                ].map((t) => {
                  const Icon = t.icon;
                  const active = activeTab === t.id;
                  return (
                    <Tabs.Trigger
                      key={t.id}
                      value={t.id}
                      className="inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors"
                      style={{
                        borderColor: active ? "var(--accent)" : "transparent",
                        color: active ? "var(--text-primary)" : "var(--text-secondary)",
                      }}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{t.label}</span>
                    </Tabs.Trigger>
                  );
                })}
              </Tabs.List>

              {/* OVERVIEW TAB */}
              <Tabs.Content value="overview" className="space-y-5">
                <ContentPanel title="Incident summary">
                  <div className="p-4 text-sm leading-relaxed" style={{ color: "var(--text-primary)" }}>
                    {data.incident.description}
                  </div>
                </ContentPanel>

                {data.latest_workflow && (
                  <ContentPanel
                    title="Workflow execution state"
                    subtitle={`Run ${data.latest_workflow.id} · Node: ${
                      data.latest_workflow.current_node ?? "—"
                    }`}
                    action={<StatusBadge status={data.latest_workflow.status} />}
                  >
                    <div className="p-4 space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {data.agents.map((a) => (
                          <div
                            key={a.id}
                            className="inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1"
                            style={{
                              backgroundColor: "var(--canvas)",
                              borderColor: "var(--border)",
                            }}
                          >
                            <CheckCircle2
                              className="h-3.5 w-3.5"
                              style={{
                                color:
                                  a.status === "completed" ? "var(--success)" : "var(--info)",
                              }}
                            />
                            <span style={{ color: "var(--text-primary)" }}>
                              {formatAgentName(a.agent_key)}
                            </span>
                          </div>
                        ))}
                      </div>
                      {liveEvents.length > 0 && (
                        <div
                          className="mt-2 rounded-[6px] border p-2.5 font-mono text-[11px]"
                          style={{
                            backgroundColor: "var(--canvas)",
                            borderColor: "var(--border)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {liveEvents.slice(-3).map((line, i) => (
                            <div key={i} className="truncate">
                              {line}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </ContentPanel>
                )}

                {/* Root Cause Hypotheses */}
                <ContentPanel
                  title="Root-cause hypotheses"
                  subtitle="Evidence-backed explanations ranked by support"
                >
                  {data.hypotheses.length === 0 ? (
                    <EmptyState
                      title="No hypotheses yet"
                      description="Run the multi-agent investigation to correlate telemetry and generate evidence-backed hypotheses."
                    />
                  ) : (
                    <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                      {data.hypotheses.map((h) => (
                        <div key={h.id} className="p-4 space-y-2.5" style={{ borderColor: "var(--border)" }}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="rounded px-1.5 py-0.5 font-mono text-xs font-semibold"
                                style={{
                                  backgroundColor: "var(--surface-raised)",
                                  color: "var(--text-secondary)",
                                }}
                              >
                                #{h.rank}
                              </span>
                              <h3
                                className="text-sm font-semibold"
                                style={{ color: "var(--text-primary)" }}
                              >
                                {h.title}
                              </h3>
                            </div>
                            <SupportBadge level={h.support_level} />
                          </div>
                          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                            {h.explanation}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                              Evidence:
                            </span>
                            {h.evidence_ids.map((eid) => {
                              const ev = evidenceById.get(eid);
                              return (
                                <button
                                  key={eid}
                                  type="button"
                                  onClick={() => focusEvidence(eid)}
                                  className="rounded border px-2 py-0.5 font-mono text-xs hover:underline"
                                  style={{
                                    backgroundColor: "var(--accent-subtle)",
                                    borderColor: "var(--border)",
                                    color: "var(--text-primary)",
                                  }}
                                >
                                  {ev ? ev.evidence_key : eid.slice(0, 8)}
                                </button>
                              );
                            })}
                          </div>
                          {h.missing_evidence.length > 0 && (
                            <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                              Missing evidence: {h.missing_evidence.join("; ")}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </ContentPanel>

                {/* Timeline */}
                <ContentPanel title="Incident timeline">
                  {!timelineData || timelineData.items.length === 0 ? (
                    <LoadingSkeleton rows={3} />
                  ) : (
                    <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                      {timelineData.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-start justify-between gap-3 px-4 py-3 text-xs"
                          style={{ borderColor: "var(--border)" }}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <Clock
                              className="mt-0.5 h-3.5 w-3.5 shrink-0"
                              style={{ color: "var(--text-muted)" }}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span
                                  className="rounded px-1.5 py-0.5 font-mono text-[11px]"
                                  style={{
                                    backgroundColor: "var(--surface-raised)",
                                    color: "var(--text-secondary)",
                                  }}
                                >
                                  {item.actor}
                                </span>
                                <span style={{ color: "var(--text-primary)" }}>{item.summary}</span>
                              </div>
                            </div>
                          </div>
                          <span
                            className="shrink-0 font-mono"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {formatTimestamp(item.timestamp)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </ContentPanel>
              </Tabs.Content>

              {/* EVIDENCE TAB */}
              <Tabs.Content value="evidence">
                <ContentPanel
                  title="Collected evidence"
                  subtitle="Click any row to inspect the sanitised telemetry payload"
                >
                  {!evidenceData || evidenceData.items.length === 0 ? (
                    <EmptyState
                      title="No evidence records"
                      description="Evidence is created from telemetry events linked to this incident."
                    />
                  ) : (
                    <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                      {evidenceData.items.map((ev) => {
                        const expanded = Boolean(expandedEvidenceIds[ev.id]);
                        const highlighted = highlightedEvidenceId === ev.id;
                        return (
                          <div
                            key={ev.id}
                            style={{
                              borderColor: "var(--border)",
                              backgroundColor: highlighted
                                ? "var(--accent-subtle)"
                                : "transparent",
                            }}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedEvidenceIds((prev) => ({
                                  ...prev,
                                  [ev.id]: !prev[ev.id],
                                }))
                              }
                              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs hover:bg-[var(--surface-raised)]"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {expanded ? (
                                  <ChevronDown className="h-4 w-4 shrink-0" />
                                ) : (
                                  <ChevronRight className="h-4 w-4 shrink-0" />
                                )}
                                <span
                                  className="font-mono font-semibold"
                                  style={{ color: "var(--info)" }}
                                >
                                  {ev.evidence_key}
                                </span>
                                <span
                                  className="rounded px-1.5 py-0.5 font-mono text-[11px]"
                                  style={{
                                    backgroundColor: "var(--surface-raised)",
                                    color: "var(--text-secondary)",
                                  }}
                                >
                                  {ev.source_type}
                                </span>
                                <span
                                  className="truncate text-sm font-medium"
                                  style={{ color: "var(--text-primary)" }}
                                >
                                  {ev.summary}
                                </span>
                              </div>
                              <span className="shrink-0 font-mono" style={{ color: "var(--text-muted)" }}>
                                {formatTimestamp(ev.observed_at)}
                              </span>
                            </button>
                            {expanded && (
                              <div
                                className="border-t px-4 py-3"
                                style={{
                                  borderColor: "var(--border)",
                                  backgroundColor: "var(--canvas)",
                                }}
                              >
                                <pre
                                  className="overflow-x-auto font-mono text-xs"
                                  style={{ color: "var(--text-secondary)" }}
                                >
                                  {JSON.stringify(ev.value, null, 2)}
                                </pre>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </ContentPanel>
              </Tabs.Content>

              {/* AGENTS TAB */}
              <Tabs.Content value="agents">
                <ContentPanel
                  title="Agent runs"
                  subtitle="Persisted LangGraph node executions and structured findings"
                >
                  {data.agents.length === 0 ? (
                    <EmptyState
                      title="No agent runs yet"
                      description="Click Run investigation to start the LangGraph multi-agent workflow."
                    />
                  ) : (
                    <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                      {data.agents.map((a) => (
                        <div key={a.id} className="p-4 space-y-2" style={{ borderColor: "var(--border)" }}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="text-sm font-semibold"
                                style={{ color: "var(--text-primary)" }}
                              >
                                {formatAgentName(a.agent_key)}
                              </span>
                              <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                                {a.id.slice(0, 8)}
                              </span>
                              {typeof a.output?.reasoning_mode === "string" && (
                                <span
                                  className="rounded border px-1.5 py-0.5 font-mono text-[10px]"
                                  style={{
                                    borderColor: "var(--border)",
                                    color: "var(--text-secondary)",
                                  }}
                                >
                                  {a.output.reasoning_mode === "demo_reasoning"
                                    ? "DEMO REASONING MODE"
                                    : String(a.output.model_id ?? "gemini")}
                                </span>
                              )}
                            </div>
                            <StatusBadge status={a.status} />
                          </div>
                          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                            {a.task_summary}
                          </p>
                          {a.findings && a.findings.length > 0 && (
                            <div className="mt-2 space-y-1.5">
                              {a.findings.map((f) => (
                                <div
                                  key={f.id}
                                  className="rounded-[6px] border px-3 py-2 text-xs"
                                  style={{
                                    backgroundColor: "var(--canvas)",
                                    borderColor: "var(--border)",
                                  }}
                                >
                                  <div className="font-medium" style={{ color: "var(--text-primary)" }}>
                                    {f.title}
                                  </div>
                                  <div className="mt-0.5" style={{ color: "var(--text-secondary)" }}>
                                    {f.summary}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </ContentPanel>
              </Tabs.Content>

              {/* RECOVERY TAB */}
              <Tabs.Content value="recovery">
                {data.recovery_plans.length === 0 ? (
                  <ContentPanel>
                    <EmptyState
                      title="No recovery plan yet"
                      description="The Recovery Planner drafts a proposal once investigation and RCA complete."
                    />
                  </ContentPanel>
                ) : (
                  <div className="space-y-4">
                    {data.recovery_plans.map((plan) => (
                      <ContentPanel
                        key={plan.id}
                        title={`${plan.plan_key}: ${plan.title}`}
                        subtitle={plan.summary}
                        action={
                          <Link
                            to={`/approvals/${plan.id}`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-[6px] px-3 text-xs font-semibold no-underline"
                            style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
                          >
                            <GitPullRequest className="h-3.5 w-3.5" aria-hidden="true" />
                            Open approval review
                          </Link>
                        }
                      >
                        <div className="p-4 space-y-3">
                          <div className="flex items-center gap-2">
                            <StatusBadge status={plan.status} />
                            <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                              Action: {plan.action_key}
                            </span>
                          </div>
                          <DiffViewer
                            fileLabel="checkout-api"
                            beforeConfig={plan.before_config}
                            afterConfig={plan.after_config}
                          />
                        </div>
                      </ContentPanel>
                    ))}
                  </div>
                )}
              </Tabs.Content>
            </Tabs.Root>
          </div>

          {/* Right Metadata Sidebar */}
          <aside className="space-y-4">
            <ContentPanel title="Metadata">
              <dl className="divide-y text-xs" style={{ borderColor: "var(--border)" }}>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <dt style={{ color: "var(--text-secondary)" }}>Status</dt>
                  <dd>
                    <StatusBadge status={data.incident.status} />
                  </dd>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <dt style={{ color: "var(--text-secondary)" }}>Severity</dt>
                  <dd>
                    <SeverityBadge severity={data.incident.severity} />
                  </dd>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <dt style={{ color: "var(--text-secondary)" }}>Environment</dt>
                  <dd className="font-mono" style={{ color: "var(--text-primary)" }}>
                    {data.incident.environment.slug}
                  </dd>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <dt style={{ color: "var(--text-secondary)" }}>Mode</dt>
                  <dd className="font-mono" style={{ color: "var(--warning)" }}>
                    SIMULATED
                  </dd>
                </div>
                <div className="px-4 py-2.5">
                  <dt className="mb-1" style={{ color: "var(--text-secondary)" }}>
                    Affected services
                  </dt>
                  <dd className="flex flex-wrap gap-1">
                    {data.incident.affected_services.map((s) => (
                      <span
                        key={s}
                        className="rounded border px-1.5 py-0.5 font-mono text-[11px]"
                        style={{
                          backgroundColor: "var(--canvas)",
                          borderColor: "var(--border)",
                          color: "var(--text-primary)",
                        }}
                      >
                        {s}
                      </span>
                    ))}
                  </dd>
                </div>
                {data.incident.related_deployment && (
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <dt style={{ color: "var(--text-secondary)" }}>Deployment</dt>
                    <dd className="font-mono" style={{ color: "var(--text-primary)" }}>
                      {data.incident.related_deployment}
                    </dd>
                  </div>
                )}
                <div className="flex items-center justify-between px-4 py-2.5">
                  <dt style={{ color: "var(--text-secondary)" }}>Workspace</dt>
                  <dd className="font-mono" style={{ color: "var(--text-primary)" }}>
                    {data.incident.workspace}
                  </dd>
                </div>
              </dl>
            </ContentPanel>
          </aside>
        </div>
      )}
    </AppShell>
  );
}
