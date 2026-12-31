import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import { IncidentPreview } from "./IncidentPreview";

export function HeroSection() {
  return (
    <section id="top" className="border-b border-[#30363D] py-14 sm:py-20">
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
        {/* Left Column */}
        <div className="lg:col-span-6">
          <h1 className="text-3xl font-semibold tracking-tight text-[#F0F6FC] sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
            Resolve outages faster—with AI that shows its proof and waits for your approval.
          </h1>

          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#8B949E] sm:text-base">
            When a service slows down, ContinuityMesh investigates your databases, APIs, and
            dependencies in parallel, pinpoints the root cause with verifiable evidence, and
            prepares a safe recovery plan for your team to review before anything changes.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              to="/login"
              className="inline-flex h-10 items-center gap-2 rounded-[6px] bg-[#F0F6FC] px-4 text-sm font-semibold text-[#0D1117] no-underline transition-colors hover:bg-[#FFFFFF]"
            >
              <span>Try the interactive demo</span>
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
            Faster root cause · Human-approved fixes · Complete audit trail
          </p>
        </div>

        {/* Right Column: macOS + GitHub Coding Incident Preview */}
        <div className="lg:col-span-6">
          <IncidentPreview />
        </div>
      </div>
    </section>
  );
}
