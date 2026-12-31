import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
import { useState } from "react";

import { AppShell } from "../../components/layout/AppShell";
import { ContentPanel, InlineError, LoadingSkeleton } from "../../components/ui/Feedback";
import { apiRequest } from "../../lib/api-client";
import type { AuthSessionResponse } from "../../types/api";

interface SettingsResponse {
  workspace: { name: string; slug: string; demo_mode: boolean };
  environments: { id: string; name: string; slug: string; kind: string; is_simulated: boolean }[];
  llm: { mode: string; label: string; model: string; api_key_configured: boolean };
  integrations: { name: string; status: string; mode: string }[];
  confidential_compute: { status: string; label: string; verified: boolean; notes: string };
}

export function SettingsPage({ session }: { session: AuthSessionResponse }) {
  const queryClient = useQueryClient();
  const [confirmReset, setConfirmReset] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["settings"],
    queryFn: () => apiRequest<SettingsResponse>("/settings"),
  });

  const resetMutation = useMutation({
    mutationFn: () =>
      apiRequest("/simulator/reset", {
        method: "POST",
        body: JSON.stringify({ confirm: true }),
      }),
    onSuccess: () => {
      setConfirmReset(false);
      queryClient.invalidateQueries();
    },
  });

  return (
    <AppShell
      session={session}
      breadcrumbs={[{ label: session.organization.slug, to: "/overview" }, { label: "Settings" }]}
      title="Settings"
      description="Workspace configuration, integrations, and simulator status."
    >
      {error && <InlineError message={error.message} onRetry={() => refetch()} />}
      {isLoading && <LoadingSkeleton rows={5} />}

      {data && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <ContentPanel title="Workspace & environments">
              <div className="divide-y text-xs" style={{ borderColor: "var(--border)" }}>
                <div className="flex justify-between px-4 py-3">
                  <span style={{ color: "var(--text-secondary)" }}>Workspace</span>
                  <span className="font-mono" style={{ color: "var(--text-primary)" }}>
                    {data.workspace.name} ({data.workspace.slug})
                  </span>
                </div>
                {data.environments.map((env) => (
                  <div key={env.id} className="flex justify-between px-4 py-3">
                    <span style={{ color: "var(--text-secondary)" }}>{env.name}</span>
                    <span className="font-mono" style={{ color: "var(--warning)" }}>
                      {env.slug} · {env.is_simulated ? "SIMULATED" : "NON-SIMULATED"}
                    </span>
                  </div>
                ))}
              </div>
            </ContentPanel>

            <ContentPanel title="AI reasoning & confidential compute">
              <div className="divide-y text-xs" style={{ borderColor: "var(--border)" }}>
                <div className="flex justify-between px-4 py-3">
                  <span style={{ color: "var(--text-secondary)" }}>Reasoning mode</span>
                  <span className="font-mono font-semibold" style={{ color: "var(--info)" }}>
                    {data.llm.label} ({data.llm.model})
                  </span>
                </div>
                <div className="px-4 py-3 space-y-1">
                  <div className="flex justify-between">
                    <span style={{ color: "var(--text-secondary)" }}>Confidential compute (TEE)</span>
                    <span className="font-mono font-semibold" style={{ color: "var(--text-muted)" }}>
                      {data.confidential_compute.label}
                    </span>
                  </div>
                  <p style={{ color: "var(--text-muted)" }}>{data.confidential_compute.notes}</p>
                </div>
              </div>
            </ContentPanel>
          </div>

          <ContentPanel title="External integrations">
            <div className="divide-y text-xs" style={{ borderColor: "var(--border)" }}>
              {data.integrations.map((intg) => (
                <div key={intg.name} className="flex items-center justify-between px-4 py-3">
                  <span style={{ color: "var(--text-primary)" }}>{intg.name}</span>
                  <span className="font-mono" style={{ color: "var(--text-muted)" }}>
                    {intg.status} · {intg.mode}
                  </span>
                </div>
              ))}
            </div>
          </ContentPanel>

          <ContentPanel
            title="Demo simulator reset"
            subtitle="Restore all simulated services to healthy baseline and close open demo incidents."
          >
            <div className="p-4">
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex h-9 items-center gap-2 rounded-[6px] border px-3.5 text-xs font-medium"
                  style={{
                    backgroundColor: "var(--surface-raised)",
                    borderColor: "var(--border)",
                    color: "var(--text-primary)",
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset demo environment
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs" style={{ color: "var(--warning)" }}>
                    Confirm resetting simulated services to healthy baseline?
                  </span>
                  <button
                    type="button"
                    onClick={() => resetMutation.mutate()}
                    disabled={resetMutation.isPending}
                    className="h-8 rounded-[6px] px-3 text-xs font-medium text-white"
                    style={{ backgroundColor: "var(--danger)" }}
                  >
                    {resetMutation.isPending ? "Resetting..." : "Confirm reset"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="h-8 rounded-[6px] border px-3 text-xs"
                    style={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--border)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </ContentPanel>
        </div>
      )}
    </AppShell>
  );
}
