import { AlertTriangle, Clock, Layers } from "lucide-react";

import { IceCard } from "./IceCard";

const PROBLEMS = [
  {
    icon: Layers,
    file: "signals.fragmented.log",
    title: "Scattered alerts",
    description:
      "Metrics, logs, and recent deployments live in separate tools, forcing teams to piece the story together manually.",
  },
  {
    icon: Clock,
    file: "triage.manual.sh",
    title: "Slow triage",
    description:
      "Senior engineers lose critical minutes hunting for what changed while customers experience timeouts and errors.",
  },
  {
    icon: AlertTriangle,
    file: "recovery.unverified.diff",
    title: "Risky fixes",
    description:
      "Rushing a fix without policy checks or a clear rollback plan can turn a minor slowdown into a major outage.",
  },
];

export function ProblemSection() {
  return (
    <section id="platform" className="border-b border-[#30363D] py-16 sm:py-20">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="max-w-2xl">
          <div className="font-mono text-[11px] font-semibold tracking-wider text-[#8B949E]">
            02 · WHY IT MATTERS
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#F0F6FC] sm:text-3xl">
            Downtime is expensive because teams spend hours guessing.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#8B949E] sm:text-[15px]">
            A single configuration change can trigger cascading failures across your stack. Instead
            of manual guesswork across dashboards, ContinuityMesh gives your team one structured
            place to investigate, review, and recover.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {PROBLEMS.map((p) => {
            const Icon = p.icon;
            return (
              <IceCard key={p.title} className="bg-[#161B22]">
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
              </IceCard>
            );
          })}
        </div>
      </div>
    </section>
  );
}
