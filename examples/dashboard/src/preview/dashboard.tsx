"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  CalendarDays,
  Flame,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Moon,
  NotebookPen,
  Search,
  Settings2,
  Sun,
  Timer,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Cosmos } from "@/preview/cosmos";
import { NexoraMark } from "@/preview/mark";
import { StoreProvider, applyTheme, useStore } from "@/preview/store";
import { activeStreak, prettyDay, todayKey } from "@/lib/stats";
import { AnalyticsView } from "@/preview/views/analytics";
import { CalendarView } from "@/preview/views/calendar";
import { FocusView } from "@/preview/views/focus";
import { HabitsView } from "@/preview/views/habits";
import { NotesView } from "@/preview/views/notes";
import { Overview } from "@/preview/views/overview";
import {Account} from "./account";
import {ShieldCheck,History} from "lucide-react";
import { SettingsView } from "@/preview/views/settings";
import { TasksView } from "@/preview/views/tasks";

const EASE = [0.22, 1, 0.36, 1] as const;

export type ViewKey =
  | "overview"
  | "tasks"
  | "focus"
  | "habits"
  | "calendar"
  | "analytics"
  | "notes"
  | "history" | "privacy" | "settings";

const NAV: { key: ViewKey; label: string; icon: typeof LayoutDashboard; title: string; sub: string }[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard, title: "Overview", sub: "Daily instrument readout" },
  { key: "tasks", label: "Tasks", icon: ListChecks, title: "Task Queue", sub: "CRUD · priority · due-date triage" },
  { key: "focus", label: "Focus", icon: Timer, title: "Focus Dial", sub: "Pomodoro cycles logged to history" },
  { key: "habits", label: "Habits", icon: Flame, title: "Habit Grid", sub: "30-day heat map · streak engine" },
  { key: "calendar", label: "Calendar", icon: CalendarDays, title: "Calendar", sub: "Month board · reminders & meetings" },
  { key: "analytics", label: "Analytics", icon: BarChart3, title: "Analytics", sub: "14-day productivity telemetry" },
  { key: "notes", label: "Notes", icon: NotebookPen, title: "Notes", sub: "Auto-saving scratch buffer" },
  { key:"history",label:"History",title:"History",sub:"Recent changes",icon:History },
  { key:"privacy",label:"Privacy",title:"Privacy",sub:"Data controls",icon:ShieldCheck },
  { key: "settings", label: "Settings", icon: Settings2, title: "Settings", sub: "Profile · theme · data export" },
];

export function Dashboard() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}

function Shell() {
  const { data, ready, error, toasts, dismiss, logout, update, send } = useStore();
  const current=()=>NAV.find(i=>i.key===location.hash.slice(1))?.key||"overview";
  const [view, setView] = useState<ViewKey>(current);
  useEffect(()=>{const sync=()=>{setView(current());setMenu(false);window.scrollTo(0,0)};window.addEventListener("hashchange",sync);return()=>window.removeEventListener("hashchange",sync)},[]);
  useEffect(()=>{document.title=NAV.find(i=>i.key===view)?.title+" · NEXORA"},[view]);
  const [theme, setTheme] = useState("dark");
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (data) setTheme(data.user.theme ?? "dark");
  }, [data]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle || !data) return { tasks: [], notes: [], events: [] };
    return {
      tasks: data.tasks.filter((t) => t.title.toLowerCase().includes(needle)).slice(0, 4),
      notes: data.notes
        .filter((n) => `${n.title ?? ""} ${n.body ?? ""}`.toLowerCase().includes(needle))
        .slice(0, 3),
      events: data.events.filter((e) => e.title.toLowerCase().includes(needle)).slice(0, 3),
    };
  }, [q, data]);

  const streak = data ? activeStreak(data) : 0;
  const meta = NAV.find((n) => n.key === view)!;

  async function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    applyTheme(next, data?.user.accent ?? "blue");
    const res = await send<{ user: { theme: string } }>("/api/profile", "PATCH", { theme: next });
    if (res) update((d) => ({ ...d, user: { ...d.user, theme: next } }));
  }

  if (!ready) return <BootScreen />;

  if (error || !data) {
    return (
      <div className="grid min-h-screen place-items-center px-6">
        <div className="glass max-w-sm rounded-xl p-8 text-center">
          <p className="micro !text-rose">SESSION ERROR</p>
          <h1 className="mt-3 font-display text-xl font-bold">Could not load workspace</h1>
          <p className="mt-2 text-[13px] text-dim">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-5 rounded-md bg-acc px-4 py-2 text-[13px] font-medium text-white"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const go = (v: ViewKey) => {
    location.hash=v;setMenu(false);setView(v);window.scrollTo(0,0);
    setOpen(false);
    setQ("");
  };

  return (
    <div className="relative min-h-screen">
      <Cosmos />

      {/* ── engraved icon spine ──────────────────────────────── */}
      <nav className="nx-side fixed inset-y-0 left-0 z-30 hidden w-[72px] flex-col items-center border-r border-line bg-[var(--c-panel)]/85 py-4 backdrop-blur-xl md:flex">
        <button
          onClick={() => location.assign("/")}
          className="mb-6 rounded-lg p-1.5 transition-transform hover:scale-105"
          title="NEXORA home"
        >
          <NexoraMark className="h-8 w-8" /><strong>NEXORA</strong>
        </button>

        <div className="flex flex-1 flex-col items-center gap-1">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = view === item.key;
            return (
              <button
                key={item.key}
                onClick={() => go(item.key)}
                aria-current={active?"page":undefined} title={item.title}
                className="group relative flex h-11 w-11 items-center justify-center rounded-lg"
              >
                {active && (
                  <motion.span
                    layoutId="rail-active"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-lg border border-acc/45 bg-[var(--acc-soft)]"
                  />
                )}
                <Icon
                  size={17}
                  className={`relative transition-colors ${
                    active ? "text-acc" : "text-faint group-hover:text-ink"
                  }`}
                />
                <span className="nx-label micro pointer-events-none absolute left-[52px] z-40 hidden whitespace-nowrap rounded border border-line bg-panel px-2 py-1.5 !text-[9px] text-ink shadow-lg group-hover:block">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        <button
          onClick={() => void logout()}
          title="Sign out"
          className="flex h-11 w-11 items-center justify-center rounded-lg text-faint transition-colors hover:bg-rose/10 hover:text-rose"
        >
          <LogOut size={17} />
        </button>
      </nav>

      {/* ── workspace ────────────────────────────────────────── */}
      <div className="nx-body relative z-10 md:pl-[72px]">
        <header className="sticky top-0 z-30 border-b border-line bg-[var(--c-base)]/80 backdrop-blur-xl">
          <div className="flex flex-wrap items-center gap-3 px-4 py-3 md:px-7">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2.5">
                <NexoraMark className="h-5 w-5 md:hidden" />
                <h1 className="truncate font-display text-[17px] font-bold tracking-[-0.01em]">
                  {meta.title}
                </h1>
                <span className="micro hidden lg:inline">/ {meta.sub}</span>
              </div>
            </div>

            {/* global search */}
            <div ref={boxRef} className="relative order-3 w-full sm:order-2 sm:w-[260px]">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
              />
              <input
                value={q}
                onFocus={() => setOpen(true)}
                onChange={(e) => {
                  setQ(e.target.value);
                  setOpen(true);
                }}
                placeholder="Search tasks, notes, events…"
                className="w-full rounded-md border border-line bg-[var(--c-glass-2)] py-2 pl-9 pr-8 text-[12.5px] outline-none transition-colors focus:border-acc/60"
              />
              {q && (
                <button
                  onClick={() => setQ("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-faint hover:text-ink"
                >
                  <X size={13} />
                </button>
              )}
              <AnimatePresence>
                {open && q.trim() && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: EASE }}
                    className="panel absolute left-0 right-0 top-[42px] z-50 overflow-hidden rounded-lg shadow-2xl"
                  >
                    <ResultGroup label="Tasks">
                      {results.tasks.map((t) => (
                        <ResultRow key={t.id} onClick={() => go("tasks")} title={t.title} meta={t.category ?? ""} />
                      ))}
                    </ResultGroup>
                    <ResultGroup label="Notes">
                      {results.notes.map((n) => (
                        <ResultRow key={n.id} onClick={() => go("notes")} title={n.title ?? "Untitled"} meta="note" />
                      ))}
                    </ResultGroup>
                    <ResultGroup label="Calendar">
                      {results.events.map((e) => (
                        <ResultRow
                          key={e.id}
                          onClick={() => go("calendar")}
                          title={e.title}
                          meta={prettyDay(e.day)}
                        />
                      ))}
                    </ResultGroup>
                    {!results.tasks.length && !results.notes.length && !results.events.length && (
                      <p className="px-3 py-4 text-center text-[12px] text-faint">
                        No records match “{q}”
                      </p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="order-2 flex items-center gap-2 sm:order-3">
              <span className="hidden items-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 sm:flex">
                <Flame size={13} className="text-amber" />
                <span className="num text-[12px] font-medium">{streak}</span>
                <span className="micro !text-[8.5px]">DAY STREAK</span>
              </span>

              <button
                onClick={() => void toggleTheme()}
                title="Toggle theme"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-line text-dim transition-colors hover:border-acc/50 hover:text-acc"
              >
                {theme === "light" ? <Moon size={15} /> : <Sun size={15} />}
              </button>

              <div className="relative">
                <button
                  aria-label="Account menu" onClick={() => setMenu((m) => !m)}
                  className="flex items-center gap-2 rounded-md border border-line py-1 pl-1 pr-2.5 transition-colors hover:border-acc/50"
                >
                  <Avatar name={data.user.name} hue={data.user.avatarHue ?? 214} size={26} />
                  <span className="hidden text-[12.5px] font-medium sm:inline">
                    {data.user.name.split(" ")[0]}
                  </span>
                </button>
                <AnimatePresence>
                  {menu && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16, ease: EASE }}
                      className="panel absolute right-0 top-[42px] z-50 w-56 overflow-hidden rounded-lg shadow-2xl"
                    >
                      <div className="border-b border-line px-3.5 py-3">
                        <p className="truncate text-[13px] font-medium">{data.user.name}</p>
                        <p className="truncate text-[11.5px] text-dim">{data.user.email}</p>
                        <p className="micro mt-1.5">{data.user.title}</p>
                      </div>
                      <MenuRow icon={<History size={14}/>} label="Activity history" onClick={()=>go("history")}/>
                      <MenuRow icon={<ShieldCheck size={14}/>} label="Privacy & data" onClick={()=>go("privacy")}/>
                      <MenuRow icon={<Settings2 size={14} />}
                        label="Profile & settings"
                        onClick={() => {
                          go("settings");
                          setMenu(false);
                        }}
                      />
                      <MenuRow
                        icon={<LogOut size={14} />}
                        label="Sign out"
                        danger
                        onClick={() => void logout()}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </header>

        <main className="px-4 pb-28 pt-5 md:px-7 md:pb-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: EASE }}
            >
              {view === "overview" && <Overview onNavigate={go} />}
              {view === "tasks" && <TasksView />}
              {view === "focus" && <FocusView />}
              {view === "habits" && <HabitsView />}
              {view === "calendar" && <CalendarView />}
              {view === "analytics" && <AnalyticsView />}
              {view === "notes" && <NotesView />}
              {view === "settings" && <SettingsView />}
              {(view==="history"||view==="privacy")&&<Account privacy={view==="privacy"} go={go}/>}
            </motion.div>
          </AnimatePresence>
        <footer className="nx-foot"><a href="/">NEXORA</a><a href="#privacy">Privacy</a><a href="#history">History</a><a href="#settings">Settings</a></footer>
        </main>
      </div>

      {/* ── mobile spine ─────────────────────────────────────── */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex overflow-x-auto border-t border-line bg-[var(--c-panel)]/95 backdrop-blur-xl md:hidden">
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = view === item.key;
          return (
            <button
              key={item.key}
              onClick={() => go(item.key)}
              className={`relative flex min-w-[62px] flex-1 flex-col items-center gap-1 px-1 py-2.5 ${
                active ? "text-acc" : "text-faint"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="rail-active-mobile"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  className="absolute inset-x-2 top-0 h-[2px] rounded-full bg-acc"
                />
              )}
              <Icon size={16} />
              <span className="micro !text-[8px] !tracking-[0.1em]">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ── toast rail ───────────────────────────────────────── */}
      <div className="pointer-events-none fixed bottom-20 right-4 z-50 flex flex-col items-end gap-2 md:bottom-5 md:right-5">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, x: 24, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.97 }}
              transition={{ duration: 0.22, ease: EASE }}
              className="panel pointer-events-auto flex max-w-[340px] items-center gap-3 rounded-lg px-3.5 py-2.5 shadow-2xl"
              style={{
                borderColor: t.tone === "warn" ? "rgba(255,107,154,.5)" : undefined,
              }}
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{
                  background:
                    t.tone === "warn" ? "#FF6B9A" : t.tone === "ok" ? "#3DDC97" : "var(--acc)",
                }}
              />
              <span className="text-[12.5px] leading-snug">{t.text}</span>
              {t.action && (
                <button
                  onClick={() => {
                    t.action?.run();
                    dismiss(t.id);
                  }}
                  className="ml-auto shrink-0 text-[12px] font-medium text-acc hover:underline"
                >
                  {t.action.label}
                </button>
              )}
              <button
                onClick={() => dismiss(t.id)}
                className="shrink-0 text-faint hover:text-ink"
                aria-label="Dismiss"
              >
                <X size={13} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function Avatar({ name, hue, size = 30 }: { name: string; hue: number; size?: number }) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      className="num inline-grid shrink-0 place-items-center rounded-full font-semibold text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.38,
        background: `linear-gradient(140deg, hsl(${hue} 78% 58%), hsl(${(hue + 48) % 360} 72% 44%))`,
        boxShadow: `0 0 0 1px rgba(255,255,255,.12), 0 4px 14px -6px hsl(${hue} 78% 58%)`,
      }}
    >
      {initials}
    </span>
  );
}

function MenuRow({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[12.5px] transition-colors hover:bg-[var(--c-glass)] ${
        danger ? "text-rose" : "text-ink"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function ResultGroup({ label, children }: { label: string; children: React.ReactNode }) {
  const items = Array.isArray(children) ? children.filter(Boolean) : children ? [children] : [];
  if (!items.length) return null;
  return (
    <div className="border-b border-line last:border-0">
      <p className="micro px-3 pb-1 pt-2.5">{label}</p>
      {items}
    </div>
  );
}

function ResultRow({ title, meta, onClick }: { title: string; meta: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-[var(--acc-soft)]"
    >
      <span className="truncate text-[12.5px]">{title}</span>
      <span className="micro shrink-0">{meta}</span>
    </button>
  );
}

function BootScreen() {
  return (
    <div className="relative grid min-h-screen place-items-center">
      <Cosmos />
      <div className="relative z-10 text-center">
        <NexoraMark className="mx-auto h-12 w-12 animate-pulse" />
        <p className="micro mt-4">INITIALIZING CONSOLE · {todayKey()}</p>
        <div className="mx-auto mt-4 h-[2px] w-44 overflow-hidden rounded-full bg-line">
          <div className="sweep relative h-full w-1/2 bg-acc" />
        </div>
      </div>
    </div>
  );
}
