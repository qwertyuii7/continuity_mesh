import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

export function FinalCTA() {
  return (
    <section className="border-b border-[#30363D] py-16 sm:py-20">
      <div className="mx-auto max-w-[1280px] px-4 text-center sm:px-6">
        <h2 className="text-2xl font-semibold tracking-tight text-[#F0F6FC] sm:text-3xl">
          Make incident recovery a coordinated process.
        </h2>
        <p className="mt-3 text-sm text-[#8B949E] sm:text-base">
          Investigate with evidence. Recover with control. Verify every outcome.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/login"
            className="inline-flex h-10 items-center gap-2 rounded-[6px] bg-[#F0F6FC] px-5 text-sm font-semibold text-[#0D1117] no-underline transition-colors hover:bg-[#FFFFFF]"
          >
            <span>Launch ContinuityMesh Demo</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <a
            href="#architecture"
            className="inline-flex h-10 items-center rounded-[6px] border border-[#30363D] bg-[#161B22] px-4 text-sm font-medium text-[#F0F6FC] no-underline transition-colors hover:border-[#8B949E]"
          >
            Explore the architecture
          </a>
        </div>
      </div>
    </section>
  );
}
