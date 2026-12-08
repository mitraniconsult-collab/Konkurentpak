"use client";
// Чат: conversations on the left, the thread in the middle, what we know about it on the right.
import { useCallback, useEffect, useRef, useState } from "react";
import { AdminLink, useAdmin } from "./admin";
import { ago, clock, day, isLate, waited, type ChatMessage, type ChatSummary } from "./model";
import { Empty, Failed, Icon, Loading, useTitle } from "./ui";

const QUICK: [string, string][] = [
  ["Срок за изработка", "Обикновено 7–10 работни дни след одобрение на макета."],
  ["Доставка", "Доставяме с Еконт и Спиди в цялата страна, а за по-големи количества с наш транспорт."],
  ["Форма за запитване", "Моля, изпратете размерите и количеството през формата „Поискайте оферта“. Ще отговорим до края на работния ден."],
  ["Мостра", "Можем да изработим мостра преди поръчката. Кажете ни размерите и количеството."],
];
type Tab = "waiting" | "open" | "closed";

export function ChatInbox({ id }: { id?: string }) {
  const { api, toast, confirm, refreshCounts, sound, setSound, go } = useAdmin();
  const [tab, setTab] = useState<Tab>("waiting"), [open, setOpen] = useState<ChatSummary[] | null>(null), [closed, setClosed] = useState<ChatSummary[] | null>(null), [error, setError] = useState("");
  const [wide, setWide] = useState(true);
  useEffect(() => { const m = matchMedia("(min-width: 721px)"); setWide(m.matches); const on = () => setWide(m.matches); m.addEventListener("change", on); return () => m.removeEventListener("change", on); }, []);
  const loadList = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([api<{ conversations: ChatSummary[] }>("/api/admin/chat?status=OPEN"), api<{ conversations: ChatSummary[] }>("/api/admin/chat?status=CLOSED")]);
      setOpen(a.conversations); setClosed(b.conversations); setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Разговорите не се заредиха."); }
  }, [api]);
  useEffect(() => { void loadList(); const t = setInterval(() => { if (!document.hidden) void loadList(); }, 15000); return () => clearInterval(t); }, [loadList]);

  const lists: Record<Tab, ChatSummary[]> = { waiting: (open ?? []).filter(c => c.needsReply), open: open ?? [], closed: closed ?? [] };
  const chosen = [...(open ?? []), ...(closed ?? [])].find(c => c.id === id);
  useEffect(() => { if (chosen && !lists[tab].some(c => c.id === chosen.id)) setTab(chosen.status === "CLOSED" ? "closed" : chosen.needsReply ? "waiting" : "open"); }, [chosen?.id]);
  const list = lists[tab], selected = chosen ?? (wide ? list[0] : undefined);
  useTitle(selected ? `Чат · ${selected.id.slice(-4)}` : "Чат");

  return <div className="view flush"><div className="inbox tri" data-open={id ? "detail" : "list"}>
    <div className="pane list-pane">
      <div className="pane-head">
        <div className="pane-title">{selected ? <h2 className="pane-h">Чат</h2> : <h1>Чат</h1>}<label className="check"><input type="checkbox" checked={sound} onChange={e => setSound(e.target.checked)} />Звук при ново съобщение</label></div>
        <div className="tabs" role="tablist">{([["waiting", "Чакат отговор"], ["open", "Отворени"], ["closed", "Затворени"]] as const).map(([k, text]) =>
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); if (id) go("/admin/chat"); }}>{text}<span className="num">{lists[k].length}</span></button>)}</div>
      </div>
      {error && <div className="pad"><Failed text={error} retry={() => void loadList()} /></div>}
      {!open ? !error && <div className="pad"><Loading rows={4} /></div> : list.length ? list.map(c => { const last = c.messages[0]; return <AdminLink key={c.id} href={`/admin/chat/${c.id}`} className={`irow chat ${c.needsReply ? "unread" : ""}`} aria-current={selected?.id === c.id ? "true" : undefined}>
        <span className="chat-glyph">{c.locale.toUpperCase()}</span>
        <span className="min0"><b>Посетител · {c.id.slice(-4)}</b><small>{last?.author === "STAFF" ? "Екип: " : ""}{last?.body ?? "Без съобщения"}</small></span>
        <span className={`when ${c.needsReply && isLate(c.updatedAt) ? "late" : ""}`}>{c.needsReply ? `чака ${waited(c.updatedAt)}` : ago(c.updatedAt)}</span>
      </AdminLink>; }) : <Empty>{tab === "waiting" ? "Всички разговори имат отговор. Новите съобщения се появяват тук автоматично." : "Няма разговори в този раздел."}</Empty>}
    </div>
    {selected ? <Thread key={selected.id} summary={selected} onChange={() => { void loadList(); refreshCounts(); }} toast={toast} confirm={confirm} /> : <div className="pane detail-pane"><div className="detail"><p className="muted">{open && !list.length ? "" : "Изберете разговор вляво."}</p></div></div>}
  </div></div>;
}

function Thread({ summary, onChange, toast, confirm }: { summary: ChatSummary; onChange: () => void; toast: (t: string) => void; confirm: ReturnType<typeof useAdmin>["confirm"] }) {
  const { api } = useAdmin();
  const [messages, setMessages] = useState<ChatMessage[] | null>(null), [status, setStatus] = useState(summary.status), [draft, setDraft] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const pending = useRef<{ body: string; id: string } | null>(null), log = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null);
  const load = useCallback(async () => {
    try { const d = await api<{ conversation: { status: string; messages: ChatMessage[] } }>(`/api/admin/chat/${summary.id}`); setMessages(d.conversation.messages); setStatus(d.conversation.status); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Разговорът не се зареди."); }
  }, [api, summary.id]);
  useEffect(() => { void load(); const t = setInterval(() => { if (!document.hidden) void load(); }, 10000); return () => clearInterval(t); }, [load]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [messages?.length]);

  async function send() {
    const body = draft.trim(); if (!body || busy) return;
    setBusy(true); setError("");
    // Reuse the client id when retrying the same text, so a reply that did arrive is not stored twice.
    const clientId = pending.current?.body === draft ? pending.current.id : crypto.randomUUID(); pending.current = { body: draft, id: clientId };
    try { await api(`/api/admin/chat/${summary.id}`, { method: "POST", body: JSON.stringify({ message: draft, clientId }) }); setDraft(""); pending.current = null; await load(); onChange(); toast("Отговорът е изпратен"); }
    catch (e) { setError(e instanceof Error ? e.message : "Няма потвърждение. Текстът е запазен, опитайте отново."); }
    finally { setBusy(false); box.current?.focus(); }
  }
  const close = () => confirm({ title: "Да затворя ли разговора?", text: "Посетителят ще види, че разговорът е приключил, и може да започне нов.", ok: "Затвори", onOk: async () => {
    try { await api(`/api/admin/chat/${summary.id}`, { method: "POST", body: JSON.stringify({ action: "close" }) }); setStatus("CLOSED"); onChange(); toast("Разговорът е затворен"); }
    catch (e) { toast(e instanceof Error ? e.message : "Разговорът не е затворен."); }
  } });
  let lastDay = "";
  return <>
    <div className="pane detail-pane"><div className="thread">
      <div className="thread-head">
        <AdminLink className="icon-btn back-btn" href="/admin/chat" aria-label="Всички разговори"><Icon name="back" /></AdminLink>
        <div className="min0"><h1>Посетител · {summary.id.slice(-4)}</h1><p>{summary.locale === "en" ? "Пише на английски" : "Пише на български"} · последно {ago(summary.updatedAt)}</p></div>
        <div className="actions">{status === "OPEN" ? <button className="btn small" onClick={close}>Затвори разговора</button> : <span className="pill CLOSED">Затворен</span>}</div>
      </div>
      <div className="msgs" ref={log} role="log" aria-label="Съобщения" aria-live="polite">
        {!messages ? <Loading rows={3} /> : messages.map(m => { const d = day(m.createdAt), sep = d !== lastDay; lastDay = d; return <div key={m.id} className="msg-wrap">
          {sep && <div className="day-sep">{d}</div>}
          <div className={`msg ${m.author === "STAFF" ? "staff" : "visitor"}`}><div className="bubble">{m.body}</div><small>{m.author === "STAFF" ? "Екип · " : ""}{clock(m.createdAt)}</small></div>
        </div>; })}
      </div>
      {error && <div className="pad"><Failed text={error} /></div>}
      {status === "OPEN" && <form className="composer" onSubmit={e => { e.preventDefault(); void send(); }}>
        <div className="quick">{QUICK.map(([label, text]) => <button type="button" key={label} onClick={() => { setDraft(d => d ? `${d} ${text}` : text); box.current?.focus(); }}>{label}</button>)}</div>
        <div className="composer-box"><textarea ref={box} className="input" maxLength={2000} placeholder="Напишете отговор…" aria-label="Отговор" aria-describedby="kpa-send-hint" value={draft} disabled={busy}
          onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} />
          <button className="btn primary send" disabled={busy || !draft.trim()}><Icon name="send" />{busy ? "Изпращане…" : "Изпрати"}</button></div>
        <small className="faint small" id="kpa-send-hint">Enter изпраща · Shift+Enter нов ред</small>
      </form>}
    </div></div>
    <aside className="pane side-meta-pane"><div className="side-meta">
      <h2>За разговора</h2>
      <dl className="kv"><dt>Език</dt><dd>{summary.locale === "en" ? "Английски" : "Български"}</dd><dt>Състояние</dt><dd>{status === "OPEN" ? summary.needsReply ? "Чака отговор" : "Отворен" : "Затворен"}</dd><dt>Съобщения</dt><dd className="num">{messages?.length ?? "…"}</dd><dt>Последно</dt><dd>{ago(summary.updatedAt)}</dd><dt>Изтрива се</dt><dd>30 дни след последното съобщение</dd></dl>
      <p className="muted small">Посетителят е анонимен и е разрешил чата в настройките за бисквитки. Ако иска оферта, помолете го да попълни формата за запитване, така ще получите размерите и имейла му.</p>
    </div></aside>
  </>;
}
