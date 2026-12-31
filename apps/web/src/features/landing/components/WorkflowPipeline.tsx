import {
  Activity,
  Bot,
  CheckCircle2,
  Database,
  FileCheck2,
  GitPullRequest,
  Lock,
  Play,
  ShieldCheck,
} from "lucide-react";

import { IceCard } from "./IceCard";

function ConnectorDown() {
  return (
    <div className="flex justify-center py-1" aria-hidden="true">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <line
          x1="12"
          y1="0"
          x2="12"
          y2="20"
          stroke="#8B949E"
          strokeWidth="1.5"
          className="cm-signal-line"
        />
        <path d="M8 16L12 21L16 16" stroke="#8B949E" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function WorkflowPipeline() {
  return (
    <section id="workflow" className="border-b border-[#30363D] py-16 sm:py-20">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="max-w-2xl">
          <div className="font-mono text-[11px] font-semibold tracking-wider text-[#8B949E]">
            01 · EXECUTION PIPELINE
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#F0F6FC] sm:text-3xl">
            From raw signal to verified recovery.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#8B949E]">
            Every incident flows through a deterministic 9-stage LangGraph workflow: parallel
            investigation, evidence-backed root cause analysis, policy validation, and a mandatory
            human approval gate before simulator execution.
          </p>
        </div>

        {/* macOS + GitHub Actions Pipeline Window with Snow Ceiling */}
        <IceCard className="mt-8 bg-[#0D1117]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#30363D] bg-[#161B22] px-4 py-2.5">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]" />
              </div>
              <span className="font-mono text-xs font-medium text-[#F0F6FC]">
                .github/workflows/incident-investigation.yml
              </span>
            </div>
            <span className="font-mono text-[11px] text-[#8B949E]">
              PARALLEL FAN-OUT · HUMAN INTERRUPT · DETERMINISTIC VERIFY
            </span>
          </div>

          <div className="p-4 sm:p-6">
            {/* Row 1: Stage 1 -> Stage 2 */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-11 md:items-center">
              <div className="md:col-span-4 rounded-[6px] border border-[#30363D] bg-[#161B22] p-3.5 cm-stage-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold text-[#8B949E]">
                    01 · INCIDENT DETECTED
                  </span>
                  <Activity className="h-3.5 w-3.5 text-[#F85149]" aria-hidden="true" />
                </div>
                <div className="mt-1.5 font-mono text-xs font-semibold text-[#F0F6FC]">
                  INC-2048 · checkout-api
                </div>
                <div className="mt-1 font-mono text-[11px] text-[#8B949E]">
                  P1 alert grouped from 7 telemetry signals
                </div>
              </div>

              <div className="hidden justify-center md:flex md:col-span-1" aria-hidden="true">
                <svg width="40" height="16" viewBox="0 0 40 16" fill="none">
                  <line
                    x1="0"
                    y1="8"
                    x2="34"
                    y2="8"
                    stroke="#8B949E"
                    strokeWidth="1.5"
                    className="cm-signal-line"
                  />
                  <path
                    d="M30 4L36 8L30 12"
                    stroke="#8B949E"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div className="md:hidden">
                <ConnectorDown />
              </div>

              <div className="md:col-span-6 rounded-[6px] border border-[#30363D] bg-[#161B22] p-3.5 cm-stage-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold text-[#8B949E]">
                    02 · EVIDENCE COLLECTION
                  </span>
                  <Database className="h-3.5 w-3.5 text-[#8B949E]" aria-hidden="true" />
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px] sm:grid-cols-4">
                  <div className="rounded border border-[#30363D] bg-[#0D1117] px-2 py-1 text-[#F0F6FC]">
                    Deployment v2.4.1
                  </div>
                  <div className="rounded border border-[#30363D] bg-[#0D1117] px-2 py-1 text-[#F85149]">
                    DB 198 / 200
                  </div>
                  <div className="rounded border border-[#30363D] bg-[#0D1117] px-2 py-1 text-[#F85149]">
                    p95 4,800 ms
                  </div>
                  <div className="rounded border border-[#30363D] bg-[#0D1117] px-2 py-1 text-[#D29922]">
                    Retry 5.2x
                  </div>
                </div>
              </div>
            </div>

            {/* SVG Fan-Out Connector */}
            <div className="hidden md:block" aria-hidden="true">
              <svg viewBox="0 0 900 44" className="h-11 w-full" preserveAspectRatio="none">
                <path
                  d="M450 0 L450 18 M450 18 L150 18 L150 44 M450 18 L450 44 M450 18 L750 18 L750 44"
                  fill="none"
                  stroke="#8B949E"
                  strokeWidth="1.5"
                  className="cm-signal-line"
                />
              </svg>
            </div>
            <div className="md:hidden">
              <ConnectorDown />
            </div>

            {/* Row 2: Stage 3 — Parallel Agent Investigation */}
            <div className="rounded-[6px] border border-dashed border-[#30363D] bg-[#161B22]/40 p-3">
              <div className="mb-2.5 flex items-center justify-between font-mono text-[10px] font-semibold tracking-wider text-[#8B949E]">
                <span>03 · PARALLEL SPECIALIST INVESTIGATION (SIMULTANEOUS SUPERSTEP)</span>
                <span className="text-[#6E7681]">READ-ONLY TOOLS</span>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {[
                  {
                    name: "Database Investigator",
                    finding: "orders-db pool at 99% (198/200)",
                    ev: "EV-004",
                  },
                  {
                    name: "Application Investigator",
                    finding: "v2.4.1 set fixed retry (8x, 100ms)",
                    ev: "EV-001, EV-002",
                  },
                  {
                    name: "Dependency Investigator",
                    finding: "payments-adapter 18% timeouts",
                    ev: "EV-006",
                  },
                ].map((lane) => (
                  <div
                    key={lane.name}
                    className="rounded-[6px] border border-[#30363D] bg-[#161B22] p-3 cm-stage-3"
                  >
                    <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-[#F0F6FC]">
                      <Bot className="h-3.5 w-3.5 text-[#8B949E]" aria-hidden="true" />
                      <span>{lane.name}</span>
                    </div>
                    <div className="mt-1.5 font-mono text-[11px] text-[#8B949E]">{lane.finding}</div>
                    <div className="mt-2 inline-block rounded border border-[#30363D] bg-[#0D1117] px-1.5 py-0.5 font-mono text-[10px] text-[#F0F6FC]">
                      {lane.ev}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* SVG Fan-In Connector */}
            <div className="hidden md:block" aria-hidden="true">
              <svg viewBox="0 0 900 44" className="h-11 w-full" preserveAspectRatio="none">
                <path
                  d="M150 0 L150 22 L450 22 M450 0 L450 44 M750 0 L750 22 L450 22"
                  fill="none"
                  stroke="#8B949E"
                  strokeWidth="1.5"
                  className="cm-signal-line"
                />
              </svg>
            </div>
            <div className="md:hidden">
              <ConnectorDown />
            </div>

            {/* Row 3: Stage 4 -> Stage 5 -> Stage 6 */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-[6px] border border-[#30363D] bg-[#161B22] p-3.5 cm-stage-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold text-[#8B949E]">
                    04 · ROOT CAUSE ANALYSIS
                  </span>
                  <FileCheck2 className="h-3.5 w-3.5 text-[#8B949E]" aria-hidden="true" />
                </div>
                <div className="mt-1.5 text-xs font-semibold text-[#F0F6FC]">
                  Retry amplification hypothesis
                </div>
                <div className="mt-1 font-mono text-[11px] text-[#8B949E]">
                  Correlates EV-001..EV-006 · High support
                </div>
              </div>

              <div className="rounded-[6px] border border-[#30363D] bg-[#161B22] p-3.5 cm-stage-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold text-[#8B949E]">
                    05 · RECOVERY PLANNER
                  </span>
                  <GitPullRequest className="h-3.5 w-3.5 text-[#8B949E]" aria-hidden="true" />
                </div>
                <div className="mt-1.5 font-mono text-xs font-semibold text-[#F0F6FC]">
                  REC-0018 · Config Diff
                </div>
                <div className="mt-1 font-mono text-[11px] text-[#8B949E]">
                  fixed (8, 100ms) → exponential (3, 1000ms)
                </div>
              </div>

              <div className="rounded-[6px] border border-[#D29922] bg-[#161B22] p-3.5 cm-stage-6">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold text-[#D29922]">
                    06 · HUMAN APPROVAL GATE
                  </span>
                  <Lock className="h-3.5 w-3.5 text-[#D29922]" aria-hidden="true" />
                </div>
                <div className="mt-1.5 text-xs font-semibold text-[#F0F6FC]">
                  LangGraph interrupt()
                </div>
                <div className="mt-1 font-mono text-[11px] text-[#D29922]">
                  Requires operator sign-off &amp; plan_hash match
                </div>
              </div>
            </div>

            <ConnectorDown />

            {/* Row 4: Stage 7 -> Stage 8 -> Stage 9 */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-[6px] border border-[#30363D] bg-[#161B22] p-3.5 cm-stage-7">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold text-[#8B949E]">
                    07 · SIMULATED EXECUTION
                  </span>
                  <Play className="h-3.5 w-3.5 text-[#F0F6FC]" aria-hidden="true" />
                </div>
                <div className="mt-1.5 font-mono text-xs font-semibold text-[#F0F6FC]">
                  SIMULATOR_SET_RETRY_POLICY
                </div>
                <div className="mt-1 font-mono text-[11px] text-[#8B949E]">
                  Allowlisted · is_simulated=true enforced
                </div>
              </div>

              <div className="rounded-[6px] border border-[#30363D] bg-[#161B22] p-3.5 cm-stage-8">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold text-[#3FB950]">
                    08 · DETERMINISTIC VERIFY
                  </span>
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#3FB950]" aria-hidden="true" />
                </div>
                <div className="mt-1.5 font-mono text-xs font-semibold text-[#3FB950]">
                  72/200 DB · 320 ms p95 · 2.0%
                </div>
                <div className="mt-1 font-mono text-[11px] text-[#8B949E]">
                  All recovery thresholds passed
                </div>
              </div>

              <div className="rounded-[6px] border border-[#30363D] bg-[#161B22] p-3.5 cm-stage-9">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold text-[#3FB950]">
                    09 · AUDIT TRAIL
                  </span>
                  <ShieldCheck className="h-3.5 w-3.5 text-[#3FB950]" aria-hidden="true" />
                </div>
                <div className="mt-1.5 font-mono text-xs font-semibold text-[#F0F6FC]">
                  SHA-256 Hash Chain
                </div>
                <div className="mt-1 font-mono text-[11px] text-[#8B949E]">
                  prev_hash → event_hash verified
                </div>
              </div>
            </div>
          </div>
        </IceCard>
      </div>
    </section>
  );
}
