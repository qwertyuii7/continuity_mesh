import { useEffect, useRef } from "react";

interface Star {
  x: number;
  y: number;
  r: number;
  baseAlpha: number;
  twinkleSpeed: number;
  phase: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  alpha: number;
  life: number;
  maxLife: number;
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

    const buildStars = () => {
      const count = Math.min(95, Math.max(30, Math.floor((width * height) / 18000)));
      return Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.5 + Math.random() * 1.1,
        baseAlpha: 0.12 + Math.random() * 0.34,
        twinkleSpeed: 0.0008 + Math.random() * 0.0018,
        phase: Math.random() * Math.PI * 2,
      }));
    };

    let stars: Star[] = buildStars();
    let shootingStar: ShootingStar | null = null;
    let nextShootAt = performance.now() + 2500 + Math.random() * 4000;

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

        if (!reducedMotion) {
          if (!shootingStar && t >= nextShootAt) {
            const speed = 7 + Math.random() * 4;
            const angle = Math.PI * (0.16 + Math.random() * 0.14); // diagonal down-right
            shootingStar = {
              x: Math.random() * width * 0.65,
              y: Math.random() * height * 0.35,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              length: 65 + Math.random() * 55,
              alpha: 0.85,
              life: 0,
              maxLife: 38 + Math.floor(Math.random() * 18),
            };
          }

          if (shootingStar) {
            shootingStar.x += shootingStar.vx;
            shootingStar.y += shootingStar.vy;
            shootingStar.life += 1;

            const progress = shootingStar.life / shootingStar.maxLife;
            const fade = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8;
            const norm = Math.hypot(shootingStar.vx, shootingStar.vy) || 1;
            const tailX = shootingStar.x - (shootingStar.vx / norm) * shootingStar.length;
            const tailY = shootingStar.y - (shootingStar.vy / norm) * shootingStar.length;

            const grad = ctx!.createLinearGradient(tailX, tailY, shootingStar.x, shootingStar.y);
            grad.addColorStop(0, "rgba(240, 246, 252, 0)");
            grad.addColorStop(1, `rgba(240, 246, 252, ${Math.max(0, fade * shootingStar.alpha)})`);

            ctx!.beginPath();
            ctx!.moveTo(tailX, tailY);
            ctx!.lineTo(shootingStar.x, shootingStar.y);
            ctx!.strokeStyle = grad;
            ctx!.lineWidth = 1.4;
            ctx!.lineCap = "round";
            ctx!.stroke();

            if (shootingStar.life >= shootingStar.maxLife) {
              shootingStar = null;
              nextShootAt = t + 3500 + Math.random() * 5500;
            }
          }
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
      stars = buildStars();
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
