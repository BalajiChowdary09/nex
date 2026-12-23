"use client";

import { motion } from "framer-motion";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Circle,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Btn, CountUp, Panel, Sparkline, Stat, StatStrip } from "@/preview/ui";
import type { ViewKey } from "@/preview/dashboard";
import { useStore, type Bootstrap } from "@/preview/store";
import {
  activeStreak,
  buildBriefing,
  completionRate,
  focusMinutesOn,
  isDueToday,
  isOverdue,
  lastDays,
  prettyDay,
  series,
  shiftKey,
  todayKey,
} from "@/lib/stats";
import type { Task } from "@/db/schema";

const PRIORITY_TONE: Record<string, string> = {
  high: "#F2A33C",
  med: "#4D8DFF",
  low: "#8B5CF6",
};

export function Overview({ onNavigate }: { onNavigate: (v: ViewKey) => void }) {
  const { data, update, send, toast } = useStore();
  const [busy, setBusy] = useState(false);
  const briefing = useMemo(() => (data ? buildBriefing(data) : null), [data]);
  if (!data || !briefing) return null;

  const today = todayKey();
  const hour = new Date().getHours();
  const greeting =
    hour < 5 ? "Burning the midnight oil" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const open = data.tasks.filter((t) => !t.completed);
  const queue = [...open]
    .sort((a, b) => {
      const ao = isOverdue(a) ? 0 : isDueToday(a) ? 1 : 2;
      const bo = isOverdue(b) ? 0 : isDueToday(b) ? 1 : 2;
      if (ao !== bo) return ao - bo;
      const rank = { high: 0, med: 1, low: 2 } as const;
      return (rank[a.priority as keyof typeof rank] ?? 1) - (rank[b.priority as keyof typeof rank] ?? 1);
    })
    .slice(0, 6);

  const focusToday = focusMinutesOn(data.sessions, today);
  const doneToday = data.tasks.filter(
    (t) => t.completed && t.completedAt && new Date(t.completedAt).toISOString().slice(0, 10) === today
  ).length;
  const recent = data.sessions.slice(0, 4);
  const trend = series(data, 14);
  const spark = trend.map((p) => p.focus);

  const toggle = async (t: Task) => {
    const res = await send<{ task: Task }>("/api/tasks/" + t.id, "PATCH", { completed: !t.completed });
    if (!res) return;
    update((d) => ({
      ...d,
      tasks: d.tasks.map((x) => (x.id === t.id ? res.task : x)),
    }));
    toast(res.task.completed ? "Task closed — logged to analytics" : "Task reopened", {
      tone: res.task.completed ? "ok" : "default",
    });
  };

  const runAction = async (id: string) => {
    if (busy) return;
    if (id === "focus") return onNavigate("focus");
    if (id === "tasks") return onNavigate("tasks");
    if (id === "analytics") return onNavigate("analytics");

    if (id === "reschedule") {
      setBusy(true);
      const overdue = data.tasks.filter(isOverdue);
      const tomorrow = shiftKey(today, 1);
      const results = await Promise.all(
        overdue.map((t) => send<{ task: Task }>("/api/tasks/" + t.id, "PATCH", { dueDate: tomorrow }))
      );
      const ok = results.filter(Boolean).length;
      update((d) => ({
        ...d,
        tasks: d.tasks.map((t) =>
          overdue.some((o) => o.id === t.id) ? { ...t, dueDate: tomorrow } : t
        ),
      }));
      setBusy(false);
      toast(`${ok} overdue task${ok === 1 ? "" : "s"} moved to ${prettyDay(tomorrow)}`, { tone: "ok" });
      return;
    }

    if (id === "habit") {
      const logs = new Map(data.habitLogs.filter((l) => l.day === today).map((l) => [l.habitId, l]));
      const missing = data.habits.find((h) => !(logs.get(h.id)?.value ?? 0));
      if (!missing) return;
      const res = await send<{ day: string; value: number }>("/api/habits/" + missing.id, "PATCH", {
        day: today,
      });
      if (!res) return;
      update((d) => {
        const existing = d.habitLogs.find((l) => l.habitId === missing.id && l.day === today);
        const habitLogs = existing
          ? d.habitLogs.map((l) => (l.id === existing.id ? { ...l, value: res.value } : l))
          : [
              ...d.habitLogs,
              {
                id: crypto.randomUUID(),
                userId: d.user.id,
                habitId: missing.id,
                day: today,
                value: res.value,
                createdAt: new Date(),
              },
            ];
        return { ...d, habitLogs };
      });
      toast(`"${missing.name}" logged for today`, { tone: "ok" });
    }
  };

  return (
    <div className="grid gap-4 xl:grid-cols-12">
      {/* ── headline + instrument strip ─────────────────────── */}
      <div className="xl:col-span-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          className="mb-4"
        >
          <p className="micro">
            {new Date().toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}{" "}
            · CYCLE {String(new Date().getDay() + 1).padStart(2, "0")}
          </p>
          <h2 className="mt-2 font-display text-[clamp(1.7rem,3.4vw,2.5rem)] font-bold leading-[1.02] tracking-[-0.035em]">
            {greeting}, {data.user.name.split(" ")[0]}.
            <span className="block text-dim">{briefing.headline}</span>
          </h2>
        </motion.div>

        <StatStrip>
          <Stat
            label="COMPLETION RATE"
            value={<CountUp to={completionRate(data.tasks)} />}
            unit="%"
            delay={0.04}
            foot={`${data.tasks.filter((t) => t.completed).length} of ${data.tasks.length} lifetime tasks closed`}
          />
          <Stat
            label="FOCUS TODAY"
            value={<CountUp to={focusToday} />}
            unit="min"
            delay={0.08}
            accent
            foot={
              <span className="flex items-center gap-1.5">
                <Sparkline points={[...spark.slice(-6), focusToday]} height={26} />
              </span>
            }
          />
          <Stat
            label="OPEN QUEUE"
            value={<CountUp to={open.length} />}
            delay={0.12}
            foot={`${data.tasks.filter(isOverdue).length} overdue · ${data.tasks.filter(isDueToday).length} due today`}
          />
          <Stat
            label="DAY STREAK"
            value={<CountUp to={activeStreak(data)} />}
            unit="d"
            delay={0.16}
            foot="Days with a session, a closed task or a habit check-in"
          />
        </StatStrip>
      </div>

      {/* ── AI briefing rail ────────────────────────────────── */}
      <div className="xl:col-span-4">
        <Panel
          label="AI DAILY BRIEFING"
          className="h-full"
          right={
            <span className="flex items-center gap-1.5 text-acc">
              <Sparkles size={12} />
              <span className="micro !text-acc">RULE ENGINE</span>
            </span>
          }
        >
          <div className="flex items-start gap-4 border-b border-line px-4 py-4">
            <ScoreDial score={briefing.score} />
            <div className="min-w-0 flex-1">
              <p className="micro">READINESS INDEX</p>
              <p className="mt-1 font-display text-[15px] font-semibold leading-snug">
                {!data.tasks.length && !data.habits.length && !data.sessions.length ? "Ready to start" : briefing.score >= 78
                  ? "Clear runway"
                  : briefing.score >= 55
                    ? "Load balanced"
                    : "Needs triage"}
              </p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-dim">
                Derived from {open.length} open tasks, {focusToday} focus min and today&apos;s habit
                checks.
              </p>
            </div>
          </div>

          <ul className="space-y-3 px-4 py-4">
            {briefing.lines.map((l, i) => (
              <motion.li
                key={i}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 + i * 0.07, duration: 0.3 }}
                className="flex gap-2.5 text-[12.5px] leading-relaxed"
              >
                <span
                  className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{
                    background:
                      l.tone === "warn" ? "#F2A33C" : l.tone === "ok" ? "#3DDC97" : "var(--acc)",
                  }}
                />
                <span className="text-dim">{l.text}</span>
              </motion.li>
            ))}
          </ul>

          <div className="border-t border-line px-4 py-3.5">
            <p className="micro mb-2.5">SUGGESTED ACTIONS</p>
            <div className="space-y-2">
              {briefing.suggestions.map((s) => (
                <button
                  key={s.id}
                  disabled={busy}
                  onClick={() => void runAction(s.id)}
                  className="group flex w-full items-center gap-3 rounded-md border border-line bg-[var(--c-glass-2)] px-3 py-2.5 text-left transition-all hover:border-acc/60 hover:bg-[var(--acc-soft)] disabled:opacity-60"
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-[var(--acc-soft)] text-acc">
                    {s.id === "focus" ? (
                      <Timer size={14} />
                    ) : s.id === "habit" ? (
                      <Target size={14} />
                    ) : s.id === "reschedule" ? (
                      <CalendarClock size={14} />
                    ) : (
                      <Zap size={14} />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-medium">{s.label}</span>
                    <span className="block truncate text-[11px] text-faint">{s.detail}</span>
                  </span>
                  <ArrowRight
                    size={14}
                    className="shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-acc"
                  />
                </button>
              ))}
            </div>
          </div>
        </Panel>
      </div>

      {/* ── today's focus queue ─────────────────────────────── */}
      <div className="xl:col-span-8">
        <Panel
          label={`TODAY'S QUEUE · ${queue.length} ITEMS`}
          right={
            <button
              onClick={() => onNavigate("tasks")}
              className="micro transition-colors hover:!text-acc"
            >
              OPEN FULL QUEUE →
            </button>
          }
        >
          <ul className="divide-y divide-line">
            {queue.map((t, i) => (
              <motion.li
                key={t.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.04 * i, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--c-glass-2)]"
              >
                <button
                  onClick={() => void toggle(t)}
                  className="text-faint transition-colors hover:text-lime"
                  aria-label="Toggle complete"
                >
                  <Circle size={17} />
                </button>
                <span
                  className="h-7 w-[3px] shrink-0 rounded-full"
                  style={{ background: PRIORITY_TONE[t.priority ?? "med"] }}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px]">{t.title}</p>
                  <p className="micro mt-1 !tracking-[0.12em]">
                    {t.category} · {t.estimate} MIN
                  </p>
                </div>
                <span
                  className={`num shrink-0 rounded px-2 py-1 text-[11px] ${
                    isOverdue(t)
                      ? "bg-rose/12 text-rose"
                      : isDueToday(t)
                        ? "bg-amber/12 text-amber"
                        : "text-faint"
                  }`}
                >
                  {isOverdue(t)
                    ? `${Math.abs(
                        Math.round(
                          (new Date(today).getTime() - new Date(t.dueDate as string).getTime()) /
                            86400000
                        )
                      )}d OVER`
                    : t.dueDate
                      ? prettyDay(t.dueDate).toUpperCase()
                      : "NO DATE"}
                </span>
                <ArrowRight
                  size={14}
                  className="hidden shrink-0 text-faint opacity-0 transition-opacity group-hover:opacity-100 sm:block"
                />
              </motion.li>
            ))}
            {!queue.length && (
              <li className="px-4 py-10 text-center text-[13px] text-dim">
                Queue clear. Nothing open — enjoy the silence.
              </li>
            )}
          </ul>
        </Panel>
      </div>

      {/* ── recent telemetry ────────────────────────────────── */}
      <div className="xl:col-span-4">
        <Panel label="RECENT FOCUS SESSIONS" delay={0.06}>
          <ul className="divide-y divide-line">
            {recent.map((s) => (
              <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                <span className="grid h-8 w-8 place-items-center rounded-md bg-[var(--acc-soft)] text-acc">
                  <Timer size={14} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px]">{s.label}</p>
                  <p className="micro mt-0.5">
                    {prettyDay(new Date(s.startedAt).toISOString().slice(0, 10))} ·{" "}
                    {new Date(s.startedAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <span className="num text-[13px] font-medium text-acc">{s.minutes}m</span>
              </li>
            ))}
            {!recent.length && (
              <li className="px-4 py-8 text-center text-[12.5px] text-dim">
                No sessions yet — the dial is waiting.
              </li>
            )}
          </ul>
          <div className="border-t border-line px-4 py-3">
            <Btn variant="flat" size="sm" onClick={() => onNavigate("focus")} className="w-full">
              <Timer size={13} /> Open focus dial
            </Btn>
          </div>
        </Panel>

        <Panel label="7-DAY FOCUS CURVE" delay={0.1} className="mt-4">
          <div className="px-4 py-4">
            <div className="flex items-end justify-between">
              <div>
                <p className="num text-[26px] font-medium leading-none">
                  {trend.slice(-7).reduce((s, p) => s + p.focus, 0)}
                  <span className="ml-1 text-[12px] text-faint">min</span>
                </p>
                <p className="micro mt-1.5">LAST 7 DAYS</p>
              </div>
              <span className="flex items-center gap-1 text-[11.5px] text-lime">
                <TrendingUp size={13} />{" "}
                {(() => {
                  const a = trend.slice(-7).reduce((s, p) => s + p.focus, 0);
                  const b = trend.slice(-14, -7).reduce((s, p) => s + p.focus, 0);
                  const delta = b === 0 ? 100 : Math.round(((a - b) / b) * 100);
                  return `${delta >= 0 ? "+" : ""}${delta}%`;
                })()}
              </span>
            </div>
            <div className="mt-3 flex h-24 items-end gap-1.5">
              {trend.slice(-7).map((p) => {
                const max = Math.max(...trend.map((x) => x.focus), 60);
                return (
                  <div key={p.day} className="group flex flex-1 flex-col items-center gap-1.5">
                    <div
                      className="w-full rounded-t-sm bg-gradient-to-t from-[var(--acc)] to-[var(--acc2)] opacity-70 transition-opacity group-hover:opacity-100"
                      style={{ height: `${Math.max(4, (p.focus / max) * 76)}px` }}
                      title={`${p.day}: ${p.focus} min`}
                    />
                    <span className="micro !text-[8px]">
                      {new Date(p.day).getDate()}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </Panel>
      </div>

      {/* ── completed recently ──────────────────────────────── */}
      <div className="xl:col-span-12">
        <Panel label="CLOSED RECENTLY" delay={0.14}>
          <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
            {data.tasks
              .filter((t) => t.completed)
              .slice(0, 6)
              .map((t) => (
                <div key={t.id} className="flex items-center gap-2.5 bg-[var(--c-panel)] px-4 py-3">
                  <CheckCircle2 size={15} className="shrink-0 text-lime" />
                  <span className="truncate text-[12.5px] text-dim line-through">{t.title}</span>
                </div>
              ))}
            {!data.tasks.some((t) => t.completed) && (
              <p className="bg-[var(--c-panel)] px-4 py-6 text-[12.5px] text-dim">
                Nothing closed yet today — tick off a task and it lands here.
              </p>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function ScoreDial({ score }: { score: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-[76px] w-[76px] shrink-0">
      <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90">
        <circle cx="38" cy="38" r={r} fill="none" stroke="var(--c-line)" strokeWidth="6" />
        <motion.circle
          cx="38"
          cy="38"
          r={r}
          fill="none"
          stroke="url(#scoregrad)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (score / 100) * c }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
        <defs>
          <linearGradient id="scoregrad" x1="0" y1="0" x2="76" y2="76">
            <stop stopColor="#4D8DFF" />
            <stop offset="1" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="num text-[19px] font-medium">{score}</span>
      </div>
    </div>
  );
}

export type { Bootstrap };
