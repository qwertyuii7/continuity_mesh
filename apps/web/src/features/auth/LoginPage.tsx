import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { ContinuityMeshLogo } from "../../components/layout/AppShell";
import { StarfieldCanvas } from "../../components/layout/StarfieldCanvas";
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
      className="relative flex min-h-screen items-center justify-center px-4"
      style={{ backgroundColor: "var(--canvas)" }}
    >
      <StarfieldCanvas />
      <div
        className="relative z-10 w-full max-w-md rounded-[8px] border p-6"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border)",
        }}
      >
        <Link
          to="/"
          className="mb-4 inline-flex items-center gap-1.5 text-xs no-underline hover:underline"
          style={{ color: "var(--text-secondary)" }}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to home</span>
        </Link>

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
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-[6px] px-4 py-2.5 text-sm font-semibold transition-opacity disabled:opacity-60"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-fg)" }}
        >
          <span>
            {demoMutation.isPending
              ? "Starting demo workspace..."
              : "Continue with demo workspace"}
          </span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
