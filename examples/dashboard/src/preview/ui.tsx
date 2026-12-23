"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";

const EASE = [0.22, 1, 0.36, 1] as const;

export function Panel({
  children,
  className = "",
  label,
  right,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  label?: string;
  right?: ReactNode;
  delay?: number;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, ease: EASE, delay }}
      className={`glass engrave relative rounded-xl ${className}`}
    >
      {(label || right) && (
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
          <p className="micro">{label}</p>
          {right}
        </header>
      )}
      {children}
    </motion.section>
  );
}

/** One continuous instrument strip: hairline dividers instead of gaps. */
export function StatStrip({ children }: { children: ReactNode }) {
  return (
    <div className="glass engrave grid grid-cols-2 divide-x divide-y divide-line overflow-hidden rounded-xl lg:grid-cols-4">
      {children}
    </div>
  );
}

export function Stat({
  label,
  value,
  unit,
  foot,
  accent,
  delay = 0,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  foot?: ReactNode;
  accent?: boolean;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, ease: EASE, delay }}
      className="px-4 py-4"
    >
      <p className="micro">{label}</p>
      <p
        className={`num mt-2 text-[34px] font-medium leading-none tracking-[-0.03em] ${
          accent ? "text-acc" : "text-ink"
        }`}
      >
        {value}
        {unit && <span className="ml-1 text-[13px] font-normal text-faint">{unit}</span>}
      </p>
      {foot && <div className="mt-2.5 text-[11.5px] text-dim">{foot}</div>}
    </motion.div>
  );
}

export function Btn({
  children,
  onClick,
  variant = "ghost",
  size = "md",
  type = "button",
  disabled,
  title,
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "ghost" | "danger" | "flat";
  size?: "sm" | "md";
  type?: "button" | "submit";
  disabled?: boolean;
  title?: string;
  className?: string;
}) {
  const base =
    "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-all disabled:opacity-50 disabled:pointer-events-none";
  const sizes = size === "sm" ? "px-2.5 py-1.5 text-[12px]" : "px-3.5 py-2 text-[12.5px]";
  const variants = {
    primary:
      "bg-gradient-to-r from-[var(--acc)] to-[var(--acc2)] text-white shadow-[0_6px_20px_-10px_var(--acc)] hover:brightness-110",
    ghost: "border border-line text-ink hover:border-acc/60 hover:text-acc hover:bg-[var(--acc-soft)]",
    flat: "bg-[var(--c-glass)] text-dim hover:text-ink hover:bg-[var(--c-glass-2)]",
    danger: "border border-rose/40 text-rose hover:bg-rose/10",
  }[variant];
  return (
    <button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`${base} ${sizes} ${variants} ${className}`}
    >
      {children}
    </button>
  );
}

export function Chip({
  active,
  children,
  onClick,
  tone,
}: {
  active?: boolean;
  children: ReactNode;
  onClick?: () => void;
  tone?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition-all ${
        active
          ? "border-transparent text-white"
          : "border-line text-dim hover:border-acc/50 hover:text-ink"
      }`}
      style={
        active
          ? { background: tone ?? "linear-gradient(90deg,var(--acc),var(--acc2))" }
          : undefined
      }
    >
      {children}
    </button>
  );
}

export function Input({
  value,
  onChange,
  placeholder,
  type = "text",
  className = "",
  onKeyDown,
  min,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  className?: string;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  min?: string;
}) {
  return (
    <input
      type={type}
      min={min}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      className={`w-full rounded-md border border-line bg-[var(--c-glass-2)] px-3 py-2 text-[12.5px] outline-none transition-colors focus:border-acc/60 focus:shadow-[0_0_0_3px_var(--acc-soft)] ${className}`}
    />
  );
}

export function Select({
  value,
  onChange,
  options,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full appearance-none rounded-md border border-line bg-[var(--c-panel)] px-3 py-2 text-[12.5px] outline-none transition-colors focus:border-acc/60 ${className}`}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** Counts up once on mount — machined readout settling into place. */
export function CountUp({ to, duration = 700 }: { to: number; duration?: number }) {
  const [n, setN] = useState(0);
  const ref = useRef(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setN(to);
      return;
    }
    const start = performance.now();
    const from = ref.current;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setN(Math.round(from + (to - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
      else ref.current = to;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, duration]);
  return <>{n}</>;
}

export function Sparkline({
  points,
  color = "var(--acc)",
  height = 34,
}: {
  points: number[];
  color?: string;
  height?: number;
}) {
  if (!points.length) return null;
  const max = Math.max(...points, 1);
  const w = 100;
  const step = points.length > 1 ? w / (points.length - 1) : w;
  const d = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${(i * step).toFixed(2)},${(height - (p / max) * (height - 4) - 2).toFixed(2)}`)
    .join(" ");
  const area = `${d} L${w},${height} L0,${height} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className="h-9 w-full">
      <path d={area} fill={color} opacity="0.12" />
      <path d={d} fill="none" stroke={color} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Empty({ icon, title, hint }: { icon: ReactNode; title: string; hint: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-xl border border-dashed border-line text-faint">
        {icon}
      </div>
      <p className="mt-4 font-display text-[15px] font-semibold">{title}</p>
      <p className="mt-1.5 max-w-xs text-[12.5px] leading-relaxed text-dim">{hint}</p>
    </div>
  );
}
