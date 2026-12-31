import { useEffect, useRef } from "react";

interface Star {
  x: number;
  y: number;
  r: number;
  baseAlpha: number;
  twinkleSpeed: number;
  phase: number;
}

export function StarfieldCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      return;
    }
    if (!ctx) return;

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const count = Math.min(95, Math.max(40, Math.floor((width * height) / 18000)));
    const stars: Star[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.5 + Math.random() * 1.1,
      baseAlpha: 0.12 + Math.random() * 0.34,
      twinkleSpeed: 0.0008 + Math.random() * 0.0018,
      phase: Math.random() * Math.PI * 2,
    }));

    let rafId = 0;
    const render = (t: number) => {
      const theme = document.documentElement.getAttribute("data-theme") || "dark";
      ctx!.clearRect(0, 0, width, height);
      if (theme === "dark") {
        for (const s of stars) {
          const twinkle = reducedMotion
            ? 1
            : 0.55 + 0.45 * Math.sin(t * s.twinkleSpeed + s.phase);
          ctx!.beginPath();
          ctx!.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx!.fillStyle = `rgba(240, 246, 252, ${s.baseAlpha * twinkle})`;
          ctx!.fill();
        }
      }
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      if (reducedMotion) render(0);
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
