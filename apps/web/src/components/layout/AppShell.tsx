import type { ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertCircle,
  Bell,
  Bot,
  CheckSquare,
  FileClock,
  Home,
  LogOut,
  Menu,
  Moon,
  Search,
  Server,
  Settings,
  Sun,
  X,
} from "lucide-react";
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";

import { apiRequest } from "../../lib/api-client";
import type { AuthSessionResponse } from "../../types/api";
import { CommandPalette } from "./CommandPalette";
import { StarfieldCanvas } from "./StarfieldCanvas";

const NAV_GROUPS = [
  {
    label: "WORKSPACE",
    items: [
      { to: "/overview", label: "Overview", icon: Activity },
      { to: "/incidents", label: "Incidents", icon: AlertCircle },
      { to: "/services", label: "Services", icon: Server },
    ],
  },
  {
    label: "AUTOMATION",
    items: [
      { to: "/agents", label: "Agents", icon: Bot },
      { to: "/approvals", label: "Approvals", icon: CheckSquare },
    ],
  },
  {
    label: "ACTIVITY",
    items: [{ to: "/audit", label: "Audit log", icon: FileClock }],
  },
  {
    label: "CONFIGURATION",
    items: [{ to: "/settings", label: "Settings", icon: Settings }],
  },
];

export function ContinuityMeshLogo() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="2"
        y="2"
        width="20"
        height="20"
        rx="5"
        stroke="var(--text-secondary)"
        strokeWidth="1.75"
      />
      <circle cx="8" cy="8" r="1.8" fill="var(--text-primary)" />
      <circle cx="16" cy="8" r="1.8" fill="var(--success)" />
      <circle cx="12" cy="16" r="1.8" fill="var(--text-primary)" />
      <path
        d="M9.5 9.2L11.2 14.3M14.5 9.2L12.8 14.3M10 8H14"
        stroke="var(--text-secondary)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AppShell({
  session,
  breadcrumbs,
  title,
  description,
  primaryAction,
  children,
}: {
  session: AuthSessionResponse;
  breadcrumbs: { label: string; to?: string }[];
  title: string;
  description?: string;
  primaryAction?: ReactNode;
  children: ReactNode;
}) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">(
    () => (document.documentElement.getAttribute("data-theme") as "dark" | "light") || "dark"
  );
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const logoutMutation = useMutation({
    mutationFn: () => apiRequest("/auth/logout", { method: "POST" }),
    onSuccess: () => {
      queryClient.clear();
      navigate("/login");
    },
  });

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    setTheme(next);
  };

  return (
    <div className="relative flex min-h-screen flex-col" style={{ backgroundColor: "var(--canvas)" }}>
      <StarfieldCanvas />
      {/* Top Bar (56px) */}
      <header
        className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b px-4"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="rounded-[6px] p-1.5 lg:hidden"
            aria-label="Toggle navigation menu"
            style={{ color: "var(--text-secondary)" }}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link to="/" title="Back to landing page" className="flex items-center gap-2 no-underline">
            <ContinuityMeshLogo />
            <span className="text-sm font-semibold tracking-tight" style={{ color: "var(--text-primary)" }}>
              ContinuityMesh
            </span>
          </Link>

          <span className="hidden sm:inline text-xs" style={{ color: "var(--text-muted)" }}>
            /
          </span>

          <span
            className="hidden sm:inline-flex items-center rounded-[6px] border px-2 py-0.5 font-mono text-xs"
            style={{
              backgroundColor: "var(--canvas)",
              borderColor: "var(--border)",
              color: "var(--text-primary)",
            }}
          >
            {session.organization.slug}
          </span>

          <span
            className="hidden md:inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[11px]"
            style={{
              backgroundColor: "var(--warning-subtle)",
              borderColor: "rgba(210,153,34,0.35)",
              color: "var(--warning)",
            }}
          >
            storefront-platform · SIMULATED
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/"
            title="Back to landing page"
            aria-label="Back to landing page"
            className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border px-2 text-xs no-underline"
            style={{
              backgroundColor: "var(--canvas)",
              borderColor: "var(--border)",
              color: "var(--text-secondary)",
            }}
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Home</span>
          </Link>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="flex h-8 items-center gap-2 rounded-[6px] border px-2.5 text-xs"
            style={{
              backgroundColor: "var(--canvas)",
              borderColor: "var(--border)",
              color: "var(--text-secondary)",
            }}
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Search or jump to...</span>
            <kbd
              className="hidden md:inline rounded border px-1 py-0.5 font-mono text-[10px]"
              style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
            >
              Ctrl K
            </kbd>
          </button>

          <Link
            to="/approvals"
            className="rounded-[6px] border p-1.5"
            aria-label="Pending approvals"
            style={{
              backgroundColor: "var(--canvas)",
              borderColor: "var(--border)",
              color: "var(--text-secondary)",
            }}
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-[6px] border p-1.5"
            aria-label="Toggle color theme"
            style={{
              backgroundColor: "var(--canvas)",
              borderColor: "var(--border)",
              color: "var(--text-secondary)",
            }}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <div
            className="hidden sm:flex items-center gap-2 rounded-[6px] border px-2.5 py-1 text-xs"
            style={{
              backgroundColor: "var(--canvas)",
              borderColor: "var(--border)",
            }}
          >
            <span
              className="flex h-5 w-5 items-center justify-center rounded-full font-mono text-[11px] font-semibold"
              style={{ backgroundColor: "var(--accent-subtle)", color: "var(--info)" }}
            >
              AR
            </span>
            <span style={{ color: "var(--text-primary)" }}>{session.user.display_name}</span>
          </div>

          <button
            type="button"
            onClick={() => logoutMutation.mutate()}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-[6px] border p-1.5"
            style={{
              backgroundColor: "var(--canvas)",
              borderColor: "var(--border)",
              color: "var(--text-secondary)",
            }}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Left Sidebar (240px) */}
        <aside
          className={`${
            mobileMenuOpen ? "fixed inset-y-14 left-0 z-40 block" : "hidden"
          } w-60 shrink-0 border-r p-3 lg:static lg:block`}
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <nav aria-label="Main navigation" className="space-y-5">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                <div
                  className="px-2.5 pb-1.5 text-[11px] font-semibold tracking-wider"
                  style={{ color: "var(--text-muted)" }}
                >
                  {group.label}
                </div>
                <ul className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.to}>
                        <NavLink
                          to={item.to}
                          onClick={() => setMobileMenuOpen(false)}
                          className={({ isActive }) =>
                            `flex items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-sm font-medium no-underline transition-colors ${
                              isActive ? "border-l-2" : ""
                            }`
                          }
                          style={({ isActive }) => ({
                            backgroundColor: isActive ? "var(--accent-subtle)" : "transparent",
                            borderColor: isActive ? "var(--accent)" : "transparent",
                            color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
                          })}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{item.label}</span>
                        </NavLink>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 px-3 py-4 sm:px-4 md:px-6 md:py-6">
          <div className="mx-auto max-w-[1440px]">
            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1.5 text-xs">
              {breadcrumbs.map((bc, idx) => (
                <span key={bc.label} className="flex items-center gap-1.5">
                  {idx > 0 && <span style={{ color: "var(--text-muted)" }}>/</span>}
                  {bc.to ? (
                    <Link
                      to={bc.to}
                      className="no-underline hover:underline"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {bc.label}
                    </Link>
                  ) : (
                    <span style={{ color: "var(--text-primary)" }}>{bc.label}</span>
                  )}
                </span>
              ))}
            </nav>

            {/* Page Header */}
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h1
                  className="text-xl font-semibold tracking-tight sm:text-2xl"
                  style={{ color: "var(--text-primary)" }}
                >
                  {title}
                </h1>
                {description && (
                  <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
                    {description}
                  </p>
                )}
              </div>
              {primaryAction && <div className="shrink-0">{primaryAction}</div>}
            </div>

            {children}
          </div>
        </main>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}
