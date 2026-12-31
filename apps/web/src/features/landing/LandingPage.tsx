import "./landing.css";

import { ArchitectureDiagram } from "./components/ArchitectureDiagram";
import { FinalCTA } from "./components/FinalCTA";
import { HeroSection } from "./components/HeroSection";
import { LandingFooter } from "./components/LandingFooter";
import { LandingNavbar } from "./components/LandingNavbar";
import { MetricsComparison } from "./components/MetricsComparison";
import { ProblemSection } from "./components/ProblemSection";
import { SecuritySection } from "./components/SecuritySection";
import { SolutionSection } from "./components/SolutionSection";
import { WorkflowPipeline } from "./components/WorkflowPipeline";

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0D1117] text-[#F0F6FC]">
      <LandingNavbar />
      <main>
        <HeroSection />
        <WorkflowPipeline />
        <ProblemSection />
        <SolutionSection />
        <ArchitectureDiagram />
        <SecuritySection />
        <MetricsComparison />
        <FinalCTA />
      </main>
      <LandingFooter />
    </div>
  );
}
