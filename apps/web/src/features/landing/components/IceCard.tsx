import type { MouseEvent, ReactNode } from "react";
import { useState } from "react";

export function IceCard({
  children,
  className = "",
  snowCap = true,
}: {
  children: ReactNode;
  className?: string;
  snowCap?: boolean;
}) {
  const [coords, setCoords] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setCoords({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  const handleMouseLeave = () => {
    setCoords((prev) => ({ ...prev, active: false }));
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`cm-ice-card group relative rounded-[8px] border border-[#30363D] transition-all duration-300 hover:border-[#8B949E] ${className}`}
    >
      {/* Realistic Soft Accumulated Snow Drift Along Top Edge */}
      {snowCap && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-[2px] inset-x-0 z-30 h-[10px] overflow-hidden rounded-t-[8px] transition-opacity duration-300 group-hover:opacity-80"
        >
          <div
            className="h-full w-full"
            style={{
              background:
                "linear-gradient(180deg, rgba(240,246,252,0.72) 0%, rgba(240,246,252,0.32) 45%, rgba(240,246,252,0.06) 80%, transparent 100%)",
              maskImage:
                "radial-gradient(60px 10px at 15% 0%, black 60%, transparent 100%), radial-gradient(90px 12px at 48% 0%, black 65%, transparent 100%), radial-gradient(75px 10px at 82% 0%, black 60%, transparent 100%)",
              WebkitMaskImage:
                "linear-gradient(90deg, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.95) 20%, rgba(0,0,0,0.75) 45%, rgba(0,0,0,0.95) 70%, rgba(0,0,0,0.65) 100%)",
            }}
          />
          <div
            className="absolute inset-x-0 top-0 h-[2px]"
            style={{
              background:
                "linear-gradient(90deg, transparent 2%, rgba(240,246,252,0.85) 18%, rgba(240,246,252,0.5) 45%, rgba(240,246,252,0.9) 75%, transparent 98%)",
              filter: "blur(0.4px)",
            }}
          />
        </div>
      )}

      {/* Inner clipped container for crystalline ice hover refraction */}
      <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-[7px]">
        {/* Interactive Real-Ice Crystalline Refraction Layer on Hover */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300"
          style={{
            opacity: coords.active ? 1 : 0,
            background: `radial-gradient(240px circle at ${coords.x}px ${coords.y}px, rgba(240, 246, 252, 0.14), rgba(240, 246, 252, 0.04) 45%, transparent 72%)`,
          }}
        />
        {/* Crisp top frost shimmer line when hovered */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[1px] transition-opacity duration-300"
          style={{
            opacity: coords.active ? 0.9 : 0.25,
            background: coords.active
              ? `radial-gradient(180px circle at ${coords.x}px 0px, #F0F6FC, transparent 70%)`
              : "linear-gradient(90deg, transparent, rgba(240,246,252,0.4), transparent)",
          }}
        />
        {children}
      </div>
    </div>
  );
}
