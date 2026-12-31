import { useEffect, useRef } from "react";

interface Flake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  speedX: number;
  alpha: number;
  phase: number;
}

export function SnowfallCanvas() {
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

    const buildFlakes = () => {
      const isMobile = width < 768;
      const count = isMobile
        ? Math.min(36, Math.max(18, Math.floor((width * height) / 14000)))
        : Math.min(80, Math.max(36, Math.floor((width * height) / 22000)));
      return Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: isMobile ? 0.7 + Math.random() * 1.3 : 0.8 + Math.random() * 1.7,
        speedY: (isMobile ? 0.28 : 0.35) + Math.random() * 0.65,
        speedX: (Math.random() - 0.5) * 0.28,
        alpha: 0.14 + Math.random() * 0.4,
        phase: Math.random() * Math.PI * 2,
      }));
    };

    let flakes: Flake[] = buildFlakes();

    const draw = (t: number) => {
      ctx!.clearRect(0, 0, width, height);
      for (const f of flakes) {
        if (!reducedMotion) {
          f.y += f.speedY;
          f.x += f.speedX + Math.sin(t * 0.0008 + f.phase) * 0.22;
          if (f.y > height + 4) {
            f.y = -4;
            f.x = Math.random() * width;
          }
          if (f.x > width + 4) f.x = -4;
          if (f.x < -4) f.x = width + 4;
        }
        ctx!.beginPath();
        ctx!.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx!.fillStyle = `rgba(240, 246, 252, ${f.alpha})`;
        ctx!.fill();
      }
    };

    let rafId = 0;
    const loop = (t: number) => {
      draw(t);
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    rafId = window.requestAnimationFrame(loop);

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      flakes = buildFlakes();
      if (reducedMotion) draw(0);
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
      className="pointer-events-none fixed inset-0 z-20 h-full w-full"
    />
  );
}
