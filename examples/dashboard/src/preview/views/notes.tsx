"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Pin, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Btn, Empty, Input, Panel } from "@/preview/ui";
import { useStore } from "@/preview/store";
import type { Note } from "@/db/schema";

const COLORS = ["#4D8DFF", "#8B5CF6", "#3DDC97", "#F2A33C", "#FF6B9A", "#22D3EE"];

type Status = "idle" | "saving" | "saved" | "error";

export function NotesView() {
  const { data, update, send, toast } = useStore();
  const [selected, setSelected] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const [status, setStatus] = useState<Status>("idle");
  const [savedAt, setSavedAt] = useState<string>("");
  const timer = useRef<number | null>(null);
  const dirty = useRef(false);

  const list = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    const rows = data.notes.filter(
      (n) =>
        !needle ||
        `${n.title ?? ""} ${n.body ?? ""}`.toLowerCase().includes(needle)
    );
    return rows.sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [data, q]);

  const activeId = selected ?? list[0]?.id ?? null;
  const active = data?.notes.find((n) => n.id === activeId) ?? null;

  // load the selected note
  useEffect(() => {
    if (!active) {
      setTitle("");
      setBody("");
      return;
    }
    setTitle(active.title ?? "");
    setBody(active.body ?? "");
    setColor(active.color ?? COLORS[0]);
    dirty.current = false;
    setStatus("idle");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, data?.notes.length]);

  // auto-save, 800ms after the last keystroke
  useEffect(() => {
    if (!activeId || !dirty.current) return;
    setStatus("saving");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      const res = await send<{ note: Note }>("/api/notes/" + activeId, "PATCH", { title, body, color });
      if (!res) {
        setStatus("error");
        return;
      }
      update((d) => ({ ...d, notes: d.notes.map((n) => (n.id === activeId ? res.note : n)) }));
      setStatus("saved");
      setSavedAt(
        new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      );
    }, 800);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, body, color]);

  if (!data) return null;

  const create = async () => {
    const res = await send<{ note: Note }>("/api/notes", "POST", {
      title: "Untitled",
      body: "",
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    });
    if (!res) return;
    update((d) => ({ ...d, notes: [res.note, ...d.notes] }));
    setSelected(res.note.id);
    toast("Note created", { tone: "ok" });
  };

  const remove = async (n: Note) => {
    const res = await send("/api/notes/" + n.id, "DELETE");
    if (!res) return;
    update((d) => ({ ...d, notes: d.notes.filter((x) => x.id !== n.id) }));
    if (selected === n.id) setSelected(null);
    toast("Note deleted");
  };

  const togglePin = async (n: Note) => {
    const res = await send<{ note: Note }>("/api/notes/" + n.id, "PATCH", { pinned: !n.pinned });
    if (!res) return;
    update((d) => ({ ...d, notes: d.notes.map((x) => (x.id === n.id ? res.note : x)) }));
    toast(res.note.pinned ? "Pinned" : "Unpinned");
  };

  const words = body.trim() ? body.trim().split(/\s+/).length : 0;
  const chars = body.length;

  return (
    <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
      {/* ── index ───────────────────────────────────────────── */}
      <Panel
        label={`NOTES · ${list.length}`}
        right={
          <Btn variant="primary" size="sm" onClick={() => void create()}>
            <Plus size={13} /> New
          </Btn>
        }
        className="h-fit"
      >
        <div className="border-b border-line px-3 py-2.5">
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
            <Input value={q} onChange={setQ} placeholder="Search notes…" className="pl-8" />
          </div>
        </div>

        <ul className="max-h-[52vh] divide-y divide-line overflow-y-auto lg:max-h-[62vh]">
          {list.map((n) => {
            const on = n.id === activeId;
            return (
              <li key={n.id}>
                <button
                  onClick={() => setSelected(n.id)}
                  className={`group relative flex w-full flex-col items-start gap-1 px-4 py-3 text-left transition-colors ${
                    on ? "bg-[var(--acc-soft)]" : "hover:bg-[var(--c-glass-2)]"
                  }`}
                >
                  <span
                    className="absolute left-0 top-0 h-full w-[3px]"
                    style={{ background: n.color ?? "#4D8DFF", opacity: on ? 1 : 0.35 }}
                  />
                  <span className="flex w-full items-center gap-2">
                    {n.pinned && <Pin size={11} className="shrink-0 text-acc" />}
                    <span className="truncate text-[13px] font-medium">{n.title || "Untitled"}</span>
                  </span>
                  <span className="line-clamp-2 text-[11.5px] leading-snug text-dim">
                    {n.body?.slice(0, 90) || "Empty note"}
                  </span>
                  <span className="micro mt-0.5">
                    {new Date(n.updatedAt).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </button>
              </li>
            );
          })}
          {!list.length && (
            <li>
              <Empty
                icon={<Plus size={18} />}
                title={q ? "No matches" : "No notes yet"}
                hint={q ? "Try another search term." : "Create a note — it saves as you type."}
              />
            </li>
          )}
        </ul>
      </Panel>

      {/* ── editor ──────────────────────────────────────────── */}
      <Panel
        label={active ? "EDITOR" : "EDITOR · IDLE"}
        right={
          <div className="flex items-center gap-3">
            <AnimatePresence mode="wait">
              <motion.span
                key={status}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                className={`micro flex items-center gap-1.5 ${
                  status === "error" ? "!text-rose" : status === "saved" ? "!text-lime" : ""
                }`}
              >
                {status === "saving" ? (
                  <>
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-acc" /> SAVING…
                  </>
                ) : status === "saved" ? (
                  <>
                    <Check size={11} /> SAVED · {savedAt}
                  </>
                ) : status === "error" ? (
                  "SAVE FAILED"
                ) : (
                  <>
                    <span className="h-1.5 w-1.5 rounded-full bg-faint" /> AUTOSAVE ON
                  </>
                )}
              </motion.span>
            </AnimatePresence>
          </div>
        }
      >
        {!active ? (
          <Empty
            icon={<Plus size={20} />}
            title="Select or create a note"
            hint="The editor autosaves 800ms after you stop typing — there is no save button."
          />
        ) : (
          <div className="flex min-h-[60vh] flex-col">
            <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
              <div className="flex gap-1.5">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      setColor(c);
                      dirty.current = true;
                    }}
                    className={`h-5 w-5 rounded-full transition-transform ${
                      color === c ? "scale-115 ring-2 ring-white/70" : "hover:scale-110"
                    }`}
                    style={{ background: c }}
                    aria-label={`Tag ${c}`}
                  />
                ))}
              </div>
              <span className="micro ml-auto">
                {words} WORDS · {chars} CHARS
              </span>
              <button
                onClick={() => void togglePin(active)}
                className={`rounded-md border px-2.5 py-1.5 text-[11.5px] transition-colors ${
                  active.pinned ? "border-acc/60 bg-[var(--acc-soft)] text-acc" : "border-line text-dim hover:text-ink"
                }`}
              >
                <Pin size={12} className="inline mr-1" />
                {active.pinned ? "Pinned" : "Pin"}
              </button>
              <button
                onClick={() => void remove(active)}
                className="rounded-md border border-line p-1.5 text-faint transition-colors hover:border-rose/50 hover:text-rose"
                aria-label="Delete note"
              >
                <Trash2 size={13} />
              </button>
            </div>

            <input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                dirty.current = true;
              }}
              placeholder="Note title"
              className="border-b border-line bg-transparent px-4 py-4 font-display text-[22px] font-semibold tracking-[-0.02em] outline-none placeholder:text-faint"
            />

            <textarea
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                dirty.current = true;
              }}
              placeholder="Start typing. Everything is persisted to PostgreSQL as you go…"
              className="min-h-[46vh] flex-1 resize-none bg-transparent px-4 py-4 text-[13.5px] leading-[1.75] outline-none placeholder:text-faint"
            />

            <div className="flex items-center justify-between border-t border-line px-4 py-2.5">
              <span className="micro">POSTGRESQL · notes.updated_at TRIGGERS THE SAVE</span>
              <span className="micro">
                UPDATED {new Date(active.updatedAt).toLocaleString()}
              </span>
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}
