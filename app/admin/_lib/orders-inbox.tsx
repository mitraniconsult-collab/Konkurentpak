"use client";
// Поръчки: a list by status on the left, the selected order on the right. Same layout as Запитвания.
import { useEffect, useState } from "react";
import { AdminLink, useAdmin } from "./admin";
import { describeAudit, useData } from "./data";
import { ago, dateTime, eur, int, isLate, orderNo, waited, type AuditEvent, type Order } from "./model";
import { Empty, Failed, Icon, Loading, OrderPill, useTitle } from "./ui";
import { orderLabels, type OrderStatusValue } from "../../../lib/orders";

const { status: orderStatusLabel, delivery: deliveryLabel, payment: paymentLabel } = orderLabels.bg;

const TABS: [string, string, (o: Order) => boolean][] = [
  ["NEW", "Нови", o => o.status === "NEW"], ["CONFIRMED", "Потвърдени", o => o.status === "CONFIRMED"],
  ["SHIPPED", "Изпратени", o => o.status === "SHIPPED"], ["DONE", "Архив", o => o.status === "COMPLETED" || o.status === "CANCELLED"],
];
const STEPS: OrderStatusValue[] = ["NEW", "CONFIRMED", "SHIPPED", "COMPLETED"];
const items = (o: Order) => o.lines.reduce((n, l) => n + l.quantity, 0);

export function OrdersInbox({ id }: { id?: string }) {
  const { api, role, userId, toast, refreshCounts, go, confirm, email: staffEmail } = useAdmin();
  const { data, error, reload, setData } = useData(async () => {
    const [orders, audit] = await Promise.all([api<{ orders: Order[]; mail: boolean }>("/api/admin/orders"), role === "admin" ? api<{ events: AuditEvent[] }>("/api/admin/audit") : Promise.resolve({ events: [] })]);
    return { orders: orders.orders, mail: orders.mail, events: audit.events };
  }, [api, role]);
  const [tab, setTab] = useState("NEW"), [q, setQ] = useState(""), [busy, setBusy] = useState(false), [wide, setWide] = useState(true);
  useEffect(() => { const m = matchMedia("(min-width: 721px)"); setWide(m.matches); const on = () => setWide(m.matches); m.addEventListener("change", on); return () => m.removeEventListener("change", on); }, []);
  const orders = data?.orders ?? [];
  const chosen = orders.find(x => x.id === id);
  useEffect(() => { if (chosen) setTab(TABS.find(t => t[2](chosen))![0]); }, [chosen?.id]);
  const term = q.trim().toLowerCase().replace(/^№\s*/, "");
  const list = orders.filter(TABS.find(t => t[0] === tab)![2]).filter(x => !term || `${x.number} ${x.customerName} ${x.companyName ?? ""} ${x.email}`.toLowerCase().includes(term))
    .sort((a, b) => tab === "NEW" ? +new Date(a.createdAt) - +new Date(b.createdAt) : +new Date(b.createdAt) - +new Date(a.createdAt));
  const selected = chosen ?? (wide ? list[0] : undefined);
  useTitle(selected ? `Поръчка ${orderNo(selected)}` : "Поръчки");

  async function change(body: { status: OrderStatusValue } | { paid: boolean }, done: string) {
    if (!selected || busy) return;
    setBusy(true);
    try {
      const r = await api<{ order: Order; mailed: boolean }>("/api/admin/orders", { method: "PATCH", body: JSON.stringify({ id: selected.id, ...body }) });
      const action = "status" in body ? `order.${body.status.toLowerCase()}` : body.paid ? "order.paid" : "order.unpaid";
      setData(d => d && { ...d, orders: d.orders.map(x => x.id === selected.id ? { ...x, status: r.order.status, paidAt: r.order.paidAt } : x), events: [{ id: `local-${Date.now()}`, actorId: userId, action, targetId: selected.id, createdAt: new Date().toISOString() }, ...d.events] });
      toast(r.mailed ? `${done} · клиентът е уведомен по имейл` : done); refreshCounts();
    } catch (e) { toast(e instanceof Error ? e.message : "Промяната не е запазена."); void reload(); }
    finally { setBusy(false); }
  }
  const setStatus = (status: OrderStatusValue) => {
    if (!selected || selected.status === status) return;
    if (status !== "CANCELLED") { void change({ status }, `Статус: ${orderStatusLabel[status]}`); return; }
    confirm({ title: `Да откажа ли поръчка ${orderNo(selected)}?`, text: `Количествата се връщат в наличността. ${data?.mail ? "Клиентът ще получи имейл. " : ""}Отказаната поръчка не може да се възстанови.`, ok: "Откажи поръчката", danger: true,
      onOk: () => void change({ status }, "Поръчката е отказана") });
  };

  return <div className="view flush"><div className="inbox" data-open={id ? "detail" : "list"}>
    <div className="pane list-pane">
      <div className="pane-head">
        {selected ? <h2 className="pane-h">Поръчки</h2> : <h1>Поръчки</h1>}
        <input className="input small mb-s" placeholder="Номер, клиент, фирма или имейл" aria-label="Търсене в поръчките" value={q} onChange={e => setQ(e.target.value)} />
        <div className="tabs" role="tablist">{TABS.map(([k, text, test]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); if (id) go("/admin/orders"); }}>{text}<span className="num">{orders.filter(test).length}</span></button>)}</div>
      </div>
      {error && <div className="pad"><Failed text={error} retry={reload} /></div>}
      {!data ? !error && <div className="pad"><Loading rows={5} /></div> : list.length ? list.map(x => <AdminLink key={x.id} href={`/admin/orders/${x.id}`} className={`irow ${x.status === "NEW" ? "unread" : ""}`} aria-current={selected?.id === x.id ? "true" : undefined}>
        <span className="box-mini"><span className="order-glyph num">{x.number}</span></span>
        <span className="min0"><b>{x.companyName || x.customerName}</b><small><span className="num">{eur(x.totalCents)}</span> · <span className="num">{int(items(x))}</span> бр. · {deliveryLabel[x.deliveryMethod]}</small><small>{x.status === "CANCELLED" ? "Отказана" : x.paidAt ? "Платена" : paymentLabel[x.paymentMethod]}</small></span>
        <span className={`when ${x.status === "NEW" && isLate(x.createdAt) ? "late" : ""}`}>{x.status === "NEW" ? `чака ${waited(x.createdAt)}` : ago(x.createdAt)}</span>
      </AdminLink>) : <Empty>{term ? "Няма поръчки по това търсене." : tab === "NEW" ? "Няма нови поръчки. Новите от сайта се появяват тук." : "Няма поръчки в този раздел."}</Empty>}
    </div>
    <div className="pane detail-pane">{selected && data ? <OrderDetail key={selected.id} order={selected} events={data.events.filter(e => e.targetId === selected.id)} mail={data.mail} busy={busy} setStatus={setStatus}
      setPaid={paid => void change({ paid }, paid ? "Плащането е отбелязано" : "Плащането е премахнато")} me={userId} staffEmail={staffEmail} />
      : <div className="detail"><p className="muted">{data && !list.length ? "" : "Изберете поръчка вляво."}</p></div>}</div>
  </div></div>;
}

function OrderDetail({ order: x, events, mail, busy, setStatus, setPaid, me, staffEmail }: { order: Order; events: AuditEvent[]; mail: boolean; busy: boolean; setStatus: (s: OrderStatusValue) => void; setPaid: (paid: boolean) => void; me: string; staffEmail: string }) {
  const { toast } = useAdmin();
  const cancelled = x.status === "CANCELLED", first = x.customerName.split(" ")[0];
  const subject = `Поръчка ${orderNo(x)}`, body = `Здравейте, ${first},\n\nОтносно поръчка ${orderNo(x)} на стойност ${eur(x.totalCents)} с ДДС:\n\n\n\nПоздрави,\n${staffEmail}\nКонкурент Пак`;
  return <div className="detail">
    <AdminLink className="btn small ghost back-btn" href="/admin/orders"><Icon name="back" />Всички поръчки</AdminLink>
    <div className="detail-head">
      <div className="min0"><h1>{x.companyName || x.customerName}</h1><p>Поръчка {orderNo(x)} · получена {dateTime(x.createdAt)} · {x.locale === "en" ? "на английски" : "на български"}</p></div>
      <div className="actions">
        <button className="btn" onClick={() => { void navigator.clipboard?.writeText(x.email); toast("Имейлът е копиран"); }}><Icon name="copy" />Копирай имейла</button>
        <a className="btn primary" href={`mailto:${x.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}><Icon name="mail" />Пиши на клиента</a>
      </div>
    </div>
    {cancelled ? <p className="notice mb"><OrderPill status="CANCELLED" /> Поръчката е отказана и количествата са върнати в наличността.</p> : <>
      <div className="status-steps" role="group" aria-label="Статус на поръчката">{STEPS.map(s => <button key={s} disabled={busy} aria-pressed={x.status === s} onClick={() => setStatus(s)}>{orderStatusLabel[s]}</button>)}</div>
      <p className="hint mb">{mail ? "При потвърждаване, изпращане и отказ клиентът получава имейл." : "Имейлите още не са настроени: уведомете клиента сами с „Пиши на клиента“."} <button className="link danger-link" disabled={busy} onClick={() => setStatus("CANCELLED")}>Откажи поръчката</button></p>
    </>}
    <table className="lines">
      <thead><tr><th>Продукт</th><th className="num">Количество</th><th className="num">Ед. цена</th><th className="num">Сума</th></tr></thead>
      <tbody>{x.lines.map(l => <tr key={l.id}><td><AdminLink className="link" href={`/admin/products/${l.productId}`}>{l.name}</AdminLink><small>{l.sku}</small></td><td className="num">{int(l.quantity)}</td><td className="num">{eur(l.unitCents)}</td><td className="num">{eur(l.unitCents * l.quantity)}</td></tr>)}</tbody>
      <tfoot>
        <tr><td colSpan={3}>Без ДДС</td><td className="num">{eur(x.subtotalCents)}</td></tr>
        <tr><td colSpan={3}>ДДС 20%</td><td className="num">{eur(x.vatCents)}</td></tr>
        <tr className="grand"><td colSpan={3}>Общо с ДДС</td><td className="num">{eur(x.totalCents)}</td></tr>
      </tfoot>
    </table>
    <dl className="kv mb">
      <dt>Плащане</dt><dd>{paymentLabel[x.paymentMethod]} · {x.paidAt ? <>платена {dateTime(x.paidAt)}</> : <span className="finding">не е платена</span>}
        {!cancelled && <> · <button className="link" disabled={busy} onClick={() => setPaid(!x.paidAt)}>{x.paidAt ? "Отмени" : "Отбележи като платена"}</button></>}</dd>
      <dt>Доставка</dt><dd>{deliveryLabel[x.deliveryMethod]}{x.deliveryMethod !== "PICKUP" && <><br />{x.city}, {x.address}</>}</dd>
      <dt>Клиент</dt><dd>{x.customerName}</dd>
      <dt>Имейл</dt><dd><a className="link" href={`mailto:${x.email}`}>{x.email}</a></dd>
      <dt>Телефон</dt><dd><a className="link num" href={`tel:${x.phone.replace(/\s/g, "")}`}>{x.phone}</a></dd>
      <dt>Фактура</dt><dd>{x.companyName ? <>{x.companyName}<br /><span className="num">ЕИК {x.companyEik}</span>{x.companyVat && <> · {x.companyVat}</>}</> : <span className="dash">физическо лице</span>}</dd>
    </dl>
    {x.notes && <blockquote className="note">„{x.notes}“</blockquote>}
    <section>
      <h2 className="sub-h">Хронология</h2>
      {events.map(e => { const a = describeAudit(e, me, {}, staffEmail); return <div className="activity" key={e.id}><span className="avatar sm">{a.badge}</span><p><b>{a.who}</b> {a.what.replace(/ (по )?поръчка$/, "")}</p><small>{ago(e.createdAt)}</small></div>; })}
      <div className="activity"><span className="avatar sm plain"><Icon name="cart" /></span><p>Поръчката е получена през сайта</p><small>{ago(x.createdAt)}</small></div>
    </section>
  </div>;
}
