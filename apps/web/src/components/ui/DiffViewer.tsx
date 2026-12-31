export function DiffViewer({
  fileLabel,
  beforeConfig,
  afterConfig,
}: {
  fileLabel: string;
  beforeConfig: Record<string, string | number>;
  afterConfig: Record<string, string | number>;
}) {
  const keys = Array.from(new Set([...Object.keys(beforeConfig), ...Object.keys(afterConfig)]));

  return (
    <div
      className="overflow-hidden rounded-[6px] border"
      style={{ borderColor: "var(--border)", backgroundColor: "var(--canvas)" }}
    >
      <div
        className="flex items-center justify-between border-b px-3 py-2 font-mono text-xs"
        style={{
          backgroundColor: "var(--surface-raised)",
          borderColor: "var(--border)",
          color: "var(--text-secondary)",
        }}
      >
        <span>{fileLabel}</span>
        <span>retry-policy.yaml (simulated)</span>
      </div>
      <div className="overflow-x-auto font-mono text-[13px] leading-6">
        {keys.map((key) => {
          const oldVal = beforeConfig[key];
          const newVal = afterConfig[key];
          const changed = oldVal !== newVal;
          if (!changed) {
            return (
              <div key={key} className="flex px-3 py-0.5" style={{ color: "var(--text-secondary)" }}>
                <span className="w-6 select-none opacity-60"> </span>
                <span>
                  retry.{key}: {String(newVal)}
                </span>
              </div>
            );
          }
          return (
            <div key={key}>
              {oldVal !== undefined && (
                <div
                  className="flex px-3 py-0.5"
                  style={{
                    backgroundColor: "var(--danger-subtle)",
                    color: "var(--danger)",
                  }}
                  aria-label={`Removed retry.${key}: ${String(oldVal)}`}
                >
                  <span className="w-6 select-none font-bold">-</span>
                  <span>
                    retry.{key}: {String(oldVal)}
                  </span>
                </div>
              )}
              {newVal !== undefined && (
                <div
                  className="flex px-3 py-0.5"
                  style={{
                    backgroundColor: "var(--success-subtle)",
                    color: "var(--success)",
                  }}
                  aria-label={`Added retry.${key}: ${String(newVal)}`}
                >
                  <span className="w-6 select-none font-bold">+</span>
                  <span>
                    retry.{key}: {String(newVal)}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
