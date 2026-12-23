"use client";

import { motion } from "framer-motion";
import { Activity, Book, Droplets, Flame, Pen, Plus, Smartphone, Target, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Btn, Chip, Input, Panel } from "@/preview/ui";
import { useStore } from "@/preview/store";
import { habitStreak, lastDays, shiftKey, todayKey } from "@/lib/stats";
import type { Habit } from "@/db/schema";

const ICONS: Record<string, typeof Target> = {
  target: Target,
  droplets: Droplets,
  book: Book,
  activity: Activity,
  smartphone: Smartphone,
  pen: Pen,
  circle: Target,
};

const SWATCHES = ["#4D8DFF", "#8B5CF6", "#3DDC97", "#F2A33C", "#FF6B9A", "#22D3EE"];

export function HabitsView() {
  const { data, update, send, toast } = useStore();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: "", unit: "x", target: "1", color: SWATCHES[0], icon: "target" });
  const days = lastDays(30);

  if (!data) return null;

  const logsByDay = (day: string) =>
    new Map(data.habitLogs.filter((l) => l.day === day).map((l) => [l.habitId, l]));

  const toggleDay = async (habit: Habit, day: string) => {
    const res = await send<{ day: string; value: number }>("/api/habits/" + habit.id, "PATCH", { day });
    if (!res) return;
    update((d) => {
      const existing = d.habitLogs.find((l) => l.habitId === habit.id && l.day === day);
      if (res.value === 0) {
        return { ...d, habitLogs: d.habitLogs.filter((l) => l.id !== existing?.id) };
      }
      if (existing) {
        return {
          ...d,
          habitLogs: d.habitLogs.map((l) => (l.id === existing.id ? { ...l, value: res.value } : l)),
        };
      }
      return {
        ...d,
        habitLogs: [
          ...d.habitLogs,
          {
            id: crypto.randomUUID(),
            userId: d.user.id,
            habitId: habit.id,
            day,
            value: res.value,
            createdAt: new Date(),
          },
        ],
      };
    });
  };

  const create = async () => {
    if (!draft.name.trim()) return toast("Name the habit first.", { tone: "warn" });
    const res = await send<{ habit: Habit }>("/api/habits", "POST", {
      ...draft,
      target: Number(draft.target) || 1,
    });
    if (!res) return;
    update((d) => ({ ...d, habits: [...d.habits, res.habit] }));
    setDraft({ name: "", unit: "x", target: "1", color: SWATCHES[0], icon: "target" });
    setAdding(false);
    toast("Habit added to the grid", { tone: "ok" });
  };

  const remove = async (h: Habit) => {
    const res = await send("/api/habits/" + h.id, "DELETE");
    if (!res) return;
    update((d) => ({
      ...d,
      habits: d.habits.filter((x) => x.id !== h.id),
      habitLogs: d.habitLogs.filter((l) => l.habitId !== h.id),
    }));
    toast(`"${h.name}" removed`);
  };

  const today = todayKey();
  const todays = logsByDay(today);
  const doneToday = data.habits.filter((h) => todays.get(h.id)?.value).length;
  const overall = data.habits.length
    ? Math.round((doneToday / data.habits.length) * 100)
    : 0;

  return (
    <div className="grid gap-4">
      <Panel
        label={`HABIT GRID · 30 DAYS · ${doneToday}/${data.habits.length} CHECKED TODAY`}
        right={
          <Btn variant="primary" size="sm" onClick={() => setAdding((a) => !a)}>
            {adding ? <X size={13} /> : <Plus size={13} />} {adding ? "Cancel" : "New habit"}
          </Btn>
        }
      >
        {adding && (
          <div className="grid gap-3 border-b border-line bg-[var(--acc-soft)] px-4 py-4 md:grid-cols-[2fr_1fr_1fr_auto]">
            <label className="block">
              <span className="micro mb-1.5 block">HABIT NAME</span>
              <Input
                value={draft.name}
                onChange={(v) => setDraft({ ...draft, name: v })}
                placeholder="Cold shower"
                onKeyDown={(e) => e.key === "Enter" && void create()}
              />
            </label>
            <label className="block">
              <span className="micro mb-1.5 block">TARGET / UNIT</span>
              <div className="flex gap-2">
                <Input
                  type="number"
                  min="1"
                  className="w-20"
                  value={draft.target}
                  onChange={(v) => setDraft({ ...draft, target: v })}
                />
                <Input value={draft.unit} onChange={(v) => setDraft({ ...draft, unit: v })} placeholder="x" />
              </div>
            </label>
            <div>
              <span className="micro mb-1.5 block">COLOUR</span>
              <div className="flex gap-1.5 pt-1">
                {SWATCHES.map((c) => (
                  <button
                    key={c}
                    onClick={() => setDraft({ ...draft, color: c })}
                    className={`h-6 w-6 rounded-full transition-transform ${
                      draft.color === c ? "scale-110 ring-2 ring-white/70" : "hover:scale-110"
                    }`}
                    style={{ background: c }}
                    aria-label={c}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-end">
              <Btn variant="primary" onClick={() => void create()} className="w-full md:w-auto">
                <Plus size={14} /> Add
              </Btn>
            </div>
          </div>
        )}

        {/* heat grid */}
        <div className="overflow-x-auto px-4 py-4">
          <div className="min-w-[720px]">
            {/* date header */}
            <div className="mb-2 flex gap-[3px] pl-[210px]">
              {days.map((d, i) => (
                <span
                  key={d}
                  className="micro flex-1 text-center !text-[8px] !tracking-normal"
                  style={{ opacity: i % 5 === 0 ? 1 : 0.45 }}
                >
                  {new Date(d).getDate() === 1 || i === 0
                    ? new Date(d).toLocaleDateString(undefined, { month: "short" }).slice(0, 3)
                    : ""}
                </span>
              ))}
            </div>

            <div className="space-y-[3px]">
              {data.habits.map((h, hi) => {
                const Icon = ICONS[h.icon ?? "target"] ?? Target;
                const streak = habitStreak(data.habitLogs, h.id);
                const rowLogs = logsByDay;
                return (
                  <motion.div
                    key={h.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: hi * 0.04, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="group flex items-center gap-3"
                  >
                    <div className="flex w-[210px] shrink-0 items-center gap-2.5 pr-2">
                      <span
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-md"
                        style={{ background: `${(h.color ?? "#4D8DFF")}22`, color: (h.color ?? "#4D8DFF") }}
                      >
                        <Icon size={14} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px]">{h.name}</p>
                        <p className="micro mt-0.5">
                          {streak} DAY STREAK · {h.target}
                          {h.unit}
                        </p>
                      </div>
                      <button
                        onClick={() => void remove(h)}
                        className="shrink-0 rounded p-1 text-faint opacity-0 transition-opacity hover:text-rose group-hover:opacity-100"
                        aria-label="Delete habit"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>

                    <div className="flex flex-1 gap-[3px]">
                      {days.map((d) => {
                        const log = rowLogs(d).get(h.id);
                        const on = (log?.value ?? 0) > 0;
                        const isToday = d === today;
                        const future = d > today;
                        return (
                          <button
                            key={d}
                            disabled={future}
                            onClick={() => void toggleDay(h, d)}
                            title={`${h.name} · ${d}${on ? " ✓" : ""}`}
                            className="h-[26px] flex-1 rounded-[4px] border transition-all hover:scale-[1.18] hover:border-ink disabled:cursor-not-allowed disabled:opacity-30"
                            style={{
                              background: on ? (h.color ?? "#4D8DFF") : "var(--c-glass-2)",
                              borderColor: isToday ? "var(--acc)" : "var(--c-line)",
                              opacity: on ? (future ? 0.3 : 0.9) : 1,
                              boxShadow: isToday ? "0 0 0 1px var(--acc-soft)" : undefined,
                            }}
                          />
                        );
                      })}
                    </div>
                  </motion.div>
                );
              })}
              {!data.habits.length && (
                <p className="py-8 text-center text-[12.5px] text-dim">
                  No habits yet — add one to start the streak machine.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 border-t border-line px-4 py-3">
          <span className="micro">LESS</span>
          {[0, 0.35, 0.6, 0.85, 1].map((o) => (
            <span
              key={o}
              className="h-3.5 w-3.5 rounded-[3px] border border-line"
              style={{ background: o ? `rgba(77,141,255,${o})` : "var(--c-glass-2)" }}
            />
          ))}
          <span className="micro">MORE</span>
          <span className="micro ml-auto">CLICK ANY CELL TO TOGGLE · FUTURE DAYS LOCKED</span>
        </div>
      </Panel>

      <div className="grid gap-4 md:grid-cols-3">
        <Panel label="TODAY'S CHECK-OFF" className="md:col-span-2">
          <div className="grid gap-px bg-line sm:grid-cols-2">
            {data.habits.map((h) => {
              const on = (logsByDay(today).get(h.id)?.value ?? 0) > 0;
              const Icon = ICONS[h.icon ?? "target"] ?? Target;
              return (
                <button
                  key={h.id}
                  onClick={() => void toggleDay(h, today)}
                  className={`flex items-center gap-3 bg-[var(--c-panel)] px-4 py-3.5 text-left transition-colors ${
                    on ? "" : "hover:bg-[var(--c-glass-2)]"
                  }`}
                >
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg transition-all"
                    style={{
                      background: on ? (h.color ?? "#4D8DFF") : "var(--c-glass-2)",
                      color: on ? "#07090F" : "var(--c-faint)",
                      transform: on ? "scale(1)" : "scale(0.94)",
                    }}
                  >
                    <Icon size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px]">{h.name}</span>
                    <span className="micro mt-0.5 block">
                      {habitStreak(data.habitLogs, h.id)} DAY STREAK
                    </span>
                  </span>
                  <span
                    className="num rounded px-2 py-1 text-[11px]"
                    style={{
                      background: on ? `${(h.color ?? "#4D8DFF")}22` : "transparent",
                      color: on ? (h.color ?? "#4D8DFF") : "var(--c-faint)",
                    }}
                  >
                    {on ? "DONE" : "PENDING"}
                  </span>
                </button>
              );
            })}
            {!data.habits.length && (
              <p className="bg-[var(--c-panel)] px-4 py-8 text-center text-[12.5px] text-dim sm:col-span-2">
                Empty grid. Create your first habit above.
              </p>
            )}
          </div>
        </Panel>

        <Panel label="CONSISTENCY">
          <div className="px-4 py-5">
            <p className="num text-[46px] font-medium leading-none text-acc">{overall}%</p>
            <p className="micro mt-2">TODAY'S COMPLETION</p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-line">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-[var(--acc)] to-[var(--acc2)]"
                initial={{ width: 0 }}
                animate={{ width: `${overall}%` }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
            <ul className="mt-5 space-y-2.5">
              {data.habits.slice(0, 4).map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-2">
                  <span className="truncate text-[12px] text-dim">{h.name}</span>
                  <span className="num shrink-0 text-[12px]" style={{ color: (h.color ?? "#4D8DFF") }}>
                    {habitStreak(data.habitLogs, h.id)}d
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-5 border-t border-line pt-3">
              <p className="micro">30-DAY LOG TOTAL</p>
              <p className="num mt-1.5 text-[20px]">
                {data.habitLogs.filter((l) => days.includes(l.day)).length}
                <span className="ml-1 text-[11px] text-faint">check-ins</span>
              </p>
            </div>
          </div>
        </Panel>
      </div>

      <div className="flex flex-wrap gap-2">
        <Chip active={false} onClick={() => undefined}>
          Yesterday: {shiftKey(today, -1)}
        </Chip>
        <Chip active={false} onClick={() => undefined}>
          Grid window: {days[0]} → {days[days.length - 1]}
        </Chip>
      </div>
    </div>
  );
}
