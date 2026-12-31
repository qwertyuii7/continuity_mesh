import { CheckCircle2, GitMerge, Search, Shield } from "lucide-react";

import { IceCard } from "./IceCard";

const CAPABILITIES = [
  {
    icon: Search,
    filename: "01_investigate.py",
    title: "Investigate",
    description: "Specialist agents check database, API, and dependency health at the same time.",
    lines: [
      { ln: "1", text: "await parallel([", tone: "muted" },
      { ln: "2", text: "  investigate_db(inc_id),", tone: "light" },
      { ln: "3", text: "  investigate_app(inc_id),", tone: "light" },
      { ln: "4", text: "])", tone: "muted" },
    ],
  },
  {
    icon: GitMerge,
    filename: "02_correlate.json",
    title: "Pinpoint cause",
    description: "Signals are linked to exact evidence IDs so your team sees why it happened.",
    lines: [
      { ln: "1", text: '{ "rank": 1,', tone: "muted" },
      { ln: "2", text: '  "support": "high",', tone: "green" },
      { ln: "3", text: '  "evidence": ["EV-001", "EV-004"]', tone: "light" },
      { ln: "4", text: "}", tone: "muted" },
    ],
  },
  {
    icon: Shield,
    filename: "03_recovery.diff",
    title: "Approve & fix",
    description:
      "Review the exact configuration change, policy checks, and rollback plan before approving.",
    lines: [
      { ln: "1", text: "- retry.strategy: fixed (8)", tone: "red" },
      { ln: "2", text: "+ retry.strategy: exponential (3)", tone: "green" },
      { ln: "3", text: "+ base_delay_ms: 1000", tone: "green" },
      { ln: "4", text: "# policy: ALLOWLIST_PASS", tone: "muted" },
    ],
  },
  {
    icon: CheckCircle2,
    filename: "04_verify.log",
    title: "Verify & audit",
    description:
      "System health is verified against live thresholds and logged in a tamper-evident audit trail.",
    lines: [
      { ln: "1", text: "[OK] db_connections: 72 <= 120", tone: "green" },
      { ln: "2", text: "[OK] p95_latency: 320 <= 500ms", tone: "green" },
      { ln: "3", text: "[OK] incident -> RESOLVED", tone: "green" },
      { ln: "4", text: "[OK] audit_hash: 9f3c...a12b", tone: "muted" },
    ],
  },
];

function toneColor(tone: string) {
  if (tone === "green") return "#3FB950";
  if (tone === "red") return "#F85149";
  if (tone === "light") return "#F0F6FC";
  return "#8B949E";
}

export function SolutionSection() {
  return (
    <section className="border-b border-[#30363D] py-16 sm:py-20">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="max-w-2xl">
          <div className="font-mono text-[11px] font-semibold tracking-wider text-[#8B949E]">
            03 · HOW IT HELPS YOUR TEAM
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#F0F6FC] sm:text-3xl">
            One clear workflow from alert to resolution.
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <IceCard
                key={cap.title}
                className="flex flex-col justify-between bg-[#161B22]"
              >
                {/* macOS Card Window Chrome */}
                <div className="flex items-center justify-between border-b border-[#30363D] bg-[#0D1117] px-3 py-2">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-2 w-2 rounded-full bg-[#FF5F56]" />
                    <span className="h-2 w-2 rounded-full bg-[#FFBD2E]" />
                    <span className="h-2 w-2 rounded-full bg-[#27C93F]" />
                  </div>
                  <span className="font-mono text-[11px] text-[#8B949E]">{cap.filename}</span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-[#F0F6FC]" aria-hidden="true" />
                      <h3 className="text-base font-semibold text-[#F0F6FC]">{cap.title}</h3>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#8B949E]">
                      {cap.description}
                    </p>
                  </div>

                  {/* Line-numbered Code Template */}
                  <div className="mt-4 rounded-[6px] border border-[#30363D] bg-[#0D1117] p-2.5 font-mono text-[11px] leading-5">
                    {cap.lines.map((l) => (
                      <div key={l.ln} className="flex gap-2.5 overflow-hidden">
                        <span className="select-none text-[#6E7681]">{l.ln}</span>
                        <span className="truncate" style={{ color: toneColor(l.tone) }}>
                          {l.text}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </IceCard>
            );
          })}
        </div>
      </div>
    </section>
  );
}
