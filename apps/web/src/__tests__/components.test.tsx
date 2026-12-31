import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { SeverityBadge, StatusBadge } from "../components/ui/Badges";
import { DiffViewer } from "../components/ui/DiffViewer";
import { ApprovalDetailPage } from "../features/approvals/ApprovalDetailPage";
import { IncidentsListPage } from "../features/incidents/IncidentsListPage";
import { LandingPage } from "../features/landing/LandingPage";
import { handleStaticDemoFallback } from "../lib/demo-fallback";
import type { AuthSessionResponse } from "../types/api";

const MOCK_SESSION: AuthSessionResponse = {
  user: {
    id: "u1",
    email: "alex.rivera@acme-ops.demo",
    display_name: "Alex Rivera",
    is_demo: true,
    role: "owner",
  },
  organization: {
    id: "o1",
    name: "Acme Cloud Services",
    slug: "acme-ops",
  },
};

function renderWithProviders(ui: React.ReactElement, initialRoute = "/") {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialRoute]}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe("ContinuityMesh UI components", () => {
  it("renders DiffViewer with removed and added retry policy lines", () => {
    render(
      <DiffViewer
        fileLabel="checkout-api"
        beforeConfig={{ strategy: "fixed", max_attempts: 8, base_delay_ms: 100 }}
        afterConfig={{ strategy: "exponential", max_attempts: 3, base_delay_ms: 1000 }}
      />
    );
    expect(screen.getByLabelText("Removed retry.strategy: fixed")).toBeInTheDocument();
    expect(screen.getByLabelText("Added retry.strategy: exponential")).toBeInTheDocument();
    expect(screen.getByLabelText("Added retry.max_attempts: 3")).toBeInTheDocument();
  });

  it("renders StatusBadge and SeverityBadge with accessible text", () => {
    render(
      <div>
        <StatusBadge status="awaiting_approval" />
        <SeverityBadge severity="P1" />
      </div>
    );
    expect(screen.getByText("Awaiting approval")).toBeInTheDocument();
    expect(screen.getByText("P1")).toBeInTheDocument();
  });

  it("renders IncidentsListPage with fetched incidents", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          items: [
            {
              id: "inc-1",
              incident_key: "INC-0042",
              title: "Checkout API latency rising after retry-policy deployment",
              severity: "P1",
              status: "open",
              started_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              affected_services: ["checkout-api", "orders-db"],
            },
          ],
          counts: { open: 1, closed: 0, all: 1 },
          page: 1,
          page_size: 25,
          total: 1,
        }),
      })
    );

    renderWithProviders(<IncidentsListPage session={MOCK_SESSION} />, "/incidents");
    expect(
      await screen.findByText("Checkout API latency rising after retry-policy deployment")
    ).toBeInTheDocument();
    expect(screen.getByText("#INC-0042")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("renders ApprovalDetailPage with diff, policy checks, and Approve button", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          plan: {
            id: "plan-1",
            plan_key: "REC-0018",
            title: "Restore exponential retry policy for checkout-api",
            summary: "Roll back fixed retries to exponential backoff.",
            status: "awaiting_approval",
            risk_level: "low",
            action_key: "SIMULATOR_SET_RETRY_POLICY",
            target_service: {
              id: "svc-1",
              service_key: "checkout-api",
              display_name: "Checkout API",
            },
            environment: { id: "env-1", name: "Storefront Platform", is_simulated: true },
            incident: {
              id: "inc-1",
              incident_key: "INC-0042",
              title: "Checkout latency",
              status: "awaiting_approval",
            },
            workflow_run_id: "wf-1",
            before_config: { strategy: "fixed", max_attempts: 8, base_delay_ms: 100 },
            after_config: { strategy: "exponential", max_attempts: 3, base_delay_ms: 1000 },
            expected_outcome: ["orders-db active connections drop below 120"],
            risk_assessment: { risks: ["Longer retry backoff"] },
            rollback_config: { strategy: "fixed", max_attempts: 8, base_delay_ms: 100 },
            verification_rules: [],
            policy_results: [
              {
                rule_id: "ACTION_ALLOWLIST",
                name: "Allowlisted action",
                passed: true,
                severity: "info",
                message: "Allowed",
              },
            ],
            plan_hash: "abcdef1234567890",
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          approvals: [],
          executions: [],
        }),
      })
    );

    renderWithProviders(
      <Routes>
        <Route path="/approvals/:planId" element={<ApprovalDetailPage session={MOCK_SESSION} />} />
      </Routes>,
      "/approvals/plan-1"
    );

    expect(
      await screen.findByText("Restore exponential retry policy for checkout-api")
    ).toBeInTheDocument();
    expect(screen.getByText("ACTION_ALLOWLIST")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Approve plan/i })).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("renders LandingPage with hero, workflow pipeline, and /login CTA", () => {
    renderWithProviders(<LandingPage />, "/");
    expect(
      screen.getByText("Resolve outages faster—with AI that shows its proof and waits for your approval.")
    ).toBeInTheDocument();
    expect(screen.getByText("INC-2048")).toBeInTheDocument();
    expect(screen.getByText("06 · HUMAN APPROVAL GATE")).toBeInTheDocument();
    expect(screen.getByText("CONFIDENTIAL COMPUTE / TEE — PLANNED")).toBeInTheDocument();
    const demoLinks = screen.getAllByRole("link", { name: /Launch Demo|Try the interactive demo|Launch ContinuityMesh Demo/i });
    expect(demoLinks.length).toBeGreaterThanOrEqual(3);
    expect(demoLinks[0]).toHaveAttribute("href", "/login");
  });

  it("executes full static demo fallback lifecycle without errors", () => {
    const sess = handleStaticDemoFallback("/auth/demo-session", { method: "POST" }) as {
      user: { display_name: string };
    };
    expect(sess.user.display_name).toBe("Alex Rivera");

    const rep = handleStaticDemoFallback("/simulator/replay", { method: "POST" }) as {
      incident_id: string;
    };
    expect(rep.incident_id).toBeTruthy();

    handleStaticDemoFallback(`/incidents/${rep.incident_id}/investigations`, { method: "POST" });
    const detail = handleStaticDemoFallback(`/incidents/${rep.incident_id}`) as {
      incident: { status: string };
      recovery_plans: { id: string }[];
    };
    expect(detail.incident.status).toBe("awaiting_approval");
    const pid = detail.recovery_plans[0].id;

    handleStaticDemoFallback(`/recovery-plans/${pid}/approve`, { method: "POST" });
    const exec = handleStaticDemoFallback(`/recovery-plans/${pid}/execute`, { method: "POST" }) as {
      status: string;
    };
    expect(exec.status).toBe("verified");

    const chain = handleStaticDemoFallback("/audit/verify-chain") as { valid: boolean };
    expect(chain.valid).toBe(true);
  });
});
