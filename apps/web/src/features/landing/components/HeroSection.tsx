import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import { IncidentPreview } from "./IncidentPreview";

export function HeroSection() {
  return (
    <section id="top" className="border-b border-[#30363D] py-14 sm:py-20">
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
        {/* Left Column */}
        <div className="lg:col-span-6">
          <div className="inline-flex items-center rounded-[4px] border border-[#30363D] bg-[#161B22] px-2.5 py-1 font-mono text-[11px] font-medium tracking-wider text-[#58A6FF]">
            AGENTIC INFRASTRUCTURE OPERATIONS
          </div>

          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[#F0F6FC] sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
            Infrastructure incidents are complex. Recovery shouldn&apos;t be chaotic.
          </h1>

          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#8B949E] sm:text-base">
            ContinuityMesh coordinates specialized AI agents to investigate infrastructure
            incidents, identify root-cause hypotheses, and propose controlled recovery — with human
            approval at every critical step.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              to="/login"
              className="inline-flex h-10 items-center gap-2 rounded-[6px] bg-[#2F81F7] px-4 text-sm font-medium text-white no-underline transition-colors hover:bg-[#4493F8]"
            >
              <span>Explore the platform</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a
              href="#workflow"
              className="inline-flex h-10 items-center rounded-[6px] border border-[#30363D] bg-[#161B22] px-4 text-sm font-medium text-[#F0F6FC] no-underline transition-colors hover:border-[#8B949E]"
            >
              See how it works
            </a>
          </div>

          <p className="mt-5 font-mono text-xs text-[#6E7681]">
            Evidence-backed investigation · Policy-controlled recovery · Verifiable audit trail
          </p>
        </div>

        {/* Right Column: Technical Incident Preview */}
        <div className="lg:col-span-6">
          <IncidentPreview />
        </div>
      </div>
    </section>
  );
}
