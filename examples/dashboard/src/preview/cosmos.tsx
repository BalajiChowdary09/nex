"use client";

import { useEffect, useRef } from "react";

type Star = { x: number; y: number; z: number; r: number; tw: number };

/**
 * Parallax starfield + three faint orbital rings behind the console.
 * Pure canvas, no per-frame allocation, honours reduced motion.
 */
export function Cosmos() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let raf = 0;
    let stars: Star[] = [];
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(150, Math.floor((w * h) / 11000));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        z: 0.25 + Math.random() * 0.75,
        r: Math.random() * 1.3 + 0.3,
        tw: Math.random() * Math.PI * 2,
      }));
    };

    const onMove = (e: PointerEvent) => {
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    const drawRings = (t: number) => {
      const cx = w * 0.62;
      const cy = h * 0.44;
      const base = Math.max(w, h) * 0.52;
      const light = document.documentElement.classList.contains("light");
      for (let i = 0; i < 3; i++) {
        const rx = base * (0.55 + i * 0.26);
        const ry = rx * (0.26 + i * 0.05);
        const rot = (t / (90000 + i * 40000)) * Math.PI * 2 * (i % 2 === 0 ? 1 : -1);
        ctx.save();
        ctx.translate(cx + pointer.x * (10 + i * 6), cy + pointer.y * (10 + i * 6));
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = light
          ? `rgba(16,20,28,${0.05 + i * 0.015})`
          : `rgba(120,150,220,${0.07 + i * 0.02})`;
        ctx.lineWidth = 1;
        ctx.stroke();
        // a single readout bead travelling the ring
        const a = t / (14000 + i * 5000);
        const bx = Math.cos(a) * rx;
        const by = Math.sin(a) * ry;
        ctx.beginPath();
        ctx.arc(bx, by, 1.9, 0, Math.PI * 2);
        ctx.fillStyle = i === 1 ? "rgba(139,92,246,.75)" : "rgba(77,141,255,.75)";
        ctx.fill();
        ctx.restore();
      }
    };

    const frame = (t: number) => {
      pointer.x += (pointer.tx - pointer.x) * 0.045;
      pointer.y += (pointer.ty - pointer.y) * 0.045;
      ctx.clearRect(0, 0, w, h);

      drawRings(t);

      const light = document.documentElement.classList.contains("light");
      for (const s of stars) {
        if (!reduced) {
          s.y += 0.018 * s.z;
          if (s.y > h + 4) {
            s.y = -4;
            s.x = Math.random() * w;
          }
        }
        const px = s.x + pointer.x * 26 * s.z;
        const py = s.y + pointer.y * 26 * s.z;
        const twinkle = reduced ? 0.7 : 0.55 + Math.sin(t / 1400 + s.tw) * 0.45;
        const alpha = (light ? 0.3 : 0.62) * twinkle * s.z;
        ctx.beginPath();
        ctx.arc(px, py, s.r * s.z, 0, Math.PI * 2);
        ctx.fillStyle = light
          ? `rgba(30,45,80,${alpha * 0.7})`
          : s.r > 1.2
            ? `rgba(180,205,255,${alpha})`
            : `rgba(140,165,215,${alpha})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div
        className="space-bg absolute inset-0"
        style={{
          backgroundImage: "url(images/nebula.jpg)",
          backgroundSize: "cover",
          backgroundPosition: "center",
          maskImage: "radial-gradient(120% 90% at 60% 20%, #000 20%, transparent 85%)",
          WebkitMaskImage: "radial-gradient(120% 90% at 60% 20%, #000 20%, transparent 85%)",
          opacity: 0.55,
        }}
      />
      <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_0%,transparent_35%,var(--c-base)_100%)]" />
      <canvas ref={ref} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
