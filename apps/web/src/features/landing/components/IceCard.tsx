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
      className={`cm-ice-card group relative overflow-hidden rounded-[8px] border border-[#30363D] transition-colors duration-200 hover:border-[#8B949E] ${className}`}
    >
      {/* Accumulated Snow Cap on Top Edge */}
      {snowCap && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[6px] transition-opacity duration-300 group-hover:opacity-75"
        >
          <svg
            viewBox="0 0 400 8"
            preserveAspectRatio="none"
            className="h-full w-full"
          >
            <path
              d="M0,0 L400,0 L400,3 C360,6 330,1 285,4 C240,7 195,2 150,4 C105,6 60,1 25,4 C12,5 5,3 0,3 Z"
              fill="rgba(240, 246, 252, 0.22)"
            />
            <path
              d="M0,0 L400,0 L400,1.5 C345,3.5 290,1 230,2.5 C170,4 115,1 55,2.5 C25,3 10,1.5 0,1.5 Z"
              fill="rgba(240, 246, 252, 0.55)"
            />
          </svg>
        </div>
      )}

      {/* Interactive Crystalline Ice Refraction Layer on Hover */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-300"
        style={{
          opacity: coords.active ? 1 : 0,
          background: `radial-gradient(240px circle at ${coords.x}px ${coords.y}px, rgba(240, 246, 252, 0.11), rgba(240, 246, 252, 0.03) 45%, transparent 72%)`,
        }}
      />

      {children}
    </div>
  );
}
