import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { ContinuityMeshLogo } from "../../components/layout/AppShell";
import { InlineError } from "../../components/ui/Feedback";
import { apiRequest } from "../../lib/api-client";
import type { AuthSessionResponse } from "../../types/api";

export function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const demoMutation = useMutation({
    mutationFn: () =>
      apiRequest<AuthSessionResponse>("/auth/demo-session", {
        method: "POST",
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(["auth", "me"], data);
      navigate("/overview");
    },
  });

  return (
    <div
      className="flex min-h-screen items-center justify-center px-4"
      style={{ backgroundColor: "var(--canvas)" }}
    >
      <div
        className="w-full max-w-md rounded-[8px] border p-6"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex items-center gap-2.5">
          <ContinuityMeshLogo />
          <span className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
            ContinuityMesh
          </span>
        </div>

        <h1 className="mt-5 text-xl font-semibold" style={{ color: "var(--text-primary)" }}>
          Infrastructure incidents. Investigated together.
        </h1>
        <p className="mt-2 text-sm" style={{ color: "var(--text-secondary)" }}>
          Enter the seeded <span className="font-mono">acme-ops</span> workspace to replay the
          checkout incident, observe multi-agent investigation, review the configuration diff, and
          execute recovery in the simulator.
        </p>

        {demoMutation.error && (
          <div className="mt-4">
            <InlineError message={demoMutation.error.message} />
          </div>
        )}

        <button
          type="button"
          onClick={() => demoMutation.mutate()}
          disabled={demoMutation.isPending}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-[6px] px-4 py-2.5 text-sm font-medium text-white transition-opacity disabled:opacity-60"
          style={{ backgroundColor: "var(--accent)" }}
        >
          <span>
            {demoMutation.isPending
              ? "Starting demo workspace..."
              : "Continue with demo workspace"}
          </span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>

        <div
          className="mt-5 flex items-start gap-2 rounded-[6px] border p-3 text-xs"
          style={{
            backgroundColor: "var(--canvas)",
            borderColor: "var(--border)",
            color: "var(--text-secondary)",
          }}
        >
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--warning)" }} />
          <div>
            <div className="font-medium" style={{ color: "var(--text-primary)" }}>
              Simulated environment only
            </div>
            <div className="mt-0.5">
              All telemetry, services, and recovery actions run in a deterministic local simulator.
              No production credentials or cloud accounts are connected.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
