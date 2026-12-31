import { Check, Circle, CircleDot } from "lucide-react";

const TELEMETRY_ROWS = [
  { ln: "01", label: "db_active_connections", value: "198 / 200", tone: "danger" as const },
  { ln: "02", label: "checkout_p95_latency_ms", value: "4800", tone: "danger" as const },
  { ln: "03", label: "payment_timeout_rate_pct", value: "18.0%", tone: "warning" as const },
  { ln: "04", label: "retry_attempts_per_req", value: "5.2x", tone: "warning" as const },
];

const AGENT_STREAM = [
  { ln: "05", name: "triage_agent", detail: "Incident classified (P1)", state: "done" as const },
  { ln: "06", name: "database_investigator", detail: "Connection saturation detected", state: "done" as const },
  { ln: "07", name: "application_investigator", detail: "Retry config changed in v2.4.1", state: "done" as const },
  { ln: "08", name: "root_cause_analyst", detail: "Correlating EV-001..EV-006...", state: "active" as const },
  { ln: "09", name: "recovery_planner", detail: "Waiting for RCA hypothesis", state: "pending" as const },
];

export function IncidentPreview() {
  return (
    <div
      className="overflow-hidden rounded-[8px] border border-[#30363D] bg-[#0D1117]"
      aria-label="Simulated incident workspace preview"
    >
      {/* macOS + GitHub Editor Title Bar */}
      <div className="flex items-center justify-between border-b border-[#30363D] bg-[#161B22] px-3.5 py-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]" />
          </div>
          <div className="flex items-center gap-2 truncate font-mono text-xs">
            <span className="font-semibold text-[#F0F6FC]">INC-2048</span>
            <span className="text-[#6E7681]">/</span>
            <span className="truncate text-[#8B949E]">acme-ops/storefront-platform</span>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#30363D] bg-[#21262D] px-2 py-0.5 font-mono text-[10px] font-medium text-[#F0F6FC]">
          <CircleDot className="h-3 w-3 text-[#D29922]" aria-hidden="true" />
          INVESTIGATING
        </span>
      </div>

      {/* GitHub Issue-style Metadata Tab Strip */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[#30363D] bg-[#161B22]/50 px-3.5 py-2 font-mono text-[11px] text-[#8B949E]">
        <span>
          service: <strong className="font-medium text-[#F0F6FC]">checkout-api</strong>
        </span>
        <span>
          deployment: <strong className="font-medium text-[#F0F6FC]">v2.4.1</strong>
        </span>
        <span>
          severity: <strong className="font-medium text-[#F85149]">P1</strong>
        </span>
      </div>

      {/* Code/Telemetry Block with Line Numbers */}
      <div className="border-b border-[#30363D] px-3.5 py-3">
        <div className="mb-2 font-mono text-[10px] font-semibold tracking-wider text-[#6E7681]">
          # telemetry.snapshot.json
        </div>
        <div className="space-y-1 font-mono text-xs">
          {TELEMETRY_ROWS.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <span className="select-none text-[#6E7681]">{row.ln}</span>
                <span className="truncate text-[#8B949E]">{row.label}:</span>
              </div>
              <span
                className="font-semibold"
                style={{ color: row.tone === "danger" ? "#F85149" : "#D29922" }}
              >
                {row.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Agent Runner Log with Line Numbers */}
      <div className="px-3.5 py-3">
        <div className="mb-2 font-mono text-[10px] font-semibold tracking-wider text-[#6E7681]">
          # langgraph.runner.log
        </div>
        <div className="space-y-1.5 font-mono text-xs">
          {AGENT_STREAM.map((agent) => (
            <div key={agent.name} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="select-none text-[#6E7681]">{agent.ln}</span>
                {agent.state === "done" && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#3FB950]" aria-hidden="true" />
                )}
                {agent.state === "active" && (
                  <CircleDot className="h-3.5 w-3.5 shrink-0 text-[#D29922]" aria-hidden="true" />
                )}
                {agent.state === "pending" && (
                  <Circle className="h-3.5 w-3.5 shrink-0 text-[#6E7681]" aria-hidden="true" />
                )}
                <span
                  className="truncate"
                  style={{
                    color: agent.state === "pending" ? "#6E7681" : "#F0F6FC",
                  }}
                >
                  {agent.name}
                </span>
              </div>
              <span
                className="truncate text-right"
                style={{
                  color:
                    agent.state === "active"
                      ? "#F0F6FC"
                      : agent.state === "pending"
                        ? "#6E7681"
                        : "#8B949E",
                }}
              >
                {agent.detail}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Status Footer */}
      <div className="border-t border-[#30363D] bg-[#161B22] px-3.5 py-1.5 font-mono text-[10px] tracking-wider text-[#6E7681]">
        SIMULATED INCIDENT · DEMONSTRATION ENVIRONMENT
      </div>
    </div>
  );
}
