// Deterministic client-side simulator fallback used ONLY when deployed on a static host
// (e.g. Vercel without VITE_API_BASE_URL) where /api/v1/* returns 404/405 HTML.

const STORAGE_KEY = "cm_static_demo_state_v1";

interface DemoState {
  loggedIn: boolean;
  services: {
    id: string;
    service_key: string;
    display_name: string;
    service_type: string;
    health_status: "healthy" | "degraded" | "critical" | "unknown";
    owner_name: string;
    metadata: Record<string, string | number | boolean | null>;
    dependencies: string[];
    updated_at: string;
  }[];
  incidents: {
    id: string;
    incident_key: string;
    title: string;
    description: string;
    severity: "P1" | "P2" | "P3" | "P4";
    status: string;
    source: string;
    started_at: string;
    resolved_at: string | null;
    updated_at: string;
    affected_services: string[];
    related_deployment: string;
    variant: string;
  }[];
  evidenceByIncident: Record<string, unknown[]>;
  agentsByIncident: Record<string, unknown[]>;
  hypothesesByIncident: Record<string, unknown[]>;
  plans: Record<string, Record<string, unknown>>;
  approvalsByPlan: Record<string, unknown[]>;
  executionsByPlan: Record<string, unknown[]>;
  audit: {
    id: string;
    actor_type: string;
    actor_label: string;
    event_type: string;
    entity_type: string;
    entity_id: string | null;
    incident_id: string | null;
    summary: string;
    metadata: Record<string, unknown>;
    previous_hash: string | null;
    event_hash: string;
    created_at: string;
  }[];
}

function nowIso(offsetMs = 0): string {
  return new Date(Date.now() + offsetMs).toISOString();
}

function pseudoHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0").repeat(8);
}

function initialDemoState(): DemoState {
  const ts = nowIso();
  return {
    loggedIn: false,
    services: [
      {
        id: "svc-checkout",
        service_key: "checkout-api",
        display_name: "Checkout API",
        service_type: "api",
        health_status: "healthy",
        owner_name: "checkout-team",
        metadata: {
          deployment_version: "v2.4.0",
          retry_strategy: "exponential",
          retry_max_attempts: 3,
          retry_base_delay_ms: 1000,
          checkout_p95_latency_ms: 240,
          retry_attempts_per_request: 1.0,
        },
        dependencies: ["orders-db", "payments-adapter"],
        updated_at: ts,
      },
      {
        id: "svc-orders-db",
        service_key: "orders-db",
        display_name: "Orders Database",
        service_type: "database",
        health_status: "healthy",
        owner_name: "data-platform",
        metadata: { max_connections: 200, db_active_connections: 58, query_p95_ms: 18 },
        dependencies: [],
        updated_at: ts,
      },
      {
        id: "svc-payments",
        service_key: "payments-adapter",
        display_name: "Payment Adapter",
        service_type: "external_api",
        health_status: "healthy",
        owner_name: "payments-team",
        metadata: { payment_timeout_rate_pct: 1.2, upstream_p95_ms: 180 },
        dependencies: [],
        updated_at: ts,
      },
      {
        id: "svc-notif",
        service_key: "notification-worker",
        display_name: "Notification Worker",
        service_type: "worker",
        health_status: "healthy",
        owner_name: "platform-team",
        metadata: { queue_depth: 4, worker_error_rate_pct: 0.1 },
        dependencies: ["orders-db"],
        updated_at: ts,
      },
    ],
    incidents: [],
    evidenceByIncident: {},
    agentsByIncident: {},
    hypothesesByIncident: {},
    plans: {},
    approvalsByPlan: {},
    executionsByPlan: {},
    audit: [
      {
        id: "aud-seed",
        actor_type: "system",
        actor_label: "seed_demo",
        event_type: "workspace.seeded",
        entity_type: "organization",
        entity_id: "org-acme",
        incident_id: null,
        summary: "Seeded Acme Cloud Services demo workspace (simulated environment)",
        metadata: { environment: "storefront-platform" },
        previous_hash: null,
        event_hash: pseudoHash("seed"),
        created_at: ts,
      },
    ],
  };
}

function loadState(): DemoState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as DemoState;
  } catch {
    // ignore storage errors
  }
  const s = initialDemoState();
  saveState(s);
  return s;
}

function saveState(state: DemoState): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

function addAudit(
  state: DemoState,
  actorType: string,
  actorLabel: string,
  eventType: string,
  entityType: string,
  entityId: string | null,
  incidentId: string | null,
  summary: string
) {
  const prev = state.audit[0]?.event_hash ?? null;
  state.audit.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actor_type: actorType,
    actor_label: actorLabel,
    event_type: eventType,
    entity_type: entityType,
    entity_id: entityId,
    incident_id: incidentId,
    summary,
    metadata: { mode: "static_demo_fallback" },
    previous_hash: prev,
    event_hash: pseudoHash(`${prev}:${eventType}:${summary}`),
    created_at: nowIso(),
  });
}

const SESSION_PAYLOAD = {
  user: {
    id: "user-demo-1",
    email: "alex.rivera@acme-ops.demo",
    display_name: "Alex Rivera",
    is_demo: true,
    role: "owner",
  },
  organization: {
    id: "org-acme",
    name: "Acme Cloud Services",
    slug: "acme-ops",
  },
};

export function handleStaticDemoFallback(path: string, init?: RequestInit): unknown {
  const method = (init?.method ?? "GET").toUpperCase();
  const state = loadState();
  const cleanPath = path.split("?")[0];

  if (cleanPath === "/auth/demo-session" && method === "POST") {
    state.loggedIn = true;
    saveState(state);
    return SESSION_PAYLOAD;
  }

  if (cleanPath === "/auth/logout" && method === "POST") {
    state.loggedIn = false;
    saveState(state);
    return { status: "logged_out" };
  }

  if (cleanPath === "/auth/me") {
    if (!state.loggedIn) {
      return null;
    }
    return SESSION_PAYLOAD;
  }

  if (cleanPath === "/overview") {
    const openStatuses = new Set(["open", "investigating", "awaiting_approval", "recovering"]);
    const openInc = state.incidents.filter((i) => openStatuses.has(i.status));
    const pendingPlans = Object.values(state.plans).filter(
      (p) => p.status === "awaiting_approval"
    );
    const byHealth: Record<string, number> = { healthy: 0, degraded: 0, critical: 0 };
    for (const s of state.services) byHealth[s.health_status] = (byHealth[s.health_status] ?? 0) + 1;
    return {
      counts: {
        services_total: state.services.length,
        services_by_health: byHealth,
        open_incidents: openInc.length,
        active_investigations: 0,
        pending_approvals: pendingPlans.length,
      },
      services: state.services,
      recent_incidents: state.incidents.slice(0, 6),
      recent_activity: state.audit.slice(0, 8),
    };
  }

  if (cleanPath === "/simulator/replay" && method === "POST") {
    const nextNum = 42 + state.incidents.length;
    const incId = `inc-${Date.now()}`;
    const incKey = `INC-${String(nextNum).padStart(4, "0")}`;
    const ts = nowIso();

    state.services[0].health_status = "degraded";
    state.services[0].metadata = {
      ...state.services[0].metadata,
      deployment_version: "v2.4.1",
      retry_strategy: "fixed",
      retry_max_attempts: 8,
      retry_base_delay_ms: 100,
      checkout_p95_latency_ms: 4800,
      retry_attempts_per_request: 5.2,
    };
    state.services[1].health_status = "critical";
    state.services[1].metadata = { ...state.services[1].metadata, db_active_connections: 198 };
    state.services[2].health_status = "degraded";
    state.services[2].metadata = { ...state.services[2].metadata, payment_timeout_rate_pct: 18.0 };

    state.incidents.unshift({
      id: incId,
      incident_key: incKey,
      title: "Checkout API latency rising after retry-policy deployment",
      description:
        "Checkout latency and payment timeouts increased shortly after retry-policy configuration changed in checkout-api (v2.4.1). Database connection usage on orders-db is near its configured limit (198/200).",
      severity: "P1",
      status: "open",
      source: "simulator",
      started_at: ts,
      resolved_at: null,
      updated_at: ts,
      affected_services: ["checkout-api", "orders-db", "payments-adapter"],
      related_deployment: "v2.4.1",
      variant: "full_recovery",
    });

    state.evidenceByIncident[incId] = [
      {
        id: `${incId}-ev1`,
        evidence_key: "EV-001",
        telemetry_event_id: null,
        source_type: "deployment",
        service_id: "svc-checkout",
        observed_at: nowIso(-360000),
        title: "Deployment Version",
        summary: "Deployment v2.4.1 applied to checkout-api (prior: v2.4.0)",
        value: { deployment_version: "v2.4.1", prior_version: "v2.4.0" },
        relevance: "supporting",
      },
      {
        id: `${incId}-ev2`,
        evidence_key: "EV-002",
        telemetry_event_id: null,
        source_type: "config_change",
        service_id: "svc-checkout",
        observed_at: nowIso(-335000),
        title: "Retry Policy Config",
        summary: "Retry policy changed from exponential (3, 1000ms) to fixed (8, 100ms)",
        value: { before: { strategy: "exponential", max_attempts: 3 }, after: { strategy: "fixed", max_attempts: 8 } },
        relevance: "primary",
      },
      {
        id: `${incId}-ev3`,
        evidence_key: "EV-003",
        telemetry_event_id: null,
        source_type: "metric",
        service_id: "svc-orders-db",
        observed_at: nowIso(-180000),
        title: "Db Active Connections",
        summary: "orders-db active connections reached 198/200 (99% saturation)",
        value: { value: 198, limit: 200 },
        relevance: "primary",
      },
      {
        id: `${incId}-ev4`,
        evidence_key: "EV-004",
        telemetry_event_id: null,
        source_type: "metric",
        service_id: "svc-checkout",
        observed_at: nowIso(-120000),
        title: "Checkout P95 Latency Ms",
        summary: "checkout-api p95 latency spiked to 4,800 ms (baseline 250 ms)",
        value: { value: 4800, baseline: 250, unit: "ms" },
        relevance: "primary",
      },
      {
        id: `${incId}-ev5`,
        evidence_key: "EV-005",
        telemetry_event_id: null,
        source_type: "metric",
        service_id: "svc-payments",
        observed_at: nowIso(-60000),
        title: "Payment Timeout Rate Pct",
        summary: "payments-adapter timeout rate rose to 18.0% (baseline 1.5%)",
        value: { value: 18.0, baseline: 1.5, unit: "%" },
        relevance: "primary",
      },
    ];

    addAudit(
      state,
      "user",
      "Alex Rivera",
      "incident.replayed",
      "incident",
      incId,
      incId,
      `Replayed canonical scenario creating ${incKey}`
    );
    saveState(state);
    return { scenario_run_id: `run-${Date.now()}`, incident_id: incId, incident_key: incKey, status: "created" };
  }

  if (cleanPath === "/simulator/reset" && method === "POST") {
    const fresh = initialDemoState();
    fresh.loggedIn = state.loggedIn;
    saveState(fresh);
    return { status: "reset_completed" };
  }

  if (cleanPath === "/incidents") {
    const qs = path.includes("?") ? new URLSearchParams(path.split("?")[1]) : new URLSearchParams();
    const statusParam = qs.get("status") ?? "all";
    const severityParam = qs.get("severity") ?? "all";
    const qParam = (qs.get("q") ?? "").trim().toLowerCase();

    const openSet = new Set(["open", "investigating", "awaiting_approval", "recovering", "monitoring"]);
    const open = state.incidents.filter((i) => openSet.has(i.status)).length;
    const closed = state.incidents.length - open;

    let filtered = state.incidents;
    if (statusParam === "open_group") filtered = filtered.filter((i) => openSet.has(i.status));
    else if (statusParam === "closed_group") filtered = filtered.filter((i) => !openSet.has(i.status));
    else if (statusParam && statusParam !== "all") filtered = filtered.filter((i) => i.status === statusParam);

    if (severityParam && severityParam !== "all") {
      filtered = filtered.filter((i) => i.severity === severityParam);
    }
    if (qParam) {
      filtered = filtered.filter(
        (i) =>
          i.incident_key.toLowerCase().includes(qParam) ||
          i.title.toLowerCase().includes(qParam)
      );
    }

    return {
      items: filtered,
      counts: { open, closed, all: state.incidents.length },
      page: 1,
      page_size: 25,
      total: filtered.length,
    };
  }

  const invMatch = cleanPath.match(/^\/incidents\/([^/]+)\/investigations$/);
  if (invMatch && method === "POST") {
    const incId = invMatch[1];
    const inc = state.incidents.find((i) => i.id === incId);
    if (inc) {
      inc.status = "awaiting_approval";
      inc.updated_at = nowIso();
      const planId = `plan-${incId}`;
      const planKey = `REC-${String(18 + Object.keys(state.plans).length).padStart(4, "0")}`;
      const planHash = pseudoHash(planId);
      state.agentsByIncident[incId] = [
        { id: `${incId}-a1`, agent_key: "triage_agent", status: "completed", task_summary: "Classify P1 symptoms", output: { reasoning_mode: "demo_reasoning" }, findings: [] },
        { id: `${incId}-a2`, agent_key: "database_investigator", status: "completed", task_summary: "Inspect orders-db connections", output: { reasoning_mode: "demo_reasoning" }, findings: [{ id: "f1", title: "orders-db connection pool near exhaustion (198/200)", summary: "Active connections reached 198/200.", severity: "critical", evidence_ids: [`${incId}-ev3`] }] },
        { id: `${incId}-a3`, agent_key: "application_investigator", status: "completed", task_summary: "Inspect checkout-api retry config", output: { reasoning_mode: "demo_reasoning" }, findings: [{ id: "f2", title: "Aggressive fixed retry policy deployed in v2.4.1", summary: "Retry policy set to fixed (8, 100ms).", severity: "warning", evidence_ids: [`${incId}-ev1`, `${incId}-ev2`] }] },
        { id: `${incId}-a4`, agent_key: "dependency_investigator", status: "completed", task_summary: "Inspect payments-adapter timeouts", output: { reasoning_mode: "demo_reasoning" }, findings: [] },
        { id: `${incId}-a5`, agent_key: "root_cause_analyst", status: "completed", task_summary: "Synthesize ranked hypotheses", output: { reasoning_mode: "demo_reasoning" }, findings: [] },
        { id: `${incId}-a6`, agent_key: "recovery_planner", status: "completed", task_summary: "Propose allowlisted recovery diff", output: { reasoning_mode: "demo_reasoning" }, findings: [] },
      ];
      state.hypothesesByIncident[incId] = [
        {
          id: `${incId}-h1`,
          rank: 1,
          title: "Retry amplification in checkout-api v2.4.1 saturating orders-db connections",
          explanation: "The retry-policy change in checkout-api (fixed, 8 attempts, 100ms delay) amplified request retries to 5.2x baseline, contributing to orders-db saturation (198/200) and downstream latency.",
          support_level: "high",
          evidence_ids: [`${incId}-ev1`, `${incId}-ev2`, `${incId}-ev3`, `${incId}-ev4`, `${incId}-ev5`],
          missing_evidence: ["Query-level lock wait histogram on orders-db"],
          alternatives: ["External payment gateway degradation"],
        },
      ];
      state.plans[planId] = {
        id: planId,
        plan_key: planKey,
        title: "Restore exponential retry policy for checkout-api",
        summary: "Roll back checkout-api retry configuration from fixed (8, 100ms) to exponential backoff (3, 1000ms).",
        status: "awaiting_approval",
        risk_level: "low",
        action_key: "SIMULATOR_SET_RETRY_POLICY",
        target_service_key: "checkout-api",
        incident_id: incId,
        incident_key: inc.incident_key,
        policy_passed: true,
        before_config: { strategy: "fixed", max_attempts: 8, base_delay_ms: 100 },
        after_config: { strategy: "exponential", max_attempts: 3, base_delay_ms: 1000 },
        expected_outcome: [
          "orders-db active connections expected to drop below 120/200",
          "checkout-api p95 latency expected to return below 500 ms",
        ],
        risk_assessment: { risks: ["Slightly longer delay between transient retries (1000ms vs 100ms)"] },
        rollback_config: { strategy: "fixed", max_attempts: 8, base_delay_ms: 100 },
        verification_rules: [],
        policy_results: [
          { rule_id: "ACTION_ALLOWLIST", name: "Allowlisted action", passed: true, severity: "info", message: "Action 'SIMULATOR_SET_RETRY_POLICY' is allowlisted." },
          { rule_id: "SIMULATED_ENVIRONMENT_ONLY", name: "Simulated environment", passed: true, severity: "info", message: "Target environment is marked simulated." },
        ],
        plan_hash: planHash,
        created_at: nowIso(),
        updated_at: nowIso(),
      };
      addAudit(state, "agent", "recovery_planner", "recovery.plan_proposed", "recovery_plan", planId, incId, `Proposed ${planKey}: Restore exponential retry policy for checkout-api`);
      saveState(state);
    }
    return { workflow_run_id: `wf-${incId}`, thread_id: `thread-${incId}`, status: "interrupted" };
  }

  const incDetailMatch = cleanPath.match(/^\/incidents\/([^/]+)$/);
  if (incDetailMatch) {
    const incId = incDetailMatch[1];
    const inc = state.incidents.find((i) => i.id === incId);
    const plans = Object.values(state.plans).filter((p) => p.incident_id === incId);
    return {
      incident: {
        ...inc,
        environment: { id: "env-1", name: "Storefront Platform", slug: "storefront-platform", is_simulated: true },
        workspace: "acme-ops",
        created_at: inc?.started_at ?? nowIso(),
      },
      latest_workflow: state.agentsByIncident[incId]
        ? { id: `wf-${incId}`, thread_id: `thread-${incId}`, status: inc?.status === "resolved" ? "completed" : "interrupted", current_node: inc?.status === "resolved" ? "resolved" : "wait_for_human_approval", started_at: inc?.started_at, finished_at: null }
        : null,
      agents: state.agentsByIncident[incId] ?? [],
      hypotheses: state.hypothesesByIncident[incId] ?? [],
      recovery_plans: plans,
    };
  }

  const evMatch = cleanPath.match(/^\/incidents\/([^/]+)\/evidence$/);
  if (evMatch) {
    return { items: state.evidenceByIncident[evMatch[1]] ?? [] };
  }

  const hypMatch = cleanPath.match(/^\/incidents\/([^/]+)\/hypotheses$/);
  if (hypMatch) {
    return { items: state.hypothesesByIncident[hypMatch[1]] ?? [] };
  }

  const tlMatch = cleanPath.match(/^\/incidents\/([^/]+)\/timeline$/);
  if (tlMatch) {
    const incId = tlMatch[1];
    const evs = (state.evidenceByIncident[incId] ?? []) as { id: string; source_type: string; summary: string; observed_at: string }[];
    return {
      items: evs.map((e) => ({ id: e.id, kind: "telemetry", actor: e.source_type, severity: "info", summary: e.summary, timestamp: e.observed_at, metadata: {} })),
    };
  }

  if (cleanPath === "/services") {
    return { items: state.services };
  }

  const svcMatch = cleanPath.match(/^\/services\/([^/]+)$/);
  if (svcMatch) {
    const svc = state.services.find((s) => s.id === svcMatch[1]) ?? state.services[0];
    return { service: svc, events: [] };
  }

  if (cleanPath === "/agents") {
    return {
      catalogue: [
        { agent_key: "triage_agent", name: "Triage Agent", role: "Classify severity and dispatch investigators", status: "idle", last_task: null, last_run_id: null, last_run_at: null },
        { agent_key: "database_investigator", name: "Database Investigator", role: "Inspect database connection pools", status: "idle", last_task: null, last_run_id: null, last_run_at: null },
        { agent_key: "application_investigator", name: "Application Investigator", role: "Inspect API latency and retry config", status: "idle", last_task: null, last_run_id: null, last_run_at: null },
        { agent_key: "dependency_investigator", name: "Dependency Investigator", role: "Inspect upstream/downstream timeouts", status: "idle", last_task: null, last_run_id: null, last_run_at: null },
        { agent_key: "root_cause_analyst", name: "Root Cause Analyst", role: "Correlate findings into ranked hypotheses", status: "idle", last_task: null, last_run_id: null, last_run_at: null },
        { agent_key: "recovery_planner", name: "Recovery Planner", role: "Propose allowlisted configuration diffs", status: "idle", last_task: null, last_run_id: null, last_run_at: null },
        { agent_key: "verification_agent", name: "Verification Agent", role: "Verify post-execution telemetry thresholds", status: "idle", last_task: null, last_run_id: null, last_run_at: null },
      ],
      recent_runs: Object.values(state.agentsByIncident).flat(),
    };
  }

  if (cleanPath === "/recovery-plans") {
    return { items: Object.values(state.plans) };
  }

  const planMatch = cleanPath.match(/^\/recovery-plans\/([^/]+)$/);
  if (planMatch) {
    const plan = state.plans[planMatch[1]];
    const inc = state.incidents.find((i) => i.id === plan?.incident_id);
    return {
      plan: {
        ...plan,
        target_service: { id: "svc-checkout", service_key: "checkout-api", display_name: "Checkout API" },
        environment: { id: "env-1", name: "Storefront Platform", is_simulated: true },
        incident: { id: inc?.id ?? null, incident_key: inc?.incident_key ?? "INC", title: inc?.title ?? "", status: inc?.status ?? "open" },
        workflow_run_id: `wf-${inc?.id}`,
      },
      approvals: state.approvalsByPlan[planMatch[1]] ?? [],
      executions: state.executionsByPlan[planMatch[1]] ?? [],
    };
  }

  const approveMatch = cleanPath.match(/^\/recovery-plans\/([^/]+)\/approve$/);
  if (approveMatch && method === "POST") {
    const pid = approveMatch[1];
    const plan = state.plans[pid];
    if (plan) {
      plan.status = "approved";
      state.approvalsByPlan[pid] = [
        { id: `app-${Date.now()}`, decision: "approved", comment: "Approved in demo", approved_plan_hash: plan.plan_hash, created_at: nowIso() },
      ];
      addAudit(state, "user", "Alex Rivera", "recovery.approved", "recovery_plan", pid, String(plan.incident_id), `Approved ${plan.plan_key}`);
      saveState(state);
    }
    return { status: "approved", plan_id: pid };
  }

  const rejectMatch = cleanPath.match(/^\/recovery-plans\/([^/]+)\/reject$/);
  if (rejectMatch && method === "POST") {
    const pid = rejectMatch[1];
    const plan = state.plans[pid];
    if (plan) {
      plan.status = "rejected";
      const inc = state.incidents.find((i) => i.id === plan.incident_id);
      if (inc) inc.status = "rejected";
      saveState(state);
    }
    return { status: "rejected", plan_id: pid };
  }

  const execMatch = cleanPath.match(/^\/recovery-plans\/([^/]+)\/execute$/);
  if (execMatch && method === "POST") {
    const pid = execMatch[1];
    const plan = state.plans[pid];
    if (plan) {
      plan.status = "verified";
      const inc = state.incidents.find((i) => i.id === plan.incident_id);
      if (inc) {
        inc.status = "resolved";
        inc.resolved_at = nowIso();
      }
      state.services[0].health_status = "healthy";
      state.services[0].metadata = { ...state.services[0].metadata, retry_strategy: "exponential", retry_max_attempts: 3, retry_base_delay_ms: 1000, checkout_p95_latency_ms: 320, retry_attempts_per_request: 1.1 };
      state.services[1].health_status = "healthy";
      state.services[1].metadata = { ...state.services[1].metadata, db_active_connections: 72 };
      state.services[2].health_status = "healthy";
      state.services[2].metadata = { ...state.services[2].metadata, payment_timeout_rate_pct: 2.0 };
      state.executionsByPlan[pid] = [
        {
          id: `exec-${Date.now()}`,
          action_key: "SIMULATOR_SET_RETRY_POLICY",
          status: "succeeded",
          simulated: true,
          before_state: { db_active_connections: 198, checkout_p95_latency_ms: 4800, payment_timeout_rate_pct: 18.0 },
          after_state: { db_active_connections: 72, checkout_p95_latency_ms: 320, payment_timeout_rate_pct: 2.0 },
          result: { simulated_only: true },
          started_at: nowIso(),
          finished_at: nowIso(),
        },
      ];
      addAudit(state, "system", "verification_service", "recovery.verified", "incident", String(plan.incident_id), String(plan.incident_id), `Deterministic verification passed; incident resolved`);
      saveState(state);
    }
    return { status: "verified", plan_id: pid };
  }

  if (cleanPath === "/audit") {
    return { items: state.audit, page: 1, page_size: 50, total: state.audit.length };
  }

  if (cleanPath === "/audit/verify-chain") {
    return { valid: true, checked_count: state.audit.length, broken_event_id: null, reason: null };
  }

  if (cleanPath === "/settings") {
    return {
      workspace: { name: "Acme Cloud Services", slug: "acme-ops", demo_mode: true },
      environments: [{ id: "env-1", name: "Storefront Platform", slug: "storefront-platform", kind: "simulated", is_simulated: true }],
      llm: { mode: "demo_reasoning", label: "DEMO REASONING MODE", model: "demo-reasoning-v1", api_key_configured: false },
      integrations: [
        { name: "Prometheus / OpenTelemetry", status: "Not connected", mode: "Demo data" },
        { name: "PagerDuty / Alertmanager", status: "Not connected", mode: "Demo data" },
        { name: "GitHub Deployments", status: "Not connected", mode: "Demo data" },
        { name: "Cloud Provider (AWS/GCP)", status: "Not connected", mode: "Simulator only" },
      ],
      confidential_compute: {
        status: "planned",
        label: "CONFIDENTIAL COMPUTE — PLANNED",
        verified: false,
        notes: "Confidential compute / remote attestation is planned for a future release.",
      },
    };
  }

  return {};
}
