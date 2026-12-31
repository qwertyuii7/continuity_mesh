export function MetricsComparison() {
  return (
    <section className="border-b border-[#30363D] py-16 sm:py-20">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div>
          <div className="font-mono text-[11px] font-semibold tracking-wider text-[#8B949E]">
            06 · SIMULATED RECOVERY · STOREFRONT PLATFORM
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#F0F6FC]">
            Deterministic before-and-after verification.
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Before macOS Window */}
          <div className="overflow-hidden rounded-[8px] border border-[#30363D] bg-[#0D1117]">
            <div className="flex items-center justify-between border-b border-[#30363D] bg-[#161B22] px-4 py-2.5">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]" />
                </div>
                <span className="font-mono text-xs text-[#8B949E]">before.telemetry.log</span>
              </div>
              <span className="rounded border border-[rgba(248,81,73,0.4)] bg-[rgba(248,81,73,0.12)] px-2 py-0.5 font-mono text-[11px] text-[#F85149]">
                DEGRADED
              </span>
            </div>
            <div className="space-y-2.5 p-5 font-mono text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#8B949E]">01 DB CONNECTIONS</span>
                <span className="font-semibold text-[#F85149]">198 / 200</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#8B949E]">02 P95 LATENCY</span>
                <span className="font-semibold text-[#F85149]">4,800 ms</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#8B949E]">03 PAYMENT TIMEOUTS</span>
                <span className="font-semibold text-[#D29922]">18.0%</span>
              </div>
            </div>
          </div>

          {/* After macOS Window */}
          <div className="overflow-hidden rounded-[8px] border border-[#30363D] bg-[#0D1117]">
            <div className="flex items-center justify-between border-b border-[#30363D] bg-[#161B22] px-4 py-2.5">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]" />
                </div>
                <span className="font-mono text-xs text-[#F0F6FC]">after.telemetry.log</span>
              </div>
              <span className="rounded border border-[rgba(63,185,80,0.4)] bg-[rgba(63,185,80,0.12)] px-2 py-0.5 font-mono text-[11px] text-[#3FB950]">
                VERIFIED
              </span>
            </div>
            <div className="space-y-2.5 p-5 font-mono text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#8B949E]">01 DB CONNECTIONS</span>
                <span className="font-semibold text-[#3FB950]">72 / 200</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#8B949E]">02 P95 LATENCY</span>
                <span className="font-semibold text-[#3FB950]">320 ms</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#8B949E]">03 PAYMENT TIMEOUTS</span>
                <span className="font-semibold text-[#3FB950]">2.0%</span>
              </div>
            </div>
          </div>
        </div>

        <p className="mt-4 font-mono text-[11px] text-[#6E7681]">
          Note: Values above are illustrative simulated fixture telemetry from the Storefront
          Platform demo scenario, not production customer measurements.
        </p>
      </div>
    </section>
  );
}
