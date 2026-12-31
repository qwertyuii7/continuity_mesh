import { AlertTriangle, Clock, Layers } from "lucide-react";

const PROBLEMS = [
  {
    icon: Layers,
    file: "signals.fragmented.log",
    title: "Fragmented signals",
    description:
      "Metrics, deployments, logs and dependency failures live in different places.",
  },
  {
    icon: Clock,
    file: "triage.manual.sh",
    title: "Slow investigation",
    description:
      "Teams manually correlate evidence before understanding what actually happened.",
  },
  {
    icon: AlertTriangle,
    file: "recovery.unverified.diff",
    title: "Risky recovery",
    description:
      "Even after identifying a possible cause, recovery requires careful coordination, validation and accountability.",
  },
];

export function ProblemSection() {
  return (
    <section id="platform" className="border-b border-[#30363D] py-16 sm:py-20">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="max-w-2xl">
          <div className="font-mono text-[11px] font-semibold tracking-wider text-[#8B949E]">
            02 · THE PROBLEM
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#F0F6FC] sm:text-3xl">
            Infrastructure failures are rarely isolated.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#8B949E] sm:text-[15px]">
            A single deployment change can trigger cascading failures across services. Engineers
            often investigate fragmented telemetry, correlate unrelated signals manually, and
            coordinate recovery across multiple tools.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {PROBLEMS.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="overflow-hidden rounded-[8px] border border-[#30363D] bg-[#161B22]"
              >
                <div className="flex items-center justify-between border-b border-[#30363D] bg-[#0D1117] px-3.5 py-2">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-2 w-2 rounded-full bg-[#30363D]" />
                    <span className="h-2 w-2 rounded-full bg-[#30363D]" />
                    <span className="h-2 w-2 rounded-full bg-[#30363D]" />
                  </div>
                  <span className="font-mono text-[11px] text-[#6E7681]">{p.file}</span>
                </div>
                <div className="p-5">
                  <Icon className="h-5 w-5 text-[#8B949E]" aria-hidden="true" />
                  <h3 className="mt-3 text-base font-semibold text-[#F0F6FC]">{p.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#8B949E]">{p.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
