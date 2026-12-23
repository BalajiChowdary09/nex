"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  EventRow,
  FocusSession,
  Habit,
  HabitLog,
  Note,
  Task,
  User,
} from "@/db/schema";

export type PublicUser = Pick<
  User,
  | "id"
  | "email"
  | "name"
  | "title"
  | "avatarHue"
  | "theme"
  | "accent"
  | "focusWork"
  | "focusShort"
  | "focusLong"
  | "createdAt"
>;

export type Bootstrap = {
  user: PublicUser;
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
  events: EventRow[];
  sessions: FocusSession[];
  notes: Note[];
};

export type ToastItem = {
  id: number;
  text: string;
  tone?: "default" | "ok" | "warn";
  action?: { label: string; run: () => void };
};

type Store = {
  data: Bootstrap | null;
  ready: boolean;
  error: string | null;
  toasts: ToastItem[];
  toast: (text: string, opts?: Omit<ToastItem, "id" | "text">) => void;
  dismiss: (id: number) => void;
  update: (fn: (d: Bootstrap) => Bootstrap) => void;
  reload: () => Promise<void>;
  send: <T>(path: string, method?: string, body?: unknown) => Promise<T | null>;
  logout: () => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}

export function applyTheme(theme: string, accent: string) {
  const root = document.documentElement;
  const resolved =
    theme === "system"
      ? window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark"
      : theme;
  root.classList.toggle("light", resolved === "light");
  root.dataset.accent = accent;
  try {
    localStorage.setItem("nexora.theme", theme);
    localStorage.setItem("nexora.accent", accent);
  } catch {
    /* storage unavailable */
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Bootstrap | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const seq = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const toast = useCallback(
    (text: string, opts?: Omit<ToastItem, "id" | "text">) => {
      const id = ++seq.current;
      setToasts((t) => [...t.slice(-3), { id, text, ...opts }]);
      if (!opts?.action) window.setTimeout(() => dismiss(id), 3600);
      else window.setTimeout(() => dismiss(id), 7000);
    },
    [dismiss]
  );

  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/bootstrap");
      if (!res.ok) throw new Error("Session expired.");
      const json = (await res.json()) as Bootstrap;
      setData(json);
      applyTheme(json.user.theme ?? "dark", json.user.accent ?? "blue");
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load workspace.");
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const send = useCallback(
    async <T,>(path: string, method = "GET", body?: unknown): Promise<T | null> => {
      try {
        const res = await fetch(path, {
          method,
          headers: { "content-type": "application/json", "x-nexora": "1" },
          body: body ? JSON.stringify(body) : undefined,
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error((json as { error?: string }).error ?? "Request failed.");
        return json as T;
      } catch (e) {
        toast(e instanceof Error ? e.message : "Request failed.", { tone: "warn" });
        return null;
      }
    },
    [toast]
  );

  const update = useCallback((fn: (d: Bootstrap) => Bootstrap) => setData((d) => (d ? fn(d) : d)), []);

  const logout = useCallback(async () => {
    const a = document.createElement("a"); a.href="/signout-with-chatgpt?return_to=%2F"; a.target="_top"; document.body.append(a); a.click();
  }, []);

  const value = useMemo<Store>(
    () => ({ data, ready, error, toasts, toast, dismiss, update, reload, send, logout }),
    [data, ready, error, toasts, toast, dismiss, update, reload, send, logout]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
