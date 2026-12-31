import { Check, Circle, CircleDot } from "lucide-react";

const TELEMETRY_ROWS = [
  { label: "DATABASE CONNECTIONS", value: "198 / 200", tone: "danger" as const },
  { label: "CHECKOUT P95 LATENCY", value: "4,800 ms", tone: "danger" as const },
  { label: "PAYMENT TIMEOUT RATE", value: "18.0%", tone: "warning" as const },
  { label: "RETRY RATE", value: "5.2x BASELINE", tone: "warning" as const },
];

const AGENT_STREAM = [
  { name: "Triage Agent", detail: "Incident classified", state: "done" as const },
  { name: "Database Investigator", detail: "Connection saturation detected", state: "done" as const },
  { name: "Application Investigator", detail: "Retry configuration changed", state: "done" as const },
  { name: "Root Cause Analyst", detail: "Correlating evidence...", state: "active" as const },
  { name: "Recovery Planner", detail: "Waiting for investigation", state: "pending" as const },
];

export function IncidentPreview() {
  return (
    <div
      className="overflow-hidden rounded-[6px] border border-[#30363D] bg-[#161B22]"
      aria-label="Simulated incident workspace preview"
    >
      {/* Top workspace header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#30363D] bg-[#0D1117] px-3.5 py-2.5">
        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="font-semibold text-[#58A6FF]">INC-2048</span>
          <span className="text-[#6E7681]">·</span>
          <span className="text-[#8B949E]">acme-ops / storefront-platform</span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(88,166,255,0.4)] bg-[rgba(88,166,255,0.12)] px-2 py-0.5 font-mono text-[11px] font-medium text-[#58A6FF]">
          <CircleDot className="h-3 w-3" aria-hidden="true" />
          INVESTIGATING
        </span>
      </div>

      {/* Metadata strip */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[#30363D] px-3.5 py-2 font-mono text-[11px] text-[#8B949E]">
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

      {/* Telemetry panel */}
      <div className="border-b border-[#30363D] px-3.5 py-3">
        <div className="mb-2 font-mono text-[10px] font-semibold tracking-wider text-[#6E7681]">
          TELEMETRY SNAPSHOT
        </div>
        <div className="space-y-1.5 font-mono text-xs">
          {TELEMETRY_ROWS.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-2">
              <span className="text-[#8B949E]">{row.label}</span>
              <span className="flex items-center gap-2 font-semibold">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: row.tone === "danger" ? "#F85149" : "#D29922",
                  }}
                />
                <span style={{ color: row.tone === "danger" ? "#F85149" : "#D29922" }}>
                  {row.value}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Agent activity stream */}
      <div className="px-3.5 py-3">
        <div className="mb-2 font-mono text-[10px] font-semibold tracking-wider text-[#6E7681]">
          LANGGRAPH AGENT STREAM
        </div>
        <div className="space-y-1.5 font-mono text-xs">
          {AGENT_STREAM.map((agent) => (
            <div key={agent.name} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                {agent.state === "done" && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#3FB950]" aria-hidden="true" />
                )}
                {agent.state === "active" && (
                  <CircleDot className="h-3.5 w-3.5 shrink-0 text-[#58A6FF]" aria-hidden="true" />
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
                      ? "#58A6FF"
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

      {/* Bottom simulated label */}
      <div className="border-t border-[#30363D] bg-[#0D1117] px-3.5 py-1.5 font-mono text-[10px] tracking-wider text-[#6E7681]">
        SIMULATED INCIDENT · DEMONSTRATION ENVIRONMENT
      </div>
    </div>
  );
}
