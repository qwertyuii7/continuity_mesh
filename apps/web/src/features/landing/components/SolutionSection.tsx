import { CheckCircle2, GitMerge, Search, Shield } from "lucide-react";

const CAPABILITIES = [
  {
    icon: Search,
    title: "Investigate",
    description: "Specialized agents examine infrastructure signals in parallel.",
    snippet: "db_agent + app_agent + dep_agent -> superstep",
  },
  {
    icon: GitMerge,
    title: "Correlate",
    description: "Evidence is connected into traceable root-cause hypotheses.",
    snippet: 'hypothesis[1].evidence_ids = ["EV-001", "EV-004"]',
  },
  {
    icon: Shield,
    title: "Recover",
    description:
      "The system proposes controlled recovery actions with deterministic policy checks.",
    snippet: "policy.allowlist == SIMULATOR_SET_RETRY_POLICY",
  },
  {
    icon: CheckCircle2,
    title: "Verify",
    description:
      "Execution results are checked, and every important action is recorded in an audit trail.",
    snippet: "verify(db<=120, p95<=500ms) -> RESOLVED",
  },
];

export function SolutionSection() {
  return (
    <section className="border-b border-[#30363D] py-16 sm:py-20">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="max-w-2xl">
          <div className="font-mono text-[11px] font-semibold tracking-wider text-[#58A6FF]">
            THE PLATFORM
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#F0F6FC] sm:text-3xl">
            One coordinated incident lifecycle.
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                className="flex flex-col justify-between rounded-[6px] border border-[#30363D] bg-[#161B22] p-5"
              >
                <div>
                  <Icon className="h-5 w-5 text-[#58A6FF]" aria-hidden="true" />
                  <h3 className="mt-3 text-base font-semibold text-[#F0F6FC]">{cap.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#8B949E]">
                    {cap.description}
                  </p>
                </div>
                <div className="mt-4 rounded-[4px] border border-[#30363D] bg-[#0D1117] px-2.5 py-1.5 font-mono text-[11px] text-[#8B949E]">
                  {cap.snippet}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
