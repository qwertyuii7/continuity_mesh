import { Github } from "lucide-react";

import { ContinuityMeshLogo } from "../../../components/layout/AppShell";

const GITHUB_REPO_URL = "https://github.com/qwertyuii7/continuity_mesh";

export function LandingFooter() {
  return (
    <footer className="bg-[#0D1117] py-10">
      <div className="mx-auto flex max-w-[1280px] flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
        <div>
          <div className="flex items-center gap-2">
            <ContinuityMeshLogo />
            <span className="text-sm font-semibold text-[#F0F6FC]">ContinuityMesh</span>
          </div>
          <p className="mt-2 text-xs text-[#8B949E]">
            Built for reliable infrastructure operations. Current demonstration uses simulated
            infrastructure only.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-[#8B949E]">
          <a href="#platform" className="no-underline hover:text-[#F0F6FC]">
            Platform
          </a>
          <a href="#workflow" className="no-underline hover:text-[#F0F6FC]">
            Workflow
          </a>
          <a href="#architecture" className="no-underline hover:text-[#F0F6FC]">
            Architecture
          </a>
          <a href="#security" className="no-underline hover:text-[#F0F6FC]">
            Security
          </a>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 no-underline hover:text-[#F0F6FC]"
          >
            <Github className="h-3.5 w-3.5" aria-hidden="true" />
            <span>GitHub</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
