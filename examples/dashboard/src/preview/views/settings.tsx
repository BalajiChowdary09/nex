"use client";

import {
  AlertTriangle,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  LogOut,
  Moon,
  Save,
  Sun,
  SunMoon,
  Timer,
} from "lucide-react";
import { useState } from "react";
import { Btn, Chip, Input, Panel } from "@/preview/ui";
import { useStore, applyTheme } from "@/preview/store";
import { Avatar } from "@/preview/dashboard";
import { todayKey } from "@/lib/stats";

const ACCENTS = [
  { id: "blue", label: "Instrument Blue", a: "#4D8DFF", b: "#8B5CF6" },
  { id: "violet", label: "Signal Violet", a: "#8B5CF6", b: "#4D8DFF" },
  { id: "cyan", label: "Oscilloscope Cyan", a: "#22D3EE", b: "#4D8DFF" },
];

function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function SettingsView() {
  const { data, update, send, toast, logout, reload } = useStore();
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [hue, setHue] = useState(214);
  const [focus, setFocus] = useState({ work: 25, short: 5, long: 15 });
  const [hydrated, setHydrated] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  if (!data) return null;
  if (!hydrated) {
    setHydrated(true);
    setName(data.user.name);
    setTitle(data.user.title ?? "");
    setHue(data.user.avatarHue ?? 214);
    setFocus({
      work: data.user.focusWork ?? 25,
      short: data.user.focusShort ?? 5,
      long: data.user.focusLong ?? 15,
    });
  }

  const theme = data.user.theme ?? "dark";
  const accent = data.user.accent ?? "blue";

  const saveProfile = async () => {
    const res = await send<{ user: typeof data.user }>("/api/profile", "PATCH", {
      name,
      title,
      avatarHue: hue,
    });
    if (!res) return;
    update((d) => ({ ...d, user: { ...d.user, ...res.user } }));
    toast("Profile saved", { tone: "ok" });
  };

  const saveFocus = async () => {
    const res = await send<{ user: typeof data.user }>("/api/profile", "PATCH", { ...focus });
    if (!res) return;
    update((d) => ({ ...d, user: { ...d.user, ...res.user } }));
    toast("Timer defaults updated", { tone: "ok" });
  };

  const setTheme = async (t: string) => {
    applyTheme(t, accent);
    update((d) => ({ ...d, user: { ...d.user, theme: t } }));
    await send("/api/profile", "PATCH", { theme: t });
  };

  const setAccent = async (a: string) => {
    applyTheme(theme, a);
    update((d) => ({ ...d, user: { ...d.user, accent: a } }));
    await send("/api/profile", "PATCH", { accent: a });
    toast(`Accent: ${ACCENTS.find((x) => x.id === a)?.label}`, { tone: "ok" });
  };

  const exportJson = async () => {
    const res = await fetch("/api/export?format=json");
    if (!res.ok) return toast("Export failed.", { tone: "warn" });
    const text = await res.text();
    download(`nexora-export-${todayKey()}.json`, text, "application/json");
    toast("JSON backup downloaded", { tone: "ok" });
  };

  const exportCsv = async (scope: string) => {
    const res = await fetch(`/api/export?format=csv&scope=${scope}`);
    if (!res.ok) return toast("Export failed.", { tone: "warn" });
    const text = await res.text();
    download(`nexora-${scope}-${todayKey()}.csv`, text, "text/csv");
    toast(`${scope} CSV downloaded`, { tone: "ok" });
  };

  const wipe = async () => {
    const res = await send<{ ok: boolean }>("/api/profile", "DELETE");
    if (!res) return;
    await reload();
    setConfirmWipe(false);
    toast("Workspace cleared — all rows deleted", { tone: "warn" });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* ── profile ─────────────────────────────────────────── */}
      <Panel label="OPERATOR PROFILE">
        <div className="flex items-center gap-4 px-4 py-5">
          <Avatar name={name || data.user.name} hue={hue} size={62} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-[17px] font-semibold">{name || "—"}</p>
            <p className="truncate text-[12.5px] text-dim">{data.user.email}</p>
            <p className="micro mt-1.5">
              MEMBER SINCE {new Date(data.user.createdAt).toLocaleDateString()} · ID{" "}
              {data.user.id.slice(0, 8).toUpperCase()}
            </p>
          </div>
        </div>

        <div className="space-y-3 border-t border-line px-4 py-4">
          <label className="block">
            <span className="micro mb-1.5 block">DISPLAY NAME</span>
            <Input value={name} onChange={setName} placeholder="Your name" />
          </label>
          <label className="block">
            <span className="micro mb-1.5 block">ROLE TITLE</span>
            <Input value={title} onChange={setTitle} placeholder="Systems Operator" />
          </label>
          <label className="block">
            <span className="micro mb-1.5 block">AVATAR HUE · {Math.round(hue)}°</span>
            <input
              type="range"
              min={0}
              max={360}
              value={hue}
              onChange={(e) => setHue(Number(e.target.value))}
              className="w-full accent-[var(--acc)]"
            />
          </label>
          <Btn variant="primary" onClick={() => void saveProfile()}>
            <Save size={14} /> Save profile
          </Btn>
        </div>
      </Panel>

      {/* ── appearance ──────────────────────────────────────── */}
      <Panel label="CONSOLE APPEARANCE">
        <div className="space-y-4 px-4 py-4">
          <div>
            <p className="micro mb-2">THEME</p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "dark", label: "Dark", icon: <Moon size={14} /> },
                { id: "light", label: "Light", icon: <Sun size={14} /> },
                { id: "system", label: "System", icon: <SunMoon size={14} /> },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => void setTheme(t.id)}
                  className={`flex flex-col items-center gap-1.5 rounded-lg border px-3 py-3.5 transition-all ${
                    theme === t.id
                      ? "border-acc/70 bg-[var(--acc-soft)] text-acc"
                      : "border-line text-dim hover:border-acc/40 hover:text-ink"
                  }`}
                >
                  {t.icon}
                  <span className="text-[11.5px]">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="micro mb-2">ACCENT</p>
            <div className="grid grid-cols-3 gap-2">
              {ACCENTS.map((a) => (
                <button
                  key={a.id}
                  onClick={() => void setAccent(a.id)}
                  className={`flex flex-col items-center gap-2 rounded-lg border px-3 py-3 transition-all ${
                    accent === a.id ? "border-acc/70 bg-[var(--acc-soft)]" : "border-line hover:border-acc/40"
                  }`}
                >
                  <span
                    className="h-5 w-5 rounded-full"
                    style={{ background: `linear-gradient(135deg, ${a.a}, ${a.b})` }}
                  />
                  <span className="text-[11px] text-dim">{a.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-line bg-[var(--c-glass-2)] p-3">
            <p className="micro mb-2">PREVIEW STRIP</p>
            <div className="flex gap-2">
              <span className="h-8 flex-1 rounded bg-gradient-to-r from-[var(--acc)] to-[var(--acc2)]" />
              <span className="grid h-8 w-8 place-items-center rounded bg-[var(--acc-soft)] text-acc">
                <Timer size={14} />
              </span>
              <span className="num grid h-8 w-8 place-items-center rounded border border-line text-[12px]">
                42
              </span>
            </div>
          </div>
        </div>
      </Panel>

      {/* ── timer defaults ──────────────────────────────────── */}
      <Panel label="FOCUS TIMER DEFAULTS">
        <div className="px-4 py-4">
          <div className="grid grid-cols-3 gap-3">
            {([
              ["work", "WORK MIN"],
              ["short", "SHORT BREAK"],
              ["long", "LONG BREAK"],
            ] as const).map(([k, label]) => (
              <label key={k} className="block">
                <span className="micro mb-1.5 block">{label}</span>
                <Input
                  type="number"
                  min="1"
                  value={String(focus[k])}
                  onChange={(v) => setFocus({ ...focus, [k]: Math.max(1, Number(v) || 1) })}
                />
              </label>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Btn variant="primary" onClick={() => void saveFocus()}>
              <Timer size={14} /> Apply ratios
            </Btn>
            <Chip active={false} onClick={() => setFocus({ work: 25, short: 5, long: 15 })}>
              Classic 25 / 5 / 15
            </Chip>
            <Chip active={false} onClick={() => setFocus({ work: 50, short: 10, long: 30 })}>
              Deep 50 / 10 / 30
            </Chip>
          </div>
          <p className="mt-4 text-[11.5px] leading-relaxed text-dim">
            Ratios apply to the focus dial immediately and persist to your account.
          </p>
        </div>
      </Panel>

      {/* ── export ──────────────────────────────────────────── */}
      <Panel label="DATA EXPORT">
        <div className="space-y-3 px-4 py-4">
          <button
            onClick={() => void exportJson()}
            className="group flex w-full items-center gap-3 rounded-lg border border-line px-3.5 py-3 text-left transition-all hover:border-acc/60 hover:bg-[var(--acc-soft)]"
          >
            <FileJson size={18} className="text-acc" />
            <span className="flex-1">
              <span className="block text-[13px] font-medium">Full workspace backup (JSON)</span>
              <span className="block text-[11.5px] text-dim">
                Account, tasks, habits, logs, events, sessions, notes
              </span>
            </span>
            <Download size={15} className="text-faint transition-transform group-hover:translate-y-0.5" />
          </button>

          <div className="grid grid-cols-2 gap-2">
            {[
              ["tasks", "Tasks CSV"],
              ["habits", "Habit log CSV"],
              ["focus", "Focus CSV"],
              ["notes", "Notes CSV"],
            ].map(([scope, label]) => (
              <button
                key={scope}
                onClick={() => void exportCsv(scope)}
                className="flex items-center justify-center gap-2 rounded-md border border-line px-3 py-2.5 text-[12px] text-dim transition-all hover:border-acc/60 hover:text-acc"
              >
                <FileSpreadsheet size={13} /> {label}
              </button>
            ))}
          </div>

          <p className="micro flex items-center gap-1.5 pt-1">
            <Database size={11} /> EXPORTS INCLUDE PERSONAL DATA
          </p>
        </div>
      </Panel>

      {/* ── danger zone ─────────────────────────────────────── */}
      <Panel label="DANGER ZONE" className="lg:col-span-2">
        <div className="flex flex-wrap items-center gap-4 px-4 py-4">
          <div className="min-w-[240px] flex-1">
            <p className="flex items-center gap-2 text-[13px] font-medium text-rose">
              <AlertTriangle size={14} /> Erase workspace data
            </p>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-dim">
              Deletes every activity entry, task, habit, log, event, focus session and note for this account. Your
              login stays active so you can start over. This cannot be undone.
            </p>
          </div>
          <div className="flex gap-2">
            {!confirmWipe ? (
              <Btn variant="danger" onClick={() => setConfirmWipe(true)}>
                <AlertTriangle size={14} /> Erase everything
              </Btn>
            ) : (
              <>
                <Btn variant="danger" onClick={() => void wipe()}>
                  Yes, delete all rows
                </Btn>
                <Btn variant="flat" onClick={() => setConfirmWipe(false)}>
                  Cancel
                </Btn>
              </>
            )}
            <Btn variant="ghost" onClick={() => void logout()}>
              <LogOut size={14} /> Sign out
            </Btn>
          </div>
        </div>
      </Panel>
    </div>
  );
}
