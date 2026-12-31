import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Clock,
  PauseCircle,
  ShieldAlert,
  XCircle,
} from "lucide-react";

const STATUS_STYLES: Record<
  string,
  { bg: string; fg: string; border: string; label: string; Icon: typeof CheckCircle2 }
> = {
  healthy: {
    bg: "var(--success-subtle)",
    fg: "var(--success)",
    border: "rgba(63,185,80,0.4)",
    label: "Healthy",
    Icon: CheckCircle2,
  },
  resolved: {
    bg: "var(--success-subtle)",
    fg: "var(--success)",
    border: "rgba(63,185,80,0.4)",
    label: "Resolved",
    Icon: CheckCircle2,
  },
  verified: {
    bg: "var(--success-subtle)",
    fg: "var(--success)",
    border: "rgba(63,185,80,0.4)",
    label: "Verified",
    Icon: CheckCircle2,
  },
  approved: {
    bg: "var(--success-subtle)",
    fg: "var(--success)",
    border: "rgba(63,185,80,0.4)",
    label: "Approved",
    Icon: CheckCircle2,
  },
  completed: {
    bg: "var(--success-subtle)",
    fg: "var(--success)",
    border: "rgba(63,185,80,0.4)",
    label: "Completed",
    Icon: CheckCircle2,
  },
  executed: {
    bg: "var(--success-subtle)",
    fg: "var(--success)",
    border: "rgba(63,185,80,0.4)",
    label: "Executed",
    Icon: CheckCircle2,
  },
  degraded: {
    bg: "var(--warning-subtle)",
    fg: "var(--warning)",
    border: "rgba(210,153,34,0.4)",
    label: "Degraded",
    Icon: AlertTriangle,
  },
  awaiting_approval: {
    bg: "var(--warning-subtle)",
    fg: "var(--warning)",
    border: "rgba(210,153,34,0.4)",
    label: "Awaiting approval",
    Icon: PauseCircle,
  },
  interrupted: {
    bg: "var(--warning-subtle)",
    fg: "var(--warning)",
    border: "rgba(210,153,34,0.4)",
    label: "Awaiting approval",
    Icon: PauseCircle,
  },
  monitoring: {
    bg: "var(--warning-subtle)",
    fg: "var(--warning)",
    border: "rgba(210,153,34,0.4)",
    label: "Needs human",
    Icon: AlertTriangle,
  },
  critical: {
    bg: "var(--danger-subtle)",
    fg: "var(--danger)",
    border: "rgba(248,81,73,0.4)",
    label: "Critical",
    Icon: ShieldAlert,
  },
  failed: {
    bg: "var(--danger-subtle)",
    fg: "var(--danger)",
    border: "rgba(248,81,73,0.4)",
    label: "Failed",
    Icon: XCircle,
  },
  rejected: {
    bg: "var(--danger-subtle)",
    fg: "var(--danger)",
    border: "rgba(248,81,73,0.4)",
    label: "Rejected",
    Icon: XCircle,
  },
  policy_blocked: {
    bg: "var(--danger-subtle)",
    fg: "var(--danger)",
    border: "rgba(248,81,73,0.4)",
    label: "Policy blocked",
    Icon: ShieldAlert,
  },
  open: {
    bg: "var(--accent-subtle)",
    fg: "var(--text-primary)",
    border: "var(--border)",
    label: "Open",
    Icon: CircleDot,
  },
  investigating: {
    bg: "var(--accent-subtle)",
    fg: "var(--text-primary)",
    border: "var(--border)",
    label: "Investigating",
    Icon: Clock,
  },
  running: {
    bg: "var(--accent-subtle)",
    fg: "var(--text-primary)",
    border: "var(--border)",
    label: "Running",
    Icon: Clock,
  },
  recovering: {
    bg: "var(--accent-subtle)",
    fg: "var(--text-primary)",
    border: "var(--border)",
    label: "Recovering",
    Icon: Clock,
  },
  queued: {
    bg: "var(--surface-raised)",
    fg: "var(--text-secondary)",
    border: "var(--border)",
    label: "Queued",
    Icon: Clock,
  },
  closed: {
    bg: "var(--surface-raised)",
    fg: "var(--text-secondary)",
    border: "var(--border)",
    label: "Closed",
    Icon: AlertCircle,
  },
  idle: {
    bg: "var(--surface-raised)",
    fg: "var(--text-secondary)",
    border: "var(--border)",
    label: "Idle",
    Icon: AlertCircle,
  },
};

export function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_STYLES[status] ?? {
    bg: "var(--surface-raised)",
    fg: "var(--text-secondary)",
    border: "var(--border)",
    label: status.replace(/_/g, " "),
    Icon: AlertCircle,
  };
  const Icon = cfg.Icon;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap"
      style={{
        backgroundColor: cfg.bg,
        color: cfg.fg,
        border: `1px solid ${cfg.border}`,
      }}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  const isCritical = severity === "P1" || severity === "critical";
  const isWarn = severity === "P2" || severity === "warning" || severity === "error";
  const bg = isCritical
    ? "var(--danger-subtle)"
    : isWarn
      ? "var(--warning-subtle)"
      : "var(--surface-raised)";
  const fg = isCritical
    ? "var(--danger)"
    : isWarn
      ? "var(--warning)"
      : "var(--text-secondary)";
  const border = isCritical
    ? "rgba(248,81,73,0.4)"
    : isWarn
      ? "rgba(210,153,34,0.4)"
      : "var(--border)";

  return (
    <span
      className="inline-flex items-center rounded-full px-2 py-0.5 font-mono text-xs font-semibold whitespace-nowrap"
      style={{ backgroundColor: bg, color: fg, border: `1px solid ${border}` }}
    >
      {severity}
    </span>
  );
}

export function SupportBadge({ level }: { level: "high" | "medium" | "low" }) {
  const map = {
    high: { bg: "var(--success-subtle)", fg: "var(--success)", label: "High support" },
    medium: { bg: "var(--warning-subtle)", fg: "var(--warning)", label: "Medium support" },
    low: { bg: "var(--surface-raised)", fg: "var(--text-secondary)", label: "Low support" },
  };
  const cfg = map[level];
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
      style={{
        backgroundColor: cfg.bg,
        color: cfg.fg,
        border: "1px solid var(--border)",
      }}
    >
      {cfg.label}
    </span>
  );
}
