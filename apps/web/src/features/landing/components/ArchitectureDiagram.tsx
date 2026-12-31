function ArchArrow() {
  return (
    <div className="flex justify-center py-1" aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <line
          x1="10"
          y1="0"
          x2="10"
          y2="16"
          stroke="#8B949E"
          strokeWidth="1.5"
          className="cm-signal-line"
        />
        <path d="M6 12L10 17L14 12" stroke="#8B949E" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function ArchitectureDiagram() {
  return (
    <section id="architecture" className="border-b border-[#30363D] py-16 sm:py-20">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="max-w-2xl">
          <div className="font-mono text-[11px] font-semibold tracking-wider text-[#8B949E]">
            04 · SYSTEM ARCHITECTURE
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#F0F6FC] sm:text-3xl">
            A controlled agentic architecture.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#8B949E]">
            Agents operate inside a typed state machine with read-only telemetry tools. Execution is
            isolated behind a deterministic policy validator, canonical plan hashing, and human
            approval.
          </p>
        </div>

        {/* macOS + GitHub Architecture Frame */}
        <div className="mt-8 overflow-hidden rounded-[8px] border border-[#30363D] bg-[#161B22]">
          <div className="flex items-center justify-between border-b border-[#30363D] bg-[#0D1117] px-4 py-2.5">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]" />
              </div>
              <span className="font-mono text-xs text-[#F0F6FC]">architecture.graph.py</span>
            </div>
            <span className="font-mono text-[11px] text-[#6E7681]">MODULAR MONOLITH</span>
          </div>

          <div className="p-5 sm:p-8">
            <div className="mx-auto max-w-2xl">
              <div className="rounded-[6px] border border-[#30363D] bg-[#0D1117] px-4 py-2.5 text-center font-mono text-xs text-[#F0F6FC]">
                Infrastructure Signals (Metrics · Deployments · Config Changes · Alerts)
              </div>
              <ArchArrow />
              <div className="rounded-[6px] border border-[#30363D] bg-[#0D1117] px-4 py-2.5 text-center font-mono text-xs text-[#F0F6FC]">
                Incident Ingestion &amp; Grouping
              </div>
              <ArchArrow />
              <div className="rounded-[6px] border border-[#8B949E] bg-[#0D1117] px-4 py-2.5 text-center font-mono text-xs font-semibold text-[#F0F6FC]">
                LangGraph Orchestrator (Persistent Checkpointer)
              </div>

              <div className="hidden sm:block" aria-hidden="true">
                <svg viewBox="0 0 600 32" className="h-8 w-full" preserveAspectRatio="none">
                  <path
                    d="M300 0 L300 14 M300 14 L100 14 L100 32 M300 14 L300 32 M300 14 L500 14 L500 32"
                    fill="none"
                    stroke="#8B949E"
                    strokeWidth="1.5"
                    className="cm-signal-line"
                  />
                </svg>
              </div>
              <div className="sm:hidden">
                <ArchArrow />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {["Database Agent", "Application Agent", "Dependency Agent"].map((agent) => (
                  <div
                    key={agent}
                    className="rounded-[6px] border border-[#30363D] bg-[#0D1117] px-3 py-2.5 text-center font-mono text-xs text-[#F0F6FC]"
                  >
                    {agent}
                  </div>
                ))}
              </div>

              <div className="hidden sm:block" aria-hidden="true">
                <svg viewBox="0 0 600 32" className="h-8 w-full" preserveAspectRatio="none">
                  <path
                    d="M100 0 L100 16 L300 16 M300 0 L300 32 M500 0 L500 16 L300 16"
                    fill="none"
                    stroke="#8B949E"
                    strokeWidth="1.5"
                    className="cm-signal-line"
                  />
                </svg>
              </div>
              <div className="sm:hidden">
                <ArchArrow />
              </div>

              <div className="space-y-0">
                {[
                  { label: "Root Cause Analyst (Evidence-ID Validated)", accent: "default" },
                  { label: "Recovery Planner (Schema-Constrained Diff)", accent: "default" },
                  { label: "Deterministic Policy Engine (Allowlist + plan_hash)", accent: "light" },
                  { label: "Human Approval Gate (Mandatory Interrupt)", accent: "amber" },
                  { label: "Simulator Executor (is_simulated=true)", accent: "default" },
                  { label: "Deterministic Verification (Metric Thresholds)", accent: "green" },
                  { label: "SHA-256 Hash-Chained Audit Trail", accent: "green" },
                ].map((node, idx) => (
                  <div key={node.label}>
                    {idx > 0 && <ArchArrow />}
                    <div
                      className="rounded-[6px] border px-4 py-2.5 text-center font-mono text-xs font-medium"
                      style={{
                        backgroundColor: "#0D1117",
                        borderColor:
                          node.accent === "amber"
                            ? "#D29922"
                            : node.accent === "green"
                              ? "rgba(63,185,80,0.5)"
                              : node.accent === "light"
                                ? "#8B949E"
                                : "#30363D",
                        color:
                          node.accent === "amber"
                            ? "#D29922"
                            : node.accent === "green"
                              ? "#3FB950"
                              : "#F0F6FC",
                      }}
                    >
                      {node.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8 border-t border-[#30363D] pt-4 text-center font-mono text-xs text-[#8B949E]">
              FastAPI · LangGraph · React · TypeScript · SQLAlchemy · PostgreSQL / SQLite (local
              demo)
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
