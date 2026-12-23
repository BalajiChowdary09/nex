import type { Bootstrap } from "@/components/store";
import type { HabitLog, Task } from "@/db/schema";

export const pad = (n: number) => String(n).padStart(2, "0");

export function keyOf(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey(): string {
  return keyOf(new Date());
}

export function shiftKey(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, m - 1, d, 12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return keyOf(date);
}

export function lastDays(n: number, end = todayKey()): string[] {
  return Array.from({ length: n }, (_, i) => shiftKey(end, -(n - 1 - i)));
}

export function prettyDay(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function weekdayShort(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short" });
}

export function isOverdue(t: Task): boolean {
  return !t.completed && !!t.dueDate && t.dueDate < todayKey();
}

export function isDueToday(t: Task): boolean {
  return !t.completed && t.dueDate === todayKey();
}

export function completionRate(tasks: Task[]): number {
  if (!tasks.length) return 0;
  return Math.round((tasks.filter((t) => t.completed).length / tasks.length) * 100);
}

export function focusMinutesOn(sessions: { startedAt: Date; minutes: number }[], day: string) {
  return sessions
    .filter((s) => keyOf(new Date(s.startedAt)) === day)
    .reduce((sum, s) => sum + (s.minutes || 0), 0);
}

export function activeStreak(data: Bootstrap): number {
  const days = new Set<string>();
  data.sessions.forEach((s) => days.add(keyOf(new Date(s.startedAt))));
  data.tasks.filter((t) => t.completed && t.completedAt).forEach((t) => days.add(keyOf(new Date(t.completedAt as Date))));
  data.habitLogs.forEach((l) => days.add(l.day));
  let streak = 0;
  let cursor = todayKey();
  if (!days.has(cursor)) cursor = shiftKey(cursor, -1); // today still in progress
  while (days.has(cursor)) {
    streak++;
    cursor = shiftKey(cursor, -1);
  }
  return streak;
}

export function habitStreak(logs: HabitLog[], habitId: string): number {
  const days = new Set(logs.filter((l) => l.habitId === habitId).map((l) => l.day));
  let cursor = todayKey();
  if (!days.has(cursor)) cursor = shiftKey(cursor, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor = shiftKey(cursor, -1);
  }
  return streak;
}

export function logsForDay(logs: HabitLog[], day: string): Map<string, HabitLog> {
  return new Map(logs.filter((l) => l.day === day).map((l) => [l.habitId, l]));
}

export type DayPoint = {
  day: string;
  focus: number;
  done: number;
  created: number;
  habits: number;
};

export function series(data: Bootstrap, days: number): DayPoint[] {
  const keys = lastDays(days);
  return keys.map((day) => ({
    day,
    focus: focusMinutesOn(data.sessions, day),
    done: data.tasks.filter((t) => t.completed && t.completedAt && keyOf(new Date(t.completedAt)) === day)
      .length,
    created: data.tasks.filter((t) => t.createdAt && keyOf(new Date(t.createdAt)) === day).length,
    habits: data.habitLogs.filter((l) => l.day === day).length,
  }));
}

export function categoryLoad(tasks: Task[]) {
  const map = new Map<string, { total: number; done: number; minutes: number }>();
  tasks.forEach((t) => {
    const c = t.category || "General";
    const row = map.get(c) ?? { total: 0, done: 0, minutes: 0 };
    row.total++;
    if (t.completed) row.done++;
    row.minutes += t.estimate ?? 0;
    map.set(c, row);
  });
  return [...map.entries()]
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.minutes - a.minutes);
}

export function prioritySplit(tasks: Task[]) {
  const out = [
    { name: "High", value: 0, fill: "#F2A33C" },
    { name: "Medium", value: 0, fill: "#4D8DFF" },
    { name: "Low", value: 0, fill: "#8B5CF6" },
  ];
  tasks.filter((t) => !t.completed).forEach((t) => {
    if (t.priority === "high") out[0].value++;
    else if (t.priority === "low") out[2].value++;
    else out[1].value++;
  });
  return out;
}

export type Briefing = {
  headline: string;
  lines: { tone: "ok" | "warn" | "info"; text: string }[];
  score: number;
  suggestions: { id: string; label: string; detail: string }[];
};

/** Deterministic rule engine — reads the workspace and writes the day's plan. */
export function buildBriefing(data: Bootstrap): Briefing {
  if (!data.tasks.length && !data.events.length && !data.sessions.length && !data.habits.length) return {headline:"Plan your first deadline.",score:0,lines:[{tone:"info",text:"Your workspace is empty. Add a task and choose its due date."}],suggestions:[{id:"tasks",label:"Open tasks",detail:"Choose New task to add a deadline."}]};
  const today = todayKey();
  const overdue = data.tasks.filter(isOverdue);
  const dueToday = data.tasks.filter(isDueToday);
  const open = data.tasks.filter((t) => !t.completed);
  const doneToday = data.tasks.filter(
    (t) => t.completed && t.completedAt && keyOf(new Date(t.completedAt)) === today
  ).length;
  const focusToday = focusMinutesOn(data.sessions, today);
  const logs = logsForDay(data.habitLogs, today);
  const habitsDone = data.habits.filter((h) => (logs.get(h.id)?.value ?? 0) > 0).length;
  const upcoming = data.events
    .filter((e) => e.day >= today)
    .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))[0];
  const load = open.reduce((s, t) => s + (t.estimate ?? 0), 0);
  const highOpen = open.filter((t) => t.priority === "high").length;

  const score = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        46 +
          Math.min(24, doneToday * 8) +
          Math.min(20, Math.round(focusToday / 12)) +
          Math.min(10, habitsDone * 3) -
          overdue.length * 9 -
          Math.max(0, highOpen - 3) * 4
      )
    )
  );

  const lines: Briefing["lines"] = [];
  lines.push({
    tone: doneToday > 0 ? "ok" : "info",
    text:
      doneToday > 0
        ? `${doneToday} item${doneToday > 1 ? "s" : ""} closed today against ${open.length} still open — you are running ${Math.round((doneToday / Math.max(1, doneToday + open.length)) * 100)}% of today's load.`
        : `Nothing closed yet today. ${open.length} open items remain, roughly ${Math.round(load / 60)}h of estimated work.`,
  });

  if (overdue.length) {
    lines.push({
      tone: "warn",
      text: `${overdue.length} overdue — "${overdue[0].title}"${overdue.length > 1 ? ` and ${overdue.length - 1} more` : ""}. Overdue items compound; clear them first.`,
    });
  } else {
    lines.push({ tone: "ok", text: "No overdue items. The queue is clean behind you." });
  }

  if (focusToday >= 50) {
    lines.push({
      tone: "ok",
      text: `${focusToday} focus minutes banked. That is ${Math.round(focusToday / 25)} solid blocks — protect the next one.`,
    });
  } else if (focusToday > 0) {
    lines.push({
      tone: "info",
      text: `${focusToday} focus minutes so far. One 25-min block would put you on the daily target of 75.`,
    });
  } else {
    lines.push({
      tone: "warn",
      text: "No focus sessions logged yet today. The dial is idle — start a block before the inbox sets the agenda.",
    });
  }

  if (upcoming) {
    lines.push({
      tone: "info",
      text:
        upcoming.day === today
          ? `Next on the board: "${upcoming.title}" at ${upcoming.time}.`
          : `Next on the board: "${upcoming.title}" on ${prettyDay(upcoming.day)} at ${upcoming.time}.`,
    });
  }

  const suggestions: Briefing["suggestions"] = [];
  if (overdue.length >= 2) {
    suggestions.push({
      id: "reschedule",
      label: `Reschedule ${overdue.length} overdue tasks`,
      detail: "Push due dates to tomorrow so the queue reflects reality.",
    });
  }
  if (focusToday < 75) {
    suggestions.push({
      id: "focus",
      label: `Start a ${data.user.focusWork}-min focus block`,
      detail: `Dial set to ${data.user.focusWork}/${data.user.focusShort}/${data.user.focusLong}. Session logs automatically.`,
    });
  }
  if (habitsDone < data.habits.length) {
    const missing = data.habits.find((h) => (logs.get(h.id)?.value ?? 0) === 0);
    suggestions.push({
      id: "habit",
      label: missing ? `Log "${missing.name}" for today` : "Review habit grid",
      detail: `${habitsDone}/${data.habits.length} habits checked — keeps the streak machine warm.`,
    });
  }
  if (dueToday.length) {
    suggestions.push({
      id: "tasks",
      label: `Triage ${dueToday.length} due today`,
      detail: "Open the task queue filtered to today's commitments.",
    });
  }
  if (!suggestions.length) {
    suggestions.push({
      id: "analytics",
      label: "Inspect the 14-day trend",
      detail: "Everything is clear — read the curve instead.",
    });
  }

  const hour = new Date().getHours();
  const headline =
    score >= 78
      ? "Console nominal — push the hard item now."
      : score >= 55
        ? "Steady. One deep block changes the day."
        : overdue.length
          ? "Debt accumulating — triage before you build."
          : "Cold start. Pick one thing and light it up.";

  void hour;

  return { headline, lines, score, suggestions: suggestions.slice(0, 3) };
}
