import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { AppShell } from "../../components/layout/AppShell";
import { StatusBadge } from "../../components/ui/Badges";
import { ContentPanel, InlineError, LoadingSkeleton } from "../../components/ui/Feedback";
import { apiRequest } from "../../lib/api-client";
import { formatRelativeTime } from "../../lib/formatters";
import type { AuthSessionResponse, ServiceItem } from "../../types/api";

export function ServicesPage({ session }: { session: AuthSessionResponse }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["services"],
    queryFn: () => apiRequest<{ items: ServiceItem[] }>("/services"),
  });

  const selected = data?.items.find((s) => s.id === selectedId) ?? data?.items[0] ?? null;

  return (
    <AppShell
      session={session}
      breadcrumbs={[{ label: session.organization.slug, to: "/overview" }, { label: "Services" }]}
      title="Services"
      description="Monitor connected infrastructure components."
    >
      {error && <InlineError message={error.message} onRetry={() => refetch()} />}
      {isLoading && <LoadingSkeleton rows={4} />}

      {data && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <ContentPanel title="Service inventory">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr
                      className="border-b text-xs"
                      style={{
                        backgroundColor: "var(--surface-raised)",
                        borderColor: "var(--border)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      <th className="px-4 py-2.5 font-medium">Service</th>
                      <th className="px-4 py-2.5 font-medium">Type</th>
                      <th className="px-4 py-2.5 font-medium">Health</th>
                      <th className="px-4 py-2.5 font-medium">Dependencies</th>
                      <th className="px-4 py-2.5 font-medium">Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: "var(--border)" }}>
                    {data.items.map((svc) => (
                      <tr
                        key={svc.id}
                        onClick={() => setSelectedId(svc.id)}
                        className="cursor-pointer hover:bg-[var(--surface-raised)]"
                        style={{
                          borderColor: "var(--border)",
                          backgroundColor:
                            selected?.id === svc.id ? "var(--surface-raised)" : "transparent",
                        }}
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium" style={{ color: "var(--text-primary)" }}>
                            {svc.display_name}
                          </div>
                          <div className="font-mono text-xs" style={{ color: "var(--text-secondary)" }}>
                            {svc.service_key}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--text-secondary)" }}>
                          {svc.service_type}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={svc.health_status} />
                        </td>
                        <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--text-secondary)" }}>
                          {svc.dependencies?.length ? svc.dependencies.join(", ") : "none"}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                          {formatRelativeTime(svc.updated_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ContentPanel>
          </div>

          <div>
            {selected && (
              <ContentPanel
                title={selected.display_name}
                subtitle={`Key: ${selected.service_key} · Owner: ${selected.owner_name ?? "platform"}`}
              >
                <div className="space-y-3 p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span style={{ color: "var(--text-secondary)" }}>Health status</span>
                    <StatusBadge status={selected.health_status} />
                  </div>
                  <div className="border-t pt-3" style={{ borderColor: "var(--border)" }}>
                    <div
                      className="mb-2 text-xs font-semibold uppercase tracking-wider"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Current simulator telemetry
                    </div>
                    <dl className="space-y-1.5">
                      {Object.entries(selected.metadata).map(([k, v]) => (
                        <div key={k} className="flex items-center justify-between text-xs">
                          <dt className="font-mono" style={{ color: "var(--text-secondary)" }}>
                            {k}
                          </dt>
                          <dd className="font-mono font-medium" style={{ color: "var(--text-primary)" }}>
                            {String(v)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>
              </ContentPanel>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
