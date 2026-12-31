export function MetricsComparison() {
  return (
    <section className="border-b border-[#30363D] py-16 sm:py-20">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[11px] font-semibold tracking-wider text-[#58A6FF]">
              SIMULATED RECOVERY · STOREFRONT PLATFORM
            </div>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#F0F6FC]">
              Deterministic before-and-after verification.
            </h2>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Before */}
          <div className="rounded-[6px] border border-[#30363D] bg-[#161B22] p-5">
            <div className="flex items-center justify-between border-b border-[#30363D] pb-3 font-mono text-xs">
              <span className="font-semibold text-[#F85149]">BEFORE RECOVERY (v2.4.1 FIXED)</span>
              <span className="rounded border border-[rgba(248,81,73,0.4)] bg-[rgba(248,81,73,0.12)] px-2 py-0.5 text-[11px] text-[#F85149]">
                DEGRADED
              </span>
            </div>
            <div className="mt-4 space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#8B949E]">DB CONNECTIONS</span>
                <span className="font-semibold text-[#F85149]">198 / 200</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#8B949E]">P95 LATENCY</span>
                <span className="font-semibold text-[#F85149]">4,800 ms</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#8B949E]">PAYMENT TIMEOUTS</span>
                <span className="font-semibold text-[#D29922]">18.0%</span>
              </div>
            </div>
          </div>

          {/* After */}
          <div className="rounded-[6px] border border-[#30363D] bg-[#161B22] p-5">
            <div className="flex items-center justify-between border-b border-[#30363D] pb-3 font-mono text-xs">
              <span className="font-semibold text-[#3FB950]">AFTER SIMULATED RECOVERY</span>
              <span className="rounded border border-[rgba(63,185,80,0.4)] bg-[rgba(63,185,80,0.12)] px-2 py-0.5 text-[11px] text-[#3FB950]">
                VERIFIED
              </span>
            </div>
            <div className="mt-4 space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#8B949E]">DB CONNECTIONS</span>
                <span className="font-semibold text-[#3FB950]">72 / 200</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#8B949E]">P95 LATENCY</span>
                <span className="font-semibold text-[#3FB950]">320 ms</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#8B949E]">PAYMENT TIMEOUTS</span>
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
