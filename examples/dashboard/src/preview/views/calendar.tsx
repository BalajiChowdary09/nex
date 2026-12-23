"use client";

import { motion } from "framer-motion";
import {
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { Btn, Chip, Input, Panel, Select } from "@/preview/ui";
import { useStore } from "@/preview/store";
import { keyOf, prettyDay, shiftKey, todayKey } from "@/lib/stats";
import type { EventRow } from "@/db/schema";

const KINDS = [
  { value: "meeting", label: "Meeting", color: "#4D8DFF" },
  { value: "deep", label: "Deep work", color: "#8B5CF6" },
  { value: "reminder", label: "Reminder", color: "#F2A33C" },
  { value: "event", label: "Event", color: "#3DDC97" },
];

const kindColor = (k: string) => KINDS.find((x) => x.value === k)?.color ?? "#4D8DFF";

export function CalendarView() {
  const { data, update, send, toast } = useStore();
  const today = todayKey();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [selected, setSelected] = useState(today);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ title: "", time: "09:00", kind: "event", notes: "" });
  const [editing, setEditing] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<EventRow>>({});

  if (!data) return null;

  const first = new Date(cursor.y, cursor.m, 1);
  const startPad = (first.getDay() + 6) % 7; // Monday-first grid
  const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: startPad }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => keyOf(new Date(cursor.y, cursor.m, i + 1))),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const eventsOn = (day: string) =>
    data.events.filter((e) => e.day === day).sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""));

  const shiftMonth = (n: number) => {
    const d = new Date(cursor.y, cursor.m + n, 1);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
  };

  const create = async () => {
    if (!draft.title.trim()) return toast("Give the reminder a title.", { tone: "warn" });
    const res = await send<{ event: EventRow }>("/api/events", "POST", { ...draft, day: selected });
    if (!res) return;
    update((d) => ({ ...d, events: [...d.events, res.event] }));
    setDraft({ title: "", time: "09:00", kind: "event", notes: "" });
    setAdding(false);
    toast(`Reminder set for ${prettyDay(selected)}`, { tone: "ok" });
  };

  const remove = async (e: EventRow) => {
    const res = await send("/api/events/" + e.id, "DELETE");
    if (!res) return;
    update((d) => ({ ...d, events: data.events.filter((x) => x.id !== e.id) }));
    toast(`Removed “${e.title}”`);
  };

  const saveEdit = async (e: EventRow) => {
    const res = await send<{ event: EventRow }>("/api/events/" + e.id, "PATCH", editDraft);
    if (!res) return;
    update((d) => ({ ...d, events: d.events.map((x) => (x.id === e.id ? res.event : x)) }));
    setEditing(null);
    toast("Event updated", { tone: "ok" });
  };

  const agenda = eventsOn(selected);
  const monthLabel = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const totalThisMonth = data.events.filter((e) =>
    e.day.startsWith(`${cursor.y}-${String(cursor.m + 1).padStart(2, "0")}`)
  ).length;

  return (
    <div className="grid gap-4 xl:grid-cols-12">
      {/* ── month board ─────────────────────────────────────── */}
      <div className="xl:col-span-8">
        <Panel
          label={`${monthLabel.toUpperCase()} · ${totalThisMonth} ENTRIES`}
          right={
            <div className="flex items-center gap-1.5">
              <Btn variant="flat" size="sm" onClick={() => setSelected(today)}>
                Today
              </Btn>
              <button
                onClick={() => shiftMonth(-1)}
                className="rounded-md border border-line p-1.5 text-dim transition-colors hover:border-acc/60 hover:text-acc"
                aria-label="Previous month"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                onClick={() => shiftMonth(1)}
                className="rounded-md border border-line p-1.5 text-dim transition-colors hover:border-acc/60 hover:text-acc"
                aria-label="Next month"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          }
        >
          <div className="grid grid-cols-7 border-b border-line">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="micro px-2 py-2 text-center">
                {d.slice(0, 1)}
                <span className="hidden sm:inline">{d.slice(1)}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-px bg-line">
            {cells.map((day, i) => {
              if (!day) return <div key={`e${i}`} className="min-h-[74px] bg-[var(--c-panel)] opacity-40" />;
              const evs = eventsOn(day);
              const isToday = day === today;
              const isSel = day === selected;
              return (
                <button
                  key={day}
                  onClick={() => {
                    setSelected(day);
                    setEditing(null);
                  }}
                  className={`relative min-h-[74px] bg-[var(--c-panel)] p-2 text-left transition-colors ${
                    isSel ? "bg-[var(--acc-soft)]" : "hover:bg-[var(--c-glass-2)]"
                  }`}
                  style={isSel ? { boxShadow: "inset 0 0 0 1px var(--acc)" } : undefined}
                >
                  <span
                    className={`num inline-grid h-6 w-6 place-items-center rounded-full text-[11.5px] ${
                      isToday
                        ? "bg-gradient-to-br from-[var(--acc)] to-[var(--acc2)] font-semibold text-white"
                        : "text-dim"
                    }`}
                  >
                    {new Date(day).getDate()}
                  </span>
                  <div className="mt-1 space-y-1">
                    {evs.slice(0, 2).map((e) => (
                      <span
                        key={e.id}
                        className="flex items-center gap-1 truncate rounded-[3px] px-1 py-[1px] text-[10px] leading-tight"
                        style={{ background: `${kindColor(e.kind ?? "event")}1f`, color: kindColor(e.kind ?? "event") }}
                      >
                        <span
                          className="h-1 w-1 shrink-0 rounded-full"
                          style={{ background: kindColor(e.kind ?? "event") }}
                        />
                        <span className="truncate">{e.title}</span>
                      </span>
                    ))}
                    {evs.length > 2 && (
                      <span className="micro block !text-[8.5px]">+{evs.length - 2} MORE</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 px-4 py-3">
            {KINDS.map((k) => (
              <span key={k.value} className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: k.color }} />
                <span className="micro">{k.label.toUpperCase()}</span>
              </span>
            ))}
            <span className="micro ml-auto">MONDAY-FIRST · CLICK A DAY TO OPEN ITS AGENDA</span>
          </div>
        </Panel>
      </div>

      {/* ── agenda rail ─────────────────────────────────────── */}
      <div className="xl:col-span-4">
        <Panel
          label={`AGENDA · ${prettyDay(selected).toUpperCase()}`}
          right={
            <Btn variant="primary" size="sm" onClick={() => setAdding((a) => !a)}>
              {adding ? <X size={13} /> : <Plus size={13} />}
            </Btn>
          }
        >
          {adding && (
            <div className="space-y-2.5 border-b border-line bg-[var(--acc-soft)] px-4 py-4">
              <Input
                value={draft.title}
                onChange={(v) => setDraft({ ...draft, title: v })}
                placeholder="Design sync — console v2"
                onKeyDown={(e) => e.key === "Enter" && void create()}
              />
              <div className="grid grid-cols-2 gap-2.5">
                <Input type="time" value={draft.time} onChange={(v) => setDraft({ ...draft, time: v })} />
                <Select
                  value={draft.kind}
                  onChange={(v) => setDraft({ ...draft, kind: v })}
                  options={KINDS.map((k) => ({ value: k.value, label: k.label }))}
                />
              </div>
              <textarea
                rows={2}
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                placeholder="Notes / location / link…"
                className="w-full resize-none rounded-md border border-line bg-[var(--c-panel)] px-3 py-2 text-[12.5px] outline-none focus:border-acc/60"
              />
              <div className="flex gap-2">
                <Btn variant="primary" size="sm" onClick={() => void create()} className="flex-1">
                  <Bell size={13} /> Save reminder
                </Btn>
                <Btn variant="flat" size="sm" onClick={() => setAdding(false)}>
                  Cancel
                </Btn>
              </div>
            </div>
          )}

          <ul className="divide-y divide-line">
            {agenda.map((e, i) => (
              <motion.li
                key={e.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04, duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="group px-4 py-3"
              >
                {editing === e.id ? (
                  <div className="space-y-2.5">
                    <Input
                      value={String(editDraft.title ?? "")}
                      onChange={(v) => setEditDraft({ ...editDraft, title: v })}
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <Input
                        type="time"
                        value={String(editDraft.time ?? "09:00")}
                        onChange={(v) => setEditDraft({ ...editDraft, time: v })}
                      />
                      <Select
                        value={String(editDraft.kind ?? "event")}
                        onChange={(v) => setEditDraft({ ...editDraft, kind: v })}
                        options={KINDS.map((k) => ({ value: k.value, label: k.label }))}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Btn variant="primary" size="sm" onClick={() => void saveEdit(e)}>
                        Save
                      </Btn>
                      <Btn variant="flat" size="sm" onClick={() => setEditing(null)}>
                        Cancel
                      </Btn>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-3">
                    <span
                      className="mt-1 h-full w-[3px] shrink-0 rounded-full"
                      style={{ background: kindColor(e.kind ?? "event"), minHeight: 34 }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="num text-[12.5px] font-medium text-acc">{e.time}</span>
                        <span className="truncate text-[13px]">{e.title}</span>
                      </div>
                      <p className="micro mt-1">
                        {(KINDS.find((k) => k.value === e.kind)?.label ?? "Event").toUpperCase()}
                        {e.day !== selected ? ` · ${prettyDay(e.day)}` : ""}
                      </p>
                      {e.notes && (
                        <p className="mt-1.5 text-[11.5px] leading-relaxed text-dim">{e.notes}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        onClick={() => {
                          setEditing(e.id);
                          setEditDraft({ title: e.title, time: e.time, kind: e.kind, notes: e.notes });
                        }}
                        className="rounded p-1.5 text-faint hover:text-acc"
                        aria-label="Edit"
                      >
                        <Clock size={13} />
                      </button>
                      <button
                        onClick={() => void remove(e)}
                        className="rounded p-1.5 text-faint hover:text-rose"
                        aria-label="Delete"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                )}
              </motion.li>
            ))}
            {!agenda.length && (
              <li className="px-4 py-10 text-center">
                <CalendarDays size={22} className="mx-auto text-faint" />
                <p className="mt-3 text-[12.5px] text-dim">
                  Nothing scheduled on {prettyDay(selected)}.
                </p>
                <Btn variant="ghost" size="sm" className="mt-3" onClick={() => setAdding(true)}>
                  <Plus size={13} /> Add a reminder
                </Btn>
              </li>
            )}
          </ul>
        </Panel>

        <Panel label="UP NEXT" className="mt-4" delay={0.06}>
          <ul className="divide-y divide-line">
            {data.events
              .filter((e) => e.day >= today)
              .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))
              .slice(0, 5)
              .map((e) => (
                <li key={e.id} className="flex items-center gap-3 px-4 py-2.5">
                  <Sparkles size={13} style={{ color: kindColor(e.kind ?? "event") }} />
                  <span className="min-w-0 flex-1 truncate text-[12.5px]">{e.title}</span>
                  <span className="micro shrink-0">
                    {e.day === today ? "TODAY" : prettyDay(e.day).toUpperCase()} · {e.time}
                  </span>
                </li>
              ))}
            {!data.events.some((e) => e.day >= today) && (
              <li className="px-4 py-6 text-center text-[12.5px] text-dim">
                No upcoming entries — the horizon is clear.
              </li>
            )}
          </ul>
          <div className="border-t border-line px-4 py-3">
            <div className="flex flex-wrap gap-1.5">
              <Chip active={false} onClick={() => setSelected(shiftKey(today, 1))}>
                Tomorrow
              </Chip>
              <Chip active={false} onClick={() => setSelected(shiftKey(today, 7))}>
                +1 week
              </Chip>
              <Chip active={false} onClick={() => setSelected(today)}>
                Back to today
              </Chip>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
