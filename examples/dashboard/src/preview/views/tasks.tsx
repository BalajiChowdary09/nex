"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpDown,
  CalendarClock,
  Check,
  ListFilter,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Btn, Chip, Empty, Input, Panel, Select } from "@/preview/ui";
import { useStore } from "@/preview/store";
import { isDueToday, isOverdue, prettyDay, todayKey } from "@/lib/stats";
import type { Task } from "@/db/schema";

type Status = "all" | "active" | "done";
type Sort = "due" | "priority" | "created";

const PRIORITY = { high: "High", med: "Medium", low: "Low" } as const;
const PRIORITY_TONE: Record<string, string> = { high: "#F2A33C", med: "#4D8DFF", low: "#8B5CF6" };
const RANK = { high: 0, med: 1, low: 2 } as const;

const blank = {
  title: "",
  category: "General",
  priority: "med",
  dueDate: todayKey(),
  estimate: "30",
  notes: "",
};

export function TasksView() {
  const { data, update, send, toast } = useStore();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<Status>("all");
  const [priority, setPriority] = useState("all");
  const [sort, setSort] = useState<Sort>("due");
  const [composer, setComposer] = useState(false);
  const [draft, setDraft] = useState({ ...blank });
  const [editing, setEditing] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<Task>>({});

  const list = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    const rows = data.tasks.filter((t) => {
      if (status === "active" && t.completed) return false;
      if (status === "done" && !t.completed) return false;
      if (priority !== "all" && t.priority !== priority) return false;
      if (needle && !`${t.title} ${t.category} ${t.notes ?? ""}`.toLowerCase().includes(needle))
        return false;
      return true;
    });
    rows.sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (sort === "priority")
        return (RANK[a.priority as keyof typeof RANK] ?? 1) - (RANK[b.priority as keyof typeof RANK] ?? 1);
      if (sort === "created") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");
    });
    return rows;
  }, [data, q, status, priority, sort]);

  if (!data) return null;

  const create = async () => {
    if (!draft.title.trim()) return toast("Give the task a title.", { tone: "warn" });
    const res = await send<{ task: Task }>("/api/tasks", "POST", {
      ...draft,
      estimate: Number(draft.estimate) || 25,
    });
    if (!res) return;
    update((d) => ({ ...d, tasks: [res.task, ...d.tasks] }));
    setDraft({ ...blank, title: "" });
    setComposer(false);
    toast("Task added to the queue", { tone: "ok" });
  };

  const toggle = async (t: Task) => {
    const res = await send<{ task: Task }>("/api/tasks/" + t.id, "PATCH", { completed: !t.completed });
    if (!res) return;
    update((d) => ({ ...d, tasks: d.tasks.map((x) => (x.id === t.id ? res.task : x)) }));
    if (res.task.completed) toast("Closed · counted in analytics", { tone: "ok" });
  };

  const saveEdit = async (t: Task) => {
    const res = await send<{ task: Task }>("/api/tasks/" + t.id, "PATCH", editDraft);
    if (!res) return;
    update((d) => ({ ...d, tasks: d.tasks.map((x) => (x.id === t.id ? res.task : x)) }));
    setEditing(null);
    setEditDraft({});
    toast("Task updated", { tone: "ok" });
  };

  const remove = async (t: Task) => {
    const res = await send<{ task: Task }>("/api/tasks/" + t.id, "DELETE");
    if (!res) return;
    update((d) => ({ ...d, tasks: d.tasks.filter((x) => x.id !== t.id) }));
    toast(`Deleted “${t.title.slice(0, 34)}”`, {
      action: {
        label: "Undo",
        run: async () => {
          const restored = await send<{ task: Task }>("/api/tasks", "POST", {
            title: t.title,
            notes: t.notes ?? "",
            priority: t.priority,
            category: t.category,
            dueDate: t.dueDate,
            estimate: t.estimate,
          });
          if (restored)
            update((d) => ({ ...d, tasks: [restored.task, ...d.tasks] }));
          toast("Restored", { tone: "ok" });
        },
      },
    });
  };

  const activeCount = data.tasks.filter((t) => !t.completed).length;
  const doneCount = data.tasks.length - activeCount;

  return (
    <div className="grid gap-4">
      {/* ── control bar ─────────────────────────────────────── */}
      <Panel
        label={`QUEUE · ${list.length} SHOWN`}
        right={
          <Btn variant="primary" size="sm" onClick={() => setComposer((c) => !c)}>
            {composer ? <X size={13} /> : <Plus size={13} />}
            {composer ? "Close" : "New task"}
          </Btn>
        }
      >
        <div className="flex flex-wrap items-center gap-2.5 px-4 py-3">
          <div className="relative min-w-[190px] flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <Input value={q} onChange={setQ} placeholder="Filter by title, category, note…" className="pl-9" />
          </div>

          <div className="flex items-center gap-1.5">
            {(["all", "active", "done"] as Status[]).map((s) => (
              <Chip key={s} active={status === s} onClick={() => setStatus(s)}>
                {s === "all" ? `All ${data.tasks.length}` : s === "active" ? `Active ${activeCount}` : `Done ${doneCount}`}
              </Chip>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <ListFilter size={13} className="text-faint" />
            <Chip active={priority === "high"} onClick={() => setPriority(priority === "high" ? "all" : "high")} tone="#F2A33C">
              High
            </Chip>
            <Chip active={priority === "med"} onClick={() => setPriority(priority === "med" ? "all" : "med")} tone="#4D8DFF">
              Med
            </Chip>
            <Chip active={priority === "low"} onClick={() => setPriority(priority === "low" ? "all" : "low")} tone="#8B5CF6">
              Low
            </Chip>
          </div>

          <div className="flex items-center gap-1.5">
            <ArrowUpDown size={13} className="text-faint" />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="rounded-md border border-line bg-[var(--c-panel)] px-2.5 py-1.5 text-[12px] outline-none focus:border-acc/60"
            >
              <option value="due">By due date</option>
              <option value="priority">By priority</option>
              <option value="created">Newest first</option>
            </select>
          </div>
        </div>

        {/* ── composer ─────────────────────────────────────── */}
        <AnimatePresence initial={false}>
          {composer && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-line bg-[var(--acc-soft)]"
            >
              <div className="grid gap-3 px-4 py-4 md:grid-cols-[2fr_1fr_1fr_1fr_auto]">
                <label className="block">
                  <span className="micro mb-1.5 block">TITLE</span>
                  <Input
                    value={draft.title}
                    onChange={(v) => setDraft({ ...draft, title: v })}
                    placeholder="Ship the auth rate-limit middleware"
                    onKeyDown={(e) => e.key === "Enter" && void create()}
                  />
                </label>
                <label className="block">
                  <span className="micro mb-1.5 block">CATEGORY</span>
                  <Input
                    value={draft.category}
                    onChange={(v) => setDraft({ ...draft, category: v })}
                    placeholder="Engineering"
                  />
                </label>
                <label className="block">
                  <span className="micro mb-1.5 block">PRIORITY</span>
                  <Select
                    value={draft.priority}
                    onChange={(v) => setDraft({ ...draft, priority: v })}
                    options={[
                      { value: "high", label: "High" },
                      { value: "med", label: "Medium" },
                      { value: "low", label: "Low" },
                    ]}
                  />
                </label>
                <label className="block">
                  <span className="micro mb-1.5 block">DUE / MIN</span>
                  <div className="flex gap-2">
                    <Input
                      type="date"
                      value={draft.dueDate}
                      onChange={(v) => setDraft({ ...draft, dueDate: v })}
                    />
                    <Input
                      type="number"
                      min="5"
                      className="w-20"
                      value={draft.estimate}
                      onChange={(v) => setDraft({ ...draft, estimate: v })}
                    />
                  </div>
                </label>
                <div className="flex items-end">
                  <Btn variant="primary" onClick={() => void create()} className="w-full md:w-auto">
                    <Plus size={14} /> Add
                  </Btn>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Panel>

      {/* ── rows ────────────────────────────────────────────── */}
      <Panel label="TASKS">
        {!list.length ? (
          <Empty
            icon={<Check size={20} />}
            title="No tasks match this view"
            hint="Adjust the filters above, or create a new task to fill the queue."
          />
        ) : (
          <ul className="divide-y divide-line">
            <AnimatePresence initial={false}>
              {list.map((t) => (
                <motion.li
                  key={t.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -18, height: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="group"
                >
                  <div className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--c-glass-2)]">
                    <button
                      onClick={() => void toggle(t)}
                      aria-label="Toggle complete"
                      className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border transition-all ${
                        t.completed
                          ? "border-transparent bg-lime text-[#07090F]"
                          : "border-line hover:border-acc"
                      }`}
                    >
                      {t.completed && <Check size={12} strokeWidth={3.5} />}
                    </button>

                    <span
                      className="h-8 w-[3px] shrink-0 rounded-full"
                      style={{ background: PRIORITY_TONE[t.priority ?? "med"], opacity: t.completed ? 0.35 : 1 }}
                    />

                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-[13px] ${t.completed ? "text-faint line-through" : ""}`}>
                        {t.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="micro">{t.category}</span>
                        <span className="micro">· {t.estimate} MIN</span>
                        {t.notes && <span className="micro truncate">· HAS NOTE</span>}
                      </div>
                    </div>

                    <span
                      className={`num hidden shrink-0 rounded px-2 py-1 text-[11px] sm:block ${
                        isOverdue(t)
                          ? "bg-rose/12 text-rose"
                          : isDueToday(t)
                            ? "bg-amber/12 text-amber"
                            : "text-faint"
                      }`}
                    >
                      {t.dueDate ? prettyDay(t.dueDate).toUpperCase() : "NO DATE"}
                    </span>

                    <span className="hidden w-[62px] shrink-0 text-right text-[11px] text-faint sm:block">
                      {PRIORITY[t.priority as keyof typeof PRIORITY] ?? "Medium"}
                    </span>

                    <div className="flex shrink-0 items-center gap-1 opacity-60 transition-opacity group-hover:opacity-100">
                      <button
                        onClick={() => {
                          setEditing(editing === t.id ? null : t.id);
                          setEditDraft({
                            title: t.title,
                            notes: t.notes ?? "",
                            priority: t.priority,
                            category: t.category,
                            dueDate: t.dueDate,
                            estimate: t.estimate,
                          });
                        }}
                        className="rounded p-1.5 text-faint transition-colors hover:bg-[var(--acc-soft)] hover:text-acc"
                        aria-label="Edit"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => void remove(t)}
                        className="rounded p-1.5 text-faint transition-colors hover:bg-rose/10 hover:text-rose"
                        aria-label="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <AnimatePresence>
                    {editing === t.id && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden border-t border-line bg-[var(--c-glass-2)]"
                      >
                        <div className="grid gap-3 px-4 py-4 md:grid-cols-[2fr_1fr_1fr_1fr_auto]">
                          <label className="block">
                            <span className="micro mb-1.5 block">TITLE</span>
                            <Input
                              value={String(editDraft.title ?? "")}
                              onChange={(v) => setEditDraft({ ...editDraft, title: v })}
                            />
                          </label>
                          <label className="block">
                            <span className="micro mb-1.5 block">CATEGORY</span>
                            <Input
                              value={String(editDraft.category ?? "")}
                              onChange={(v) => setEditDraft({ ...editDraft, category: v })}
                            />
                          </label>
                          <label className="block">
                            <span className="micro mb-1.5 block">PRIORITY</span>
                            <Select
                              value={String(editDraft.priority ?? "med")}
                              onChange={(v) => setEditDraft({ ...editDraft, priority: v })}
                              options={[
                                { value: "high", label: "High" },
                                { value: "med", label: "Medium" },
                                { value: "low", label: "Low" },
                              ]}
                            />
                          </label>
                          <label className="block">
                            <span className="micro mb-1.5 block">DUE / MIN</span>
                            <div className="flex gap-2">
                              <Input
                                type="date"
                                value={String(editDraft.dueDate ?? "")}
                                onChange={(v) => setEditDraft({ ...editDraft, dueDate: v || null })}
                              />
                              <Input
                                type="number"
                                className="w-20"
                                value={String(editDraft.estimate ?? 25)}
                                onChange={(v) => setEditDraft({ ...editDraft, estimate: Number(v) || 0 })}
                              />
                            </div>
                          </label>
                          <div className="flex items-end gap-2">
                            <Btn variant="primary" onClick={() => void saveEdit(t)}>
                              <Check size={14} /> Save
                            </Btn>
                            <Btn variant="flat" onClick={() => setEditing(null)}>
                              Cancel
                            </Btn>
                          </div>
                          <label className="block md:col-span-5">
                            <span className="micro mb-1.5 block">NOTES</span>
                            <textarea
                              rows={2}
                              value={String(editDraft.notes ?? "")}
                              onChange={(e) => setEditDraft({ ...editDraft, notes: e.target.value })}
                              placeholder="Context, links, definition of done…"
                              className="w-full resize-none rounded-md border border-line bg-[var(--c-panel)] px-3 py-2 text-[12.5px] outline-none focus:border-acc/60"
                            />
                          </label>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Panel>

      <p className="micro flex items-center gap-2">
        <CalendarClock size={12} /> {activeCount} ACTIVE · {doneCount} CLOSED ·{" "}
        {data.tasks.filter(isOverdue).length} OVERDUE
      </p>
    </div>
  );
}
