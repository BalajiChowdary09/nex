"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useState } from "react";
import { Chip, Panel, Stat, StatStrip } from "@/preview/ui";
import { useStore } from "@/preview/store";
import {
  categoryLoad,
  completionRate,
  focusMinutesOn,
  lastDays,
  prioritySplit,
  prettyDay,
  series,
  todayKey,
} from "@/lib/stats";

const AXIS = { stroke: "var(--c-faint)", fontSize: 10, fontFamily: "IBM Plex Mono, monospace" };

function ChartTip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="panel rounded-md px-3 py-2 shadow-xl">
      <p className="micro">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} className="num mt-1 text-[12px]" style={{ color: p.color ?? p.fill }}>
          {p.name}: {p.value}
        </p>
      ))}
    </div>
  );
}

export function AnalyticsView() {
  const { data } = useStore();
  const [range, setRange] = useState<7 | 14 | 30>(14);
  if (!data) return null;

  const today = todayKey();
  const pts = series(data, range);
  const chart = pts.map((p) => ({
    ...p,
    label: new Date(p.day).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
  }));

  const focusTotal = pts.reduce((s, p) => s + p.focus, 0);
  const doneTotal = pts.reduce((s, p) => s + p.done, 0);
  const avgFocus = Math.round(focusTotal / range);
  const best = pts.reduce((a, b) => (b.focus > a.focus ? b : a), pts[0]);
  const split = prioritySplit(data.tasks);
  const cats = categoryLoad(data.tasks).slice(0, 6);
  const radar = cats.map((c) => ({
    subject: c.name.slice(0, 10),
    minutes: c.minutes,
    closed: c.done * 30,
  }));

  const weekly = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const day = shiftBack(6 - i);
    const row = pts.find((p) => p.day === day);
    return {
      day: new Date(day).toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2),
      done: row?.done ?? 0,
      created: row?.created ?? 0,
    };
  });

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {[7, 14, 30].map((r) => (
            <Chip key={r} active={range === r} onClick={() => setRange(r as 7 | 14 | 30)}>
              {r} days
            </Chip>
          ))}
        </div>
        <p className="micro">
          WINDOW {pts[0].day} → {pts[pts.length - 1].day} · SAMPLED DAILY
        </p>
      </div>

      <StatStrip>
        <Stat label="FOCUS IN WINDOW" value={focusTotal} unit="min" delay={0.02} accent />
        <Stat
          label="DAILY AVERAGE"
          value={avgFocus}
          unit="min"
          delay={0.06}
          foot={`Peak ${best ? best.focus : 0} min on ${best ? prettyDay(best.day) : "—"}`}
        />
        <Stat label="TASKS CLOSED" value={doneTotal} delay={0.1} foot={`${completionRate(data.tasks)}% lifetime completion`} />
        <Stat
          label="OPEN / OVERDUE"
          value={`${data.tasks.filter((t) => !t.completed).length}`}
          delay={0.14}
          foot={`${data.tasks.filter((t) => !t.completed && t.dueDate && t.dueDate < today).length} past due`}
        />
      </StatStrip>

      {/* ── main telemetry ─────────────────────────────────── */}
      <Panel label={`FOCUS MINUTES VS TASKS CLOSED · ${range}D`} delay={0.06}>
        <div className="h-[280px] px-2 py-4 pr-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chart} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="gFocus" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4D8DFF" stopOpacity={0.55} />
                  <stop offset="100%" stopColor="#4D8DFF" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gDone" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8B5CF6" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="#8B5CF6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--c-line)" strokeDasharray="2 4" vertical={false} />
              <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--c-line)" }} minTickGap={22} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} width={44} />
              <Tooltip content={<ChartTip />} cursor={{ stroke: "var(--c-line)" }} />
              <Area type="monotone" dataKey="focus" name="Focus min" stroke="#4D8DFF" strokeWidth={2} fill="url(#gFocus)" />
              <Area type="monotone" dataKey="done" name="Closed" stroke="#8B5CF6" strokeWidth={2} fill="url(#gDone)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel label="OPEN TASKS BY PRIORITY" delay={0.1}>
          <div className="h-[240px] px-2 py-3">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={split.filter((s) => s.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={3}
                  stroke="none"
                >
                  {split
                    .filter((s) => s.value > 0)
                    .map((s) => (
                      <Cell key={s.name} fill={s.fill} />
                    ))}
                </Pie>
                <Tooltip content={<ChartTip />} />
                <Legend
                  verticalAlign="bottom"
                  height={30}
                  formatter={(v) => (
                    <span style={{ color: "var(--c-dim)", fontSize: 11 }}>{v}</span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="border-t border-line px-4 py-3">
            <p className="micro">TOTAL OPEN</p>
            <p className="num mt-1 text-[20px]">{split.reduce((s, x) => s + x.value, 0)} tasks</p>
          </div>
        </Panel>

        <Panel label="WEEKLY THROUGHPUT" delay={0.14}>
          <div className="h-[240px] px-2 py-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekly} barGap={3}>
                <CartesianGrid stroke="var(--c-line)" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="day" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--c-line)" }} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} width={30} allowDecimals={false} />
                <Tooltip content={<ChartTip />} cursor={{ fill: "var(--c-glass)" }} />
                <Bar dataKey="done" name="Closed" fill="#4D8DFF" radius={[3, 3, 0, 0]} />
                <Bar dataKey="created" name="Created" fill="#8B5CF6" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="border-t border-line px-4 py-3">
            <p className="micro">7-DAY NET</p>
            <p className="num mt-1 text-[20px]">
              {weekly.reduce((s, w) => s + w.done - w.created, 0) >= 0 ? "+" : ""}
              {weekly.reduce((s, w) => s + w.done - w.created, 0)}{" "}
              <span className="text-[11px] text-faint">closed − created</span>
            </p>
          </div>
        </Panel>

        <Panel label="CATEGORY LOAD (MIN)" delay={0.18}>
          <div className="h-[240px] px-2 py-3">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radar} outerRadius="72%">
                <PolarGrid stroke="var(--c-line)" />
                <PolarAngleAxis dataKey="subject" tick={AXIS} />
                <PolarRadiusAxis tick={AXIS} axisLine={false} />
                <Radar dataKey="minutes" name="Minutes" stroke="#22D3EE" fill="#22D3EE" fillOpacity={0.35} />
                <Radar dataKey="closed" name="Closed ×30" stroke="#8B5CF6" fill="#8B5CF6" fillOpacity={0.22} />
                <Tooltip content={<ChartTip />} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <div className="border-t border-line px-4 py-3">
            <p className="micro">HEAVIEST CATEGORY</p>
            <p className="mt-1 text-[13px]">{cats[0]?.name ?? "—"} · {cats[0]?.minutes ?? 0} min</p>
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel label="HABIT CHECK-INS PER DAY" delay={0.2}>
          <div className="h-[220px] px-2 py-3 pr-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart.slice(-14)}>
                <CartesianGrid stroke="var(--c-line)" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--c-line)" }} minTickGap={16} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} width={30} allowDecimals={false} />
                <Tooltip content={<ChartTip />} cursor={{ fill: "var(--c-glass)" }} />
                <Bar dataKey="habits" name="Check-ins" fill="#3DDC97" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel label={`${range}-DAY LEDGER`} delay={0.24}>
          <div className="max-h-[220px] overflow-y-auto">
            <table className="w-full">
              <thead className="sticky top-0 bg-[var(--c-panel)]">
                <tr className="border-b border-line">
                  <th className="micro px-4 py-2 text-left">DAY</th>
                  <th className="micro px-2 py-2 text-right">FOCUS</th>
                  <th className="micro px-2 py-2 text-right">CLOSED</th>
                  <th className="micro px-4 py-2 text-right">HABITS</th>
                </tr>
              </thead>
              <tbody>
                {[...pts].reverse().map((p) => (
                  <tr key={p.day} className="border-b border-line/60 transition-colors hover:bg-[var(--c-glass-2)]">
                    <td className="num px-4 py-2 text-[12px]">{prettyDay(p.day)}</td>
                    <td className="num px-2 py-2 text-right text-[12px] text-acc">{p.focus}m</td>
                    <td className="num px-2 py-2 text-right text-[12px]">{p.done}</td>
                    <td className="num px-4 py-2 text-right text-[12px] text-lime">{p.habits}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <p className="micro">
        SOURCE: focus_sessions · tasks.completed_at · habit_logs — SAMPLED FROM {lastDays(range)[0]} TO{" "}
        {todayKey()} · FOCUS TODAY {focusMinutesOn(data.sessions, today)} MIN
      </p>
    </div>
  );
}

function shiftBack(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
