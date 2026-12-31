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
      {/* Accumulated Snow Ceiling / Drift on Top Edge */}
      {snowCap && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-[4px] inset-x-0 z-30 h-[16px] overflow-visible"
        >
          <svg
            viewBox="0 0 400 18"
            preserveAspectRatio="none"
            className="h-full w-full drop-shadow-[0_2px_4px_rgba(240,246,252,0.18)]"
          >
            {/* Soft snow drift shadow/base */}
            <path
              d="M2,5 C28,0 64,6 105,3 C148,0 188,7 235,3 C282,0 326,6 368,2 C384,1 395,3 398,5 L398,9 C375,11 352,7 318,10 C276,13 236,7 195,11 C150,14 106,8 65,11 C32,13 14,9 2,9 Z"
              fill="rgba(240, 246, 252, 0.35)"
            />
            {/* Crisp accumulated snow ceiling */}
            <path
              d="M2,4 C30,0 68,5 112,2 C158,0 198,6 244,2 C292,0 336,5 376,2 C388,1 396,2.5 398,4 L398,6.5 C365,8 332,4 288,7 C242,9 198,5 152,8 C104,10 56,5 2,7 Z"
              fill="rgba(240, 246, 252, 0.88)"
            />
            {/* Subtle corner icicles */}
            <path
              d="M28,7 L31,15 L34,7 Z M142,8 L144.5,14 L147,8 Z M292,7 L294.5,15 L297,7 Z M366,7 L368.5,13 L371,7 Z"
              fill="rgba(240, 246, 252, 0.55)"
            />
          </svg>
        </div>
      )}

      {/* Inner clipped container for crystalline ice hover refraction */}
      <div className="relative overflow-hidden rounded-[7px] h-full flex flex-col justify-between">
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
