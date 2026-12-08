"use client";
// Session, API access, notices, the unsaved-changes guard and the queue counts shared by every admin screen.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import type { Role } from "./model";

type Confirm = { title: string; text: string; ok: string; danger?: boolean; onOk: () => void };
type Counts = { quotes: number; orders: number; chats: number; legal: number };
type Admin = {
  client: SupabaseClient | null; ready: boolean; token: string; role: Role; email: string; userId: string; recovering: boolean; setRecovering: (v: boolean) => void;
  api: <T = Record<string, unknown>>(path: string, init?: RequestInit) => Promise<T>;
  toast: (text: string, undo?: () => void) => void; confirm: (c: Confirm) => void;
  dirty: boolean; setDirty: (v: boolean) => void; go: (href: string) => void;
  counts: Counts; refreshCounts: () => void; sound: boolean; setSound: (v: boolean) => void;
};
const AdminContext = createContext<Admin | null>(null);
export const useAdmin = () => { const value = useContext(AdminContext); if (!value) throw Error("useAdmin outside AdminProvider"); return value; };

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// A short two-tone chime for a new visitor message; no audio file, nothing to load.
function chime() {
  try {
    const ctx = new AudioContext(), now = ctx.currentTime;
    [880, 1320].forEach((hz, i) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.frequency.value = hz; gain.gain.setValueAtTime(0.0001, now + i * 0.12); gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.12 + 0.02); gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 0.3);
      osc.connect(gain).connect(ctx.destination); osc.start(now + i * 0.12); osc.stop(now + i * 0.12 + 0.32);
    });
  } catch { /* audio blocked until the first click; the count still updates */ }
}

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const client = useMemo(() => url && key ? createClient(url, key) : null, []);
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [toastText, setToastText] = useState(""), [toastUndo, setToastUndo] = useState<(() => void) | null>(null), toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [dialog, setDialog] = useState<Confirm | null>(null);
  const [dirty, setDirty] = useState(false);
  const [counts, setCounts] = useState<Counts>({ quotes: 0, orders: 0, chats: 0, legal: 0 });
  const [sound, setSoundState] = useState(true);
  const lastChats = useRef<number | null>(null);

  useEffect(() => {
    if (!client) { setReady(true); return; }
    client.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = client.auth.onAuthStateChange((event, next) => { setSession(next); if (event === "PASSWORD_RECOVERY") setRecovering(true); });
    return () => data.subscription.unsubscribe();
  }, [client]);
  useEffect(() => { try { setSoundState(localStorage.getItem("kpa-sound") !== "off"); } catch { /* private mode */ } }, []);
  const setSound = (v: boolean) => { setSoundState(v); try { localStorage.setItem("kpa-sound", v ? "on" : "off"); } catch { /* private mode */ } };

  const token = session?.access_token ?? "";
  const role = (["admin", "editor"].includes(session?.user.app_metadata?.role) ? session?.user.app_metadata?.role : "") as Role;

  const api = useCallback(async <T,>(path: string, init: RequestInit = {}) => {
    const response = await fetch(path, { cache: "no-store", ...init, headers: { ...(init.body && typeof init.body === "string" ? { "Content-Type": "application/json" } : {}), ...init.headers, Authorization: `Bearer ${token}` } });
    const data = response.headers.get("content-type")?.includes("json") ? await response.json() : {};
    if (!response.ok) throw Error((data as { error?: string }).error || "Действието не е потвърдено. Опитайте отново.");
    return data as T;
  }, [token]);

  // An undo stays on screen longer, so there is time to press it.
  const toast = useCallback((text: string, undo?: () => void) => {
    setToastText(text); setToastUndo(() => undo ?? null); clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => { setToastText(""); setToastUndo(null); }, undo ? 7000 : 2600);
  }, []);
  const confirm = useCallback((c: Confirm) => setDialog(c), []);
  const go = useCallback((href: string) => {
    if (!dirty) { router.push(href); return; }
    setDialog({ title: "Незапазени промени", text: "Ако излезете сега, промените ще се загубят.", ok: "Излез без запазване", onOk: () => { setDirty(false); router.push(href); } });
  }, [dirty, router]);

  const refreshCounts = useCallback(async () => {
    if (!token || !role) return;
    try {
      const [quotes, orders, chats, pages] = await Promise.all([
        api<{ quotes: unknown[] }>("/api/admin/quotes?status=NEW"),
        api<{ orders: unknown[] }>("/api/admin/orders?status=NEW").catch(() => ({ orders: [] })), // until db/orders.sql is applied
        api<{ conversations: { needsReply: boolean }[] }>("/api/admin/chat?status=OPEN"),
        api<{ pages: { legalReviewRequired: boolean }[] }>("/api/admin/pages"),
      ]);
      const waiting = chats.conversations.filter(c => c.needsReply).length;
      if (sound && lastChats.current !== null && waiting > lastChats.current) chime();
      lastChats.current = waiting;
      setCounts({ quotes: quotes.quotes.length, orders: orders.orders.length, chats: waiting, legal: pages.pages.filter(p => p.legalReviewRequired).length });
    } catch { /* counts are a convenience; each screen reports its own errors */ }
  }, [api, token, role, sound]);
  useEffect(() => {
    void refreshCounts();
    const timer = setInterval(() => { if (!document.hidden) void refreshCounts(); }, 30000);
    return () => clearInterval(timer);
  }, [refreshCounts]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    addEventListener("beforeunload", warn); return () => removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (!dialog) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setDialog(null); };
    addEventListener("keydown", esc); return () => removeEventListener("keydown", esc);
  }, [dialog]);

  const value: Admin = { client, ready, token, role, email: session?.user.email ?? "", userId: session?.user.id ?? "", recovering, setRecovering, api, toast, confirm, dirty, setDirty, go, counts, refreshCounts: () => void refreshCounts(), sound, setSound };
  return <AdminContext.Provider value={value}>
    {children}
    {/* The confirm box and the notices float above every screen; this layer gives them the admin's styles without taking any space. */}
    <div className="kpa kpa-float">
    {dialog && <div className="overlay" onClick={e => { if (e.target === e.currentTarget) setDialog(null); }}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="kpa-dialog-title">
        <h2 id="kpa-dialog-title">{dialog.title}</h2><p>{dialog.text}</p>
        <div className="actions"><button className="btn" onClick={() => setDialog(null)}>Откажи</button><button autoFocus className={`btn ${dialog.danger ? "danger" : "primary"}`} onClick={() => { const run = dialog.onOk; setDialog(null); run(); }}>{dialog.ok}</button></div>
      </div>
    </div>}
    <div className={`toast ${toastText ? "show" : ""}`} role="status" aria-live="polite">{toastText}{toastUndo && <button className="toast-undo" onClick={() => { const undo = toastUndo; setToastText(""); setToastUndo(null); undo(); }}>Отмени</button>}</div>
    </div>
  </AdminContext.Provider>;
}

// An in-app link that respects unsaved changes.
export function AdminLink({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const { go } = useAdmin();
  return <a href={href} {...rest} onClick={e => { rest.onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(href); }}>{children}</a>;
}
