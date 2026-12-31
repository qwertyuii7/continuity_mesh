export interface UserProfile {
  id: string;
  email: string;
  display_name: string;
  is_demo: boolean;
  role: string;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
}

export interface AuthSessionResponse {
  user: UserProfile;
  organization: OrganizationSummary;
  token?: string;
}

export interface ServiceItem {
  id: string;
  service_key: string;
  display_name: string;
  service_type: string;
  health_status: "healthy" | "degraded" | "critical" | "unknown";
  owner_name?: string | null;
  metadata: Record<string, string | number | boolean | null>;
  dependencies?: string[];
  updated_at: string;
}

export interface IncidentSummary {
  id: string;
  incident_key: string;
  title: string;
  description?: string;
  severity: "P1" | "P2" | "P3" | "P4";
  status: string;
  source?: string;
  started_at: string;
  resolved_at?: string | null;
  updated_at: string;
  affected_services: string[];
  related_deployment?: string | null;
}

export interface OverviewResponse {
  counts: {
    services_total: number;
    services_by_health: Record<string, number>;
    open_incidents: number;
    active_investigations: number;
    pending_approvals: number;
  };
  services: ServiceItem[];
  recent_incidents: IncidentSummary[];
  recent_activity: {
    id: string;
    actor_type: string;
    actor_label: string;
    event_type: string;
    summary: string;
    incident_id: string | null;
    created_at: string;
  }[];
}

export interface IncidentListResponse {
  items: IncidentSummary[];
  counts: { open: number; closed: number; all: number };
  page: number;
  page_size: number;
  total: number;
}

export interface EvidenceItem {
  id: string;
  evidence_key: string;
  telemetry_event_id: string | null;
  source_type: string;
  service_id: string | null;
  observed_at: string;
  title: string;
  summary: string;
  value: Record<string, unknown>;
  relevance: string;
}

export interface AgentFindingItem {
  id: string;
  title: string;
  summary: string;
  severity: string;
  evidence_ids: string[];
}

export interface AgentRunItem {
  id: string;
  agent_key: string;
  status: string;
  task_summary: string;
  output: Record<string, unknown>;
  started_at: string | null;
  finished_at: string | null;
  findings?: AgentFindingItem[];
  error_message?: string | null;
}

export interface HypothesisItem {
  id: string;
  rank: number;
  title: string;
  explanation: string;
  support_level: "high" | "medium" | "low";
  evidence_ids: string[];
  missing_evidence: string[];
  alternatives: string[];
}

export interface PolicyCheckItem {
  rule_id: string;
  name: string;
  passed: boolean;
  severity: string;
  message: string;
}

export interface RecoveryPlanSummary {
  id: string;
  plan_key: string;
  title: string;
  summary: string;
  status: string;
  risk_level: string;
  action_key: string;
  target_service_key?: string;
  incident_id?: string;
  incident_key?: string;
  policy_passed?: boolean;
  before_config: Record<string, string | number>;
  after_config: Record<string, string | number>;
  plan_hash: string;
  policy_results: PolicyCheckItem[];
  created_at?: string;
  updated_at?: string;
}

export interface IncidentDetailResponse {
  incident: IncidentSummary & {
    environment: {
      id: string | null;
      name: string;
      slug: string;
      is_simulated: boolean;
    };
    workspace: string;
    created_at: string;
    variant: string;
  };
  latest_workflow: {
    id: string;
    thread_id: string;
    status: string;
    current_node: string | null;
    started_at: string | null;
    finished_at: string | null;
  } | null;
  agents: AgentRunItem[];
  hypotheses: HypothesisItem[];
  recovery_plans: RecoveryPlanSummary[];
}

export interface RecoveryPlanDetailResponse {
  plan: {
    id: string;
    plan_key: string;
    title: string;
    summary: string;
    status: string;
    risk_level: string;
    action_key: string;
    target_service: {
      id: string | null;
      service_key: string;
      display_name: string;
    };
    environment: {
      id: string | null;
      name: string;
      is_simulated: boolean;
    };
    incident: {
      id: string | null;
      incident_key: string;
      title: string;
      status: string;
    };
    workflow_run_id: string;
    before_config: Record<string, string | number>;
    after_config: Record<string, string | number>;
    expected_outcome: string[];
    risk_assessment: {
      risks?: string[];
      assumptions?: string[];
      blast_radius?: string;
    };
    rollback_config: Record<string, string | number>;
    verification_rules: {
      metric: string;
      operator: string;
      threshold: number;
      unit: string;
    }[];
    policy_results: PolicyCheckItem[];
    plan_hash: string;
    created_at: string;
    updated_at: string;
  };
  approvals: {
    id: string;
    decision: string;
    comment: string | null;
    approved_plan_hash: string;
    created_at: string;
  }[];
  executions: {
    id: string;
    action_key: string;
    status: string;
    simulated: boolean;
    before_state: Record<string, unknown>;
    after_state: Record<string, unknown>;
    result: Record<string, unknown>;
    started_at: string;
    finished_at: string | null;
  }[];
}

export interface TimelineItem {
  id: string;
  kind: "telemetry" | "audit";
  actor: string;
  severity: string;
  summary: string;
  timestamp: string;
  metadata: Record<string, unknown>;
}

export interface AuditEventItem {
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
  event_hash: string | null;
  created_at: string;
}
