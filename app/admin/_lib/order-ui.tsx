"use client";
// Pieces shared by the orders list, the order page and the packing list: labels, pills, the action call and the dialogs.
import { useEffect, useRef, useState } from "react";
import { useAdmin } from "./admin";
import { eur, int, type Order } from "./model";
import { Icon } from "./ui";
import { cancelReasons, carriers, deliveryCarrier, guessCarrier, orderEmail, orderLabels, trackingLink, type CarrierValue } from "../../../lib/orders";

export const L = orderLabels.bg;
export const WAREHOUSE = "бул. Илиянци 41, София · пн–пт до 16:00";
export const pieces = (o: Order) => o.lines.reduce((n, l) => n + l.quantity, 0);
export const readyToShip = (o: Order) => o.status === "CONFIRMED" && !o.readyAt && (!!o.paidAt || o.paymentMethod === "CASH_ON_DELIVERY");
export const oldestFirst = (a: Order, b: Order) => +new Date(a.createdAt) - +new Date(b.createdAt);
// The order someone should open next: the oldest new one, then the oldest ready to ship.
export const nextOrder = (orders: Order[]) => orders.filter(o => o.status === "NEW").sort(oldestFirst)[0] ?? orders.filter(readyToShip).sort(oldestFirst)[0];
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Sofia" }).format(new Date());

export function payState(o: Order) {
  if (o.status === "CANCELLED") return o.paidAt ? { cls: "REFUND", text: "За възстановяване" } : null;
  if (o.paidAt) return { cls: "PAID", text: "Платена" };
  if (o.paymentMethod === "CASH_ON_DELIVERY") return { cls: "COD", text: o.status === "SHIPPED" ? "Плаща се при доставка" : "Наложен платеж" };
  return { cls: "UNPAID", text: "Чака превод" };
}
export const PayPill = ({ o }: { o: Order }) => { const p = payState(o); return p ? <span className={`pill ${p.cls}`}>{p.text}</span> : <span className="dash">—</span>; };
export const StatusPill = ({ o }: { o: Order }) => o.status === "CONFIRMED" && o.readyAt ? <span className="pill READY">Готова за вземане</span> : <span className={`pill ${o.status}`}>{L.status[o.status]}</span>;
export const deliveryLine = (o: Order) => o.deliveryMethod === "PICKUP" ? "Вземане от склада" : `${o.deliveryMethod === "ADDRESS" ? "Адрес" : L.carrier[deliveryCarrier[o.deliveryMethod]!]} · ${o.city}`;

// The one next step an order has, as the page's main button.
export function nextStep(o: Order) {
  if (o.status === "NEW") return { key: "confirm", label: "Потвърди поръчката" } as const;
  if (o.status === "CONFIRMED" && o.deliveryMethod === "PICKUP") return o.readyAt ? { key: "complete", label: "Предадена на клиента" } as const : { key: "ready", label: "Готова за вземане…" } as const;
  if (o.status === "CONFIRMED") return { key: "ship", label: "Изпрати…" } as const;
  if (o.status === "SHIPPED") return { key: "complete", label: "Доставена, приключи" } as const;
  return null;
}

// Sends one action for one order; returns the order as saved, or null after telling staff why it failed.
export function useOrderAction() {
  const { api, toast, refreshCounts } = useAdmin();
  return async (o: Order, action: string, extra: object = {}) => {
    try {
      const r = await api<{ order: Order; mailed: boolean }>("/api/admin/orders", { method: "PATCH", body: JSON.stringify({ id: o.id, action, ...extra }) });
      refreshCounts(); return r;
    } catch (e) { toast(e instanceof Error ? e.message : "Промяната не е запазена."); return null; }
  };
}

export function Modal({ title, children, onClose, wide = true }: { title: string; children: React.ReactNode; onClose: () => void; wide?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    addEventListener("keydown", esc);
    box.current?.querySelector<HTMLElement>("input:not([type=radio]):not([type=checkbox]), textarea, .btn.primary")?.focus();
    return () => removeEventListener("keydown", esc);
  }, [onClose]);
  return <div className="overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className={`dialog ${wide ? "wide" : ""}`} role="dialog" aria-modal="true" aria-labelledby="order-dialog-title" ref={box}><h2 id="order-dialog-title">{title}</h2>{children}</div>
  </div>;
}

// What the customer will receive, built by the same function that sends the email.
function MailPreview({ o, kind, extra = {} }: { o: Order; kind: "SHIPPED" | "READY" | "CANCELLED"; extra?: Partial<Order> }) {
  const m = orderEmail({ ...o, ...extra, locale: o.locale === "en" ? "en" : "bg", deliveryMethod: o.deliveryMethod, paymentMethod: o.paymentMethod, notes: o.notes } as Parameters<typeof orderEmail>[0], kind);
  return <details className="mail-preview"><summary>Какво ще получи клиентът</summary><div><b>{m.subject}</b><pre>{m.text}</pre></div></details>;
}
const Notify = ({ mail, checked, onChange }: { mail: boolean; checked: boolean; onChange: (v: boolean) => void }) => mail
  ? <label className="check notify"><input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />Изпрати имейл на клиента</label>
  : <p className="hint notify">Имейлите още не са настроени: клиентът няма да бъде уведомен автоматично.</p>;

export function ShipDialog({ o, mail, onDone, onClose }: { o: Order; mail: boolean; onDone: (o: Order, mailed: boolean) => void; onClose: () => void }) {
  const editing = o.status === "SHIPPED", implied = deliveryCarrier[o.deliveryMethod];
  const [carrier, setCarrier] = useState<CarrierValue | null>(o.carrier ?? implied ?? null), [picked, setPicked] = useState(!!(o.carrier || implied));
  const [numbers, setNumbers] = useState<string[]>(o.trackingNumbers.length ? o.trackingNumbers : [""]), [url, setUrl] = useState(o.trackingUrl ?? "");
  const [day, setDay] = useState(o.shippedAt ? new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Sofia" }).format(new Date(o.shippedAt)) : today());
  const [notify, setNotify] = useState(!editing), [busy, setBusy] = useState(false), [error, setError] = useState(""), act = useOrderAction();
  // The customer's courier comes first; otherwise the number's shape picks one until staff choose.
  const guessed = !picked && numbers[0]?.trim() ? guessCarrier(numbers[0]) : null, chosen = guessed ?? carrier;
  const setNumber = (i: number, v: string) => setNumbers(list => list.map((n, k) => k === i ? v : n));
  async function save() {
    if (!chosen) { setError("Изберете куриер."); return; }
    setBusy(true); setError("");
    const r = await act(o, "ship", { carrier: chosen, numbers, trackingUrl: url, shippedOn: day, notify: mail && notify });
    setBusy(false); if (r) onDone(r.order, r.mailed);
  }
  const sample = chosen === "ECONT" ? "13 цифри, напр. 1051602139445" : chosen === "SPEEDY" ? "11 цифри, напр. 61708453210" : "номер на пратката";
  return <Modal title={`${editing ? "Пратка" : "Изпращане"} на № ${o.number}`} onClose={onClose}>
    <p>{int(o.lines.reduce((n, l) => n + l.quantity, 0))} бр. · {L.delivery[o.deliveryMethod]}: {o.city}, {o.address}</p>
    <div className="field"><span className="label">Куриер{implied && <small className="muted">избран от клиента: {L.carrier[implied]}</small>}</span>
      <div className="carriers" role="radiogroup" aria-label="Куриер">{carriers.map(c => <label key={c} className={c === implied ? "chosen-by-customer" : ""}><input type="radio" name="carrier" value={c} checked={chosen === c} onChange={() => { setCarrier(c); setPicked(true); }} /><span>{L.carrier[c]}</span></label>)}</div></div>
    {chosen !== "OWN" && <div className="field"><label htmlFor="track-0">Номер на товарителница</label>
      {numbers.map((n, i) => { const guess = n.trim() ? guessCarrier(n) : null, clash = picked && guess && chosen && guess !== chosen && chosen !== "OTHER", link = chosen && n.trim() ? trackingLink(chosen, n.trim().toUpperCase(), url) : null;
        return <div className="number-row" key={i}>
          <input id={`track-${i}`} className="input mono" value={n} placeholder={sample} autoComplete="off" spellCheck={false} aria-label={`Товарителница ${i + 1}`} onChange={e => setNumber(i, e.target.value)} />
          {numbers.length > 1 && <button type="button" className="icon-btn sm" aria-label={`Махни товарителница ${i + 1}`} onClick={() => setNumbers(list => list.filter((_, k) => k !== i))}><Icon name="close" /></button>}
          <span className="hint">{!chosen ? "Изберете куриер или въведете номера: куриерът се разпознава по него." : guessed && i === 0 ? <>Разпознат по номера: {L.carrier[guessed]}. </> : clash ? <>Номерът прилича на {L.carrier[guess]}. <button type="button" className="link" onClick={() => { setCarrier(guess); setPicked(true); }}>Смени на {L.carrier[guess]}</button></> : null}
            {link && !clash && <a className="link" href={link} target="_blank" rel="noopener noreferrer">Проверка<Icon name="external" className="ext" /></a>}</span>
        </div>; })}
      {numbers.length < 5 && <button type="button" className="link add-number" onClick={() => setNumbers(list => [...list, ""])}><Icon name="plus" />Още една товарителница</button>}
    </div>}
    {chosen === "OTHER" && <div className="field"><label htmlFor="track-url">Адрес за проследяване</label><input id="track-url" className="input" value={url} placeholder="https://…" onChange={e => setUrl(e.target.value)} /><span className="hint">Пълният адрес, на който клиентът вижда пратката.</span></div>}
    <div className="field narrow-field"><label htmlFor="ship-day">Изпратена на</label><input id="ship-day" className="input" type="date" value={day} max={today()} onChange={e => setDay(e.target.value)} /></div>
    <Notify mail={mail} checked={notify} onChange={setNotify} />
    {mail && notify && chosen && <MailPreview o={o} kind="SHIPPED" extra={{ carrier: chosen, trackingNumbers: numbers.map(n => n.trim().toUpperCase()).filter(Boolean), trackingUrl: url || null }} />}
    {error && <p className="field-error" role="alert">{error}</p>}
    <div className="actions"><button className="btn" onClick={onClose}>Откажи</button><button className="btn primary" disabled={busy} onClick={() => void save()}>{busy ? "Запазване…" : editing ? "Запази" : "Маркирай като изпратена"}</button></div>
  </Modal>;
}

export function ReadyDialog({ o, mail, onDone, onClose }: { o: Order; mail: boolean; onDone: (o: Order, mailed: boolean) => void; onClose: () => void }) {
  const [notify, setNotify] = useState(true), [busy, setBusy] = useState(false), act = useOrderAction();
  return <Modal title={`№ ${o.number} е готова за вземане`} onClose={onClose}>
    <p>{int(pieces(o))} бр. чакат клиента в склада: {WAREHOUSE}.</p>
    <Notify mail={mail} checked={notify} onChange={setNotify} />
    {mail && notify && <MailPreview o={o} kind="READY" />}
    <div className="actions"><button className="btn" onClick={onClose}>Откажи</button><button className="btn primary" disabled={busy} onClick={async () => { setBusy(true); const r = await act(o, "ready", { notify: mail && notify }); setBusy(false); if (r) onDone(r.order, r.mailed); }}>Готова за вземане</button></div>
  </Modal>;
}

export function PayDialog({ o, onDone, onClose }: { o: Order; onDone: (o: Order) => void; onClose: () => void }) {
  const [day, setDay] = useState(today()), [busy, setBusy] = useState(false), act = useOrderAction();
  return <Modal title={`Плащане по № ${o.number}`} onClose={onClose} wide={false}>
    <p>{o.paymentMethod === "CASH_ON_DELIVERY" ? `Наложен платеж, преведен от ${o.carrier ? L.carrier[o.carrier] : "куриера"}.` : `Банков превод с основание „Поръчка ${o.number}“.`}</p>
    <dl className="sums mb"><dt>Сума</dt><dd className="grand">{eur(o.totalCents)}</dd></dl>
    <div className="field narrow-field"><label htmlFor="paid-day">Получено на</label><input id="paid-day" className="input" type="date" value={day} max={today()} onChange={e => setDay(e.target.value)} /></div>
    <div className="actions"><button className="btn" onClick={onClose}>Откажи</button><button className="btn primary" disabled={busy} onClick={async () => { setBusy(true); const r = await act(o, "paid", { paidOn: day }); setBusy(false); if (r) onDone(r.order); }}>Отбележи като платена</button></div>
  </Modal>;
}

export function CancelDialog({ o, mail, onDone, onClose }: { o: Order; mail: boolean; onDone: (o: Order, mailed: boolean) => void; onClose: () => void }) {
  const [reason, setReason] = useState<string>(cancelReasons[0]), [notify, setNotify] = useState(true), [busy, setBusy] = useState(false), act = useOrderAction();
  return <Modal title={`Отказ на поръчка № ${o.number}`} onClose={onClose}>
    <p>{o.companyName ?? o.customerName} · {eur(o.totalCents)}. Отказаната поръчка не може да се възстанови.</p>
    <div className="field"><span className="label">Причина</span><div className="radio-list">{cancelReasons.map(r => <label key={r}><input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} /><span>{r}</span></label>)}</div></div>
    <p className="restock"><Icon name="check" />{int(pieces(o))} бр. се връщат в наличността: {o.lines.map(l => `${l.sku} +${int(l.quantity)}`).join(", ")}</p>
    {o.paidAt && <p className="notice">Поръчката е платена. След отказа върнете {eur(o.totalCents)} на клиента.</p>}
    <Notify mail={mail} checked={notify} onChange={setNotify} />
    <div className="actions"><button className="btn" onClick={onClose}>Назад</button><button className="btn danger" disabled={busy} onClick={async () => { setBusy(true); const r = await act(o, "cancel", { reason, notify: mail && notify }); setBusy(false); if (r) onDone(r.order, r.mailed); }}>Откажи поръчка № {o.number}</button></div>
  </Modal>;
}
