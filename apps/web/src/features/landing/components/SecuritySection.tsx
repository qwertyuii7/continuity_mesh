import { FileClock, Lock, ShieldCheck, Terminal } from "lucide-react";

const PRINCIPLES = [
  {
    icon: Lock,
    rule: "POLICY_01 · HUMAN_GATE",
    title: "Human approval first",
    description:
      "AI never makes silent production changes. Every proposed fix pauses for an engineer or lead to review and approve.",
  },
  {
    icon: ShieldCheck,
    rule: "POLICY_02 · ALLOWLIST",
    title: "Strict policy guardrails",
    description:
      "Every action is checked against deterministic safety rules—blocking arbitrary commands, scripts, or unapproved targets.",
  },
  {
    icon: Terminal,
    rule: "POLICY_03 · SIMULATED_ONLY",
    title: "Safe simulation before rollout",
    description:
      "The current demonstration executes only allowlisted actions inside an isolated simulator, never touching live customer systems.",
  },
  {
    icon: FileClock,
    rule: "POLICY_04 · HASH_CHAIN",
    title: "Compliance-ready audit trail",
    description:
      "Every investigation step, approval decision, and recovery action is recorded in a tamper-evident hash chain.",
  },
];

export function SecuritySection() {
  return (
    <section id="security" className="border-b border-[#30363D] py-16 sm:py-20">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="max-w-2xl">
          <div className="font-mono text-[11px] font-semibold tracking-wider text-[#8B949E]">
            05 · SECURITY &amp; GOVERNANCE
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#F0F6FC] sm:text-3xl">
            AI speed with enterprise guardrails.
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {PRINCIPLES.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="overflow-hidden rounded-[8px] border border-[#30363D] bg-[#161B22]"
              >
                <div className="flex items-center justify-between border-b border-[#30363D] bg-[#0D1117] px-4 py-2 font-mono text-[11px] text-[#6E7681]">
                  <span>{p.rule}</span>
                  <span className="text-[#3FB950]">ENFORCED</span>
                </div>
                <div className="p-5">
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-[#F0F6FC]" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-[#F0F6FC]">{p.title}</h3>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#8B949E]">{p.description}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Planned TEE note */}
        <div className="mt-6 rounded-[8px] border border-[#30363D] bg-[#161B22] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold text-[#D29922]">
              CONFIDENTIAL COMPUTE / TEE — PLANNED
            </span>
            <span className="font-mono text-[11px] text-[#6E7681]">
              INTERFACE DEFINED · NOT ACTIVE IN MVP
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#8B949E]">
            Confidential computing with remote attestation and key-release policies is a planned
            future capability for privacy-preserving cross-organization analysis, not an active
            verified feature in the v0.1 demonstration.
          </p>
        </div>
      </div>
    </section>
  );
}
