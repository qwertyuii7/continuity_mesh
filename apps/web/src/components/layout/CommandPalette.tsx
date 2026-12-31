import * as Dialog from "@radix-ui/react-dialog";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertCircle,
  Bot,
  CheckSquare,
  FileClock,
  Search,
  Server,
  Settings,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { apiRequest } from "../../lib/api-client";
import type { IncidentListResponse } from "../../types/api";

const NAV_COMMANDS = [
  { label: "Go to Overview", path: "/overview", icon: Activity },
  { label: "Go to Incidents", path: "/incidents", icon: AlertCircle },
  { label: "Go to Services", path: "/services", icon: Server },
  { label: "Go to Agents", path: "/agents", icon: Bot },
  { label: "Go to Approvals", path: "/approvals", icon: CheckSquare },
  { label: "Go to Audit log", path: "/audit", icon: FileClock },
  { label: "Go to Settings", path: "/settings", icon: Settings },
];

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const { data: incidentsData } = useQuery({
    queryKey: ["incidents", "palette", query],
    queryFn: () =>
      apiRequest<IncidentListResponse>(
        `/incidents?q=${encodeURIComponent(query)}&page_size=5`
      ),
    enabled: open,
  });

  const filteredNav = NAV_COMMANDS.filter((c) =>
    c.label.toLowerCase().includes(query.toLowerCase())
  );

  const selectPath = (path: string) => {
    onOpenChange(false);
    setQuery("");
    navigate(path);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content
          aria-label="Command palette"
          className="fixed top-20 left-1/2 z-50 w-[92vw] max-w-lg -translate-x-1/2 overflow-hidden rounded-[8px] border shadow-xl"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <div
            className="flex items-center gap-2 border-b px-3 py-2.5"
            style={{ borderColor: "var(--border)" }}
          >
            <Search className="h-4 w-4 shrink-0" style={{ color: "var(--text-secondary)" }} />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Jump to page or search incidents (e.g. INC-0042)..."
              className="w-full bg-transparent text-sm outline-none"
              style={{ color: "var(--text-primary)" }}
            />
            <kbd
              className="rounded border px-1.5 py-0.5 font-mono text-[11px]"
              style={{
                borderColor: "var(--border)",
                color: "var(--text-muted)",
              }}
            >
              ESC
            </kbd>
          </div>

          <div className="max-h-80 overflow-y-auto p-2">
            {incidentsData && incidentsData.items.length > 0 && (
              <div className="mb-2">
                <div
                  className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: "var(--text-muted)" }}
                >
                  Incidents
                </div>
                {incidentsData.items.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => selectPath(`/incidents/${inc.id}`)}
                    className="flex w-full items-center justify-between rounded-[6px] px-2.5 py-2 text-left text-sm hover:bg-[var(--surface-raised)]"
                  >
                    <span className="truncate" style={{ color: "var(--text-primary)" }}>
                      <span className="mr-2 font-mono text-xs" style={{ color: "var(--info)" }}>
                        #{inc.incident_key}
                      </span>
                      {inc.title}
                    </span>
                    <span className="ml-2 font-mono text-xs" style={{ color: "var(--text-secondary)" }}>
                      {inc.status}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div>
              <div
                className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Navigation
              </div>
              {filteredNav.map((cmd) => {
                const Icon = cmd.icon;
                return (
                  <button
                    key={cmd.path}
                    type="button"
                    onClick={() => selectPath(cmd.path)}
                    className="flex w-full items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-left text-sm hover:bg-[var(--surface-raised)]"
                    style={{ color: "var(--text-primary)" }}
                  >
                    <Icon className="h-4 w-4" style={{ color: "var(--text-secondary)" }} />
                    <span>{cmd.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
