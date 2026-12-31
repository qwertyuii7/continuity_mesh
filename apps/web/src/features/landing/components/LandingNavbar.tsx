import { ArrowRight, Github, Menu, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

const GITHUB_REPO_URL = "https://github.com/qwertyuii7/continuity_mesh";

const NAV_LINKS = [
  { label: "Platform", href: "#platform" },
  { label: "Workflow", href: "#workflow" },
  { label: "Architecture", href: "#architecture" },
  { label: "Security", href: "#security" },
];

function MonochromeMeshMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" stroke="#8B949E" strokeWidth="1.75" />
      <circle cx="8" cy="8" r="1.8" fill="#F0F6FC" />
      <circle cx="16" cy="8" r="1.8" fill="#3FB950" />
      <circle cx="12" cy="16" r="1.8" fill="#F0F6FC" />
      <path
        d="M9.5 9.2L11.2 14.3M14.5 9.2L12.8 14.3M10 8H14"
        stroke="#6E7681"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function LandingNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-sm"
      style={{
        backgroundColor: "rgba(13, 17, 23, 0.94)",
        borderColor: "#30363D",
      }}
    >
      <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between px-4 sm:px-6">
        {/* Left: Brand */}
        <a href="#top" className="flex items-center gap-2.5 no-underline">
          <MonochromeMeshMark />
          <span className="text-sm font-semibold tracking-tight text-[#F0F6FC]">
            ContinuityMesh
          </span>
        </a>

        {/* Center: Section Links */}
        <nav aria-label="Landing navigation" className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-[13px] font-medium text-[#8B949E] no-underline transition-colors hover:text-[#F0F6FC]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right: Docs, GitHub, Launch Demo */}
        <div className="hidden items-center gap-3 md:flex">
          <a
            href="#workflow"
            className="text-[13px] font-medium text-[#8B949E] no-underline transition-colors hover:text-[#F0F6FC]"
          >
            Documentation
          </a>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="ContinuityMesh GitHub repository"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#30363D] bg-[#161B22] text-[#8B949E] transition-colors hover:border-[#8B949E] hover:text-[#F0F6FC]"
          >
            <Github className="h-4 w-4" aria-hidden="true" />
          </a>
          <Link
            to="/login"
            className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-[#F0F6FC] px-3 text-[13px] font-semibold text-[#0D1117] no-underline transition-colors hover:bg-[#FFFFFF]"
          >
            <span>Launch Demo</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#30363D] text-[#8B949E] md:hidden"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-[#30363D] bg-[#0D1117] px-4 py-3 md:hidden">
          <nav className="flex flex-col space-y-2">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-[6px] px-2 py-1.5 text-sm text-[#8B949E] no-underline hover:bg-[#161B22] hover:text-[#F0F6FC]"
              >
                {item.label}
              </a>
            ))}
            <div className="flex items-center gap-2 border-t border-[#30363D] pt-2">
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#30363D] bg-[#161B22] px-3 text-xs text-[#F0F6FC] no-underline"
              >
                <Github className="h-4 w-4" aria-hidden="true" />
                <span>GitHub</span>
              </a>
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[6px] bg-[#F0F6FC] px-3 text-xs font-semibold text-[#0D1117] no-underline"
              >
                <span>Launch Demo</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
