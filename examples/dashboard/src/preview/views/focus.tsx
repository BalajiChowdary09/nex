"use client";

import { motion } from "framer-motion";
import { Pause, Play, RotateCcw, SkipForward, Timer, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Btn, Input, Panel } from "@/preview/ui";
import { useStore } from "@/preview/store";
import { focusMinutesOn, prettyDay, todayKey } from "@/lib/stats";
import type { FocusSession } from "@/db/schema";

type Mode = "work" | "short" | "long";

const MODE_LABEL: Record<Mode, string> = {
  work: "DEEP WORK",
  short: "SHORT BREAK",
  long: "LONG BREAK",
};

export function FocusView() {
  const { data, update, send, toast } = useStore();
  const [mode, setMode] = useState<Mode>("work");
  const [left, setLeft] = useState(0);
  const [running, setRunning] = useState(false);
  const [label, setLabel] = useState("Deep work");
  const [cycles, setCycles] = useState(0);
  const completing = useRef(false);

  const durations: Record<Mode, number> = {
    work: (data?.user.focusWork ?? 25) * 60,
    short: (data?.user.focusShort ?? 5) * 60,
    long: (data?.user.focusLong ?? 15) * 60,
  };
  const total = durations[mode];

  useEffect(() => {
    setLeft(durations[mode]);
    setRunning(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, data?.user.focusWork, data?.user.focusShort, data?.user.focusLong]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (left !== 0 || !running || completing.current) return;
    completing.current = true;
    setRunning(false);
    void finish(true);
    completing.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, running]);

  if (!data) return null;

  const finish = async (auto: boolean) => {
    if (mode === "work") {
      const minutes = Math.round(total / 60);
      const res = await send<{ session: FocusSession }>("/api/focus", "POST", {
        minutes,
        mode: "work",
        label: label || "Deep work",
      });
      if (res) {
        update((d) => ({ ...d, sessions: [res.session, ...d.sessions] }));
        toast(`${minutes}-min block logged to telemetry`, { tone: "ok" });
      }
      const next = (cycles + 1) % 4 === 0 ? "long" : "short";
      setCycles((c) => c + 1);
      setMode(next as Mode);
    } else {
      toast(auto ? "Break over — back to the dial" : "Break skipped", { tone: "ok" });
      setMode("work");
    }
    setRunning(false);
  };

  const reset = () => {
    setRunning(false);
    setLeft(total);
  };

  const skip = () => {
    setLeft(0);
  };

  const today = todayKey();
  const focusToday = focusMinutesOn(data.sessions, today);
  const log = data.sessions.slice(0, 8);

  // dial geometry
  const R = 116;
  const C = 2 * Math.PI * R;
  const progress = total > 0 ? 1 - left / total : 0;
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");

  return (
    <div className="grid gap-4 xl:grid-cols-12">
      {/* ── the dial ────────────────────────────────────────── */}
      <div className="xl:col-span-7">
        <Panel
          label={`FOCUS DIAL · ${MODE_LABEL[mode]}`}
          right={
            <span className="num text-[11.5px] text-dim">
              CYCLE {String(cycles + 1).padStart(2, "0")} / 04
            </span>
          }
        >
          <div className="flex flex-col items-center px-4 py-7">
            <div className="relative h-[272px] w-[272px] sm:h-[300px] sm:w-[300px]">
              <svg viewBox="0 0 300 300" className="h-full w-full">
                <defs>
                  <linearGradient id="dialGrad" x1="0" y1="0" x2="300" y2="300" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#4D8DFF" />
                    <stop offset="0.55" stopColor="#8B5CF6" />
                    <stop offset="1" stopColor="#22D3EE" />
                  </linearGradient>
                </defs>

                {/* machined tick marks */}
                {Array.from({ length: 60 }).map((_, i) => {
                  const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
                  const major = i % 5 === 0;
                  const r1 = major ? 132 : 137;
                  const r2 = 143;
                  return (
                    <line
                      key={i}
                      x1={150 + Math.cos(a) * r1}
                      y1={150 + Math.sin(a) * r1}
                      x2={150 + Math.cos(a) * r2}
                      y2={150 + Math.sin(a) * r2}
                      stroke="var(--c-line)"
                      strokeWidth={major ? 2 : 1}
                      opacity={major ? 1 : 0.6}
                    />
                  );
                })}

                <circle cx="150" cy="150" r={R} fill="none" stroke="var(--c-line)" strokeWidth="10" />
                <motion.circle
                  cx="150"
                  cy="150"
                  r={R}
                  fill="none"
                  stroke="url(#dialGrad)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={C}
                  animate={{ strokeDashoffset: C * (1 - progress) }}
                  transition={{ duration: 0.6, ease: "linear" }}
                  transform="rotate(-90 150 150)"
                  style={{ filter: "drop-shadow(0 0 10px var(--acc-soft))" }}
                />
                {/* orbit bead at the current position */}
                <g transform={`rotate(${progress * 360 - 90} 150 150)`}>
                  <circle cx={150 + R} cy="150" r="5.5" fill="var(--acc)" />
                </g>
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <p className="micro">{MODE_LABEL[mode]}</p>
                <p className="num mt-2 text-[56px] font-medium leading-none tracking-[-0.04em]">
                  {mm}:{ss}
                </p>
                <p className="micro mt-2.5">
                  {running ? "SESSION RUNNING" : left === total ? "READY" : "PAUSED"}
                </p>
              </div>
            </div>

            <div className="mt-7 flex items-center gap-2.5">
              <Btn
                variant="primary"
                onClick={() => setRunning((r) => !r)}
                className="min-w-[124px] !py-2.5"
              >
                {running ? <Pause size={15} /> : <Play size={15} />}
                {running ? "Pause" : left === total ? "Start session" : "Resume"}
              </Btn>
              <Btn variant="ghost" onClick={reset} title="Reset timer">
                <RotateCcw size={15} />
              </Btn>
              <Btn variant="ghost" onClick={skip} title="Skip to next phase">
                <SkipForward size={15} />
              </Btn>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              {(["work", "short", "long"] as Mode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`num rounded-md border px-3 py-1.5 text-[11.5px] transition-all ${
                    mode === m
                      ? "border-acc/60 bg-[var(--acc-soft)] text-acc"
                      : "border-line text-dim hover:text-ink"
                  }`}
                >
                  {m === "work" ? `${data.user.focusWork}` : m === "short" ? `${data.user.focusShort}` : `${data.user.focusLong}`}
                  <span className="ml-1 text-[9.5px] opacity-70">
                    {m === "work" ? "WORK" : m === "short" ? "SHORT" : "LONG"}
                  </span>
                </button>
              ))}
              <div className="ml-1 w-[190px]">
                <Input value={label} onChange={setLabel} placeholder="Session label…" />
              </div>
            </div>
          </div>
        </Panel>
      </div>

      {/* ── telemetry side ──────────────────────────────────── */}
      <div className="grid content-start gap-4 xl:col-span-5">
        <Panel label="TODAY'S TELEMETRY">
          <div className="grid grid-cols-3 divide-x divide-line">
            <Metric label="FOCUS MIN" value={focusToday} accent />
            <Metric label="SESSIONS" value={data.sessions.filter((s) => new Date(s.startedAt).toISOString().slice(0, 10) === today).length} />
            <Metric label="TARGET" value={75} />
          </div>
          <div className="border-t border-line px-4 py-3.5">
            <div className="flex items-center justify-between">
              <p className="micro">DAILY TARGET PROGRESS</p>
              <span className="num text-[11.5px] text-acc">{Math.min(100, Math.round((focusToday / 75) * 100))}%</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-[var(--acc)] to-[var(--acc2)]"
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, (focusToday / 75) * 100)}%` }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
            <p className="mt-3 text-[11.5px] leading-relaxed text-dim">
              Pomodoro ratios are set in Settings — currently {data.user.focusWork}/
              {data.user.focusShort}/{data.user.focusLong}. Completed work blocks write a row to
              <span className="text-ink"> focus_sessions</span> and feed the analytics curves.
            </p>
          </div>
        </Panel>

        <Panel label="SESSION HISTORY">
          <ul className="divide-y divide-line">
            {log.map((s) => (
              <li key={s.id} className="group flex items-center gap-3 px-4 py-2.5">
                <Timer size={14} className="shrink-0 text-acc" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px]">{s.label}</p>
                  <p className="micro mt-0.5">
                    {prettyDay(new Date(s.startedAt).toISOString().slice(0, 10))} ·{" "}
                    {new Date(s.startedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                <span className="num text-[12.5px]">{s.minutes}m</span>
                <button
                  onClick={async () => {
                    const res = await send(`/api/focus`, "DELETE", { id: s.id });
                    if (res === null) return;
                    update((d) => ({ ...d, sessions: d.sessions.filter((x) => x.id !== s.id) }));
                    toast("Session removed");
                  }}
                  className="rounded p-1 text-faint opacity-0 transition-opacity hover:text-rose group-hover:opacity-100"
                  aria-label="Delete session"
                >
                  <Trash2 size={13} />
                </button>
              </li>
            ))}
            {!log.length && (
              <li className="px-4 py-8 text-center text-[12.5px] text-dim">
                No sessions recorded yet. Press start and the log fills itself.
              </li>
            )}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

function Metric({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className="px-4 py-4">
      <p className="micro">{label}</p>
      <p className={`num mt-2 text-[28px] font-medium leading-none ${accent ? "text-acc" : ""}`}>
        {value}
      </p>
    </div>
  );
}
