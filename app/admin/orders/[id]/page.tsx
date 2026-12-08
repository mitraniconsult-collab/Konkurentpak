"use client";
// One order: its next step as the main button, the products to pack, payment, the history with team notes, the customer and the delivery.
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AdminLink, useAdmin } from "../../_lib/admin";
import { useData } from "../../_lib/data";
import { ago, dateTime, eur, int, orderLateness, type AuditEvent, type Order, type OrderNote, type OrderProduct } from "../../_lib/model";
import { CoverImage, Failed, Icon, Loading, useTitle } from "../../_lib/ui";
import { CancelDialog, L, PayDialog, PayPill, ReadyDialog, ShipDialog, StatusPill, WAREHOUSE, nextStep, payState, pieces, useOrderAction } from "../../_lib/order-ui";
import { trackingLink } from "../../../../lib/orders";

type Detail = { order: Order & { staffNotes: OrderNote[] }; statusPath: string; events: AuditEvent[]; products: OrderProduct[]; newerId: string | null; olderId: string | null; fromCustomer: number; mail: boolean };
const STEP: Record<string, string> = {
  "order.confirmed": "потвърди поръчката", "order.ready": "отбеляза, че е готова за вземане", "order.shipped": "изпрати поръчката", "order.tracking": "промени товарителницата",
  "order.completed": "приключи поръчката", "order.back": "върна поръчката една стъпка назад", "order.paid": "отбеляза плащането", "order.unpaid": "премахна плащането", "order.cancelled": "отказа поръчката",
};

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const { api, toast, userId, email, go, confirm } = useAdmin(), act = useOrderAction();
  const { data, error, reload, setData } = useData(() => api<Detail>(`/api/admin/orders/${id}`), [api, id]);
  const [dialog, setDialog] = useState<"" | "ship" | "ready" | "pay" | "cancel">(""), [menu, setMenu] = useState(false), [note, setNote] = useState(""), [saving, setSaving] = useState(false);
  const o = data?.order;
  useTitle(o ? `Поръчка № ${o.number}` : "Поръчка");
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select") || e.metaKey || e.ctrlKey || e.altKey || document.querySelector(".overlay") || !data) return;
      const k = e.key.toLowerCase();
      if (k === "k" && data.newerId) go(`/admin/orders/${data.newerId}`);
      else if (k === "j" && data.olderId) go(`/admin/orders/${data.olderId}`);
      else if (k === "p") go(`/admin/orders/print?ids=${data.order.id}`);
    };
    addEventListener("keydown", keys); return () => removeEventListener("keydown", keys);
  }, [data, go]);
  useEffect(() => { if (!menu) return; const close = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest(".menu-wrap")) setMenu(false); }; addEventListener("click", close); return () => removeEventListener("click", close); }, [menu]);

  if (!data || !o) return <div className="view">{error ? <Failed text={error} retry={reload} /> : <Loading rows={8} />}</div>;
  const step = nextStep(o), pay = payState(o), late = orderLateness(o), byId = new Map(data.products.map(p => [p.id, p]));
  // Show the saved order at once, then refresh its history from the server.
  const saved = (next: Order, text: string, undo?: () => void) => { setData(d => d && { ...d, order: { ...d.order, ...next } }); void reload(); toast(text, undo); };
  const back = (text: string) => async () => { const r = await act(o, "back"); if (r) saved(r.order, text); };
  async function run(key: string) {
    setMenu(false);
    if (key === "confirm") { const r = await act(o!, "confirm", { notify: data!.mail }); if (r) saved(r.order, `№ ${o!.number} е потвърдена${r.mailed ? " · клиентът получи имейл" : ""}`, r.mailed ? undefined : async () => { const b = await act(r.order, "back"); if (b) saved(b.order, "Потвърждението е отменено"); }); }
    else if (key === "complete") { const r = await act(o!, "complete"); if (r) saved(r.order, `№ ${o!.number} е приключена`, async () => { const b = await act(r.order, "back"); if (b) saved(b.order, "Поръчката е върната"); }); }
    else if (key === "back") confirm({ title: "Една стъпка назад?", text: o!.status === "SHIPPED" ? "Поръчката става отново „Потвърдена“ и товарителницата се изтрива." : o!.status === "COMPLETED" ? "Поръчката отново става отворена." : o!.readyAt ? "Поръчката вече няма да е „Готова за вземане“." : "Поръчката отново става „Нова“.", ok: "Върни назад", onOk: () => void back("Поръчката е върната една стъпка назад")() });
    else if (key === "unpay") { const r = await act(o!, "unpaid"); if (r) saved(r.order, "Плащането е премахнато"); }
    else if (key === "ref") { void navigator.clipboard?.writeText(`Поръчка ${o!.number}`); toast(`Копирано: Поръчка ${o!.number}`); }
    else setDialog(key as "ship" | "ready" | "pay" | "cancel");
  }
  async function addNote(e: React.FormEvent) {
    e.preventDefault(); const body = note.trim(); if (!body || saving) return;
    setSaving(true);
    try { const r = await api<{ note: OrderNote }>(`/api/admin/orders/${o!.id}/notes`, { method: "POST", body: JSON.stringify({ body }) }); setData(d => d && { ...d, order: { ...d.order, staffNotes: [r.note, ...d.order.staffNotes] } }); setNote(""); toast("Бележката е добавена"); }
    catch (err) { toast(err instanceof Error ? err.message : "Бележката не е запазена."); }
    finally { setSaving(false); }
  }
  const copy = (text: string) => { void navigator.clipboard?.writeText(text); toast(`Копирано: ${text}`); };
  const who = (actorId: string) => actorId === userId ? "Вие" : `Служител ${actorId.slice(0, 4)}`;
  const initials = (actorId: string) => actorId === userId ? (email.split("@")[0].split(/[._-]/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join("") || "Вие") : actorId.slice(0, 2).toUpperCase();
  const feed = [
    ...data.events.map(e => ({ at: e.createdAt, key: e.id, node: <li key={e.id}><span className="dot-mark" /><p><b>{who(e.actorId)}</b> {STEP[e.action.replace(/\.mail$/, "")] ?? e.action}{e.action === "order.cancelled" && o.cancelReason ? `: ${o.cancelReason}` : ""}{e.action.endsWith(".mail") && <span className="to-customer">имейл до клиента</span>}</p><time dateTime={e.createdAt} title={dateTime(e.createdAt)}>{ago(e.createdAt)}</time></li> })),
    ...o.staffNotes.map(n => ({ at: n.createdAt, key: n.id, node: <li key={n.id} className="note-item"><span className="avatar sm">{initials(n.actorId)}</span><div><p><b>{who(n.actorId)}</b> <time dateTime={n.createdAt} title={dateTime(n.createdAt)}>{ago(n.createdAt)}</time></p><blockquote>{n.body}</blockquote></div></li> })),
  ].sort((a, b) => +new Date(b.at) - +new Date(a.at));
  const heading = o.status === "CANCELLED" ? "Отказана" : o.status === "COMPLETED" ? (o.carrier ? `Доставена с ${L.carrier[o.carrier]}` : "Предадена на клиента") : o.carrier ? `Изпратена с ${L.carrier[o.carrier]}` : o.deliveryMethod === "PICKUP" ? (o.readyAt ? "Чака клиента в склада" : "За приготвяне") : o.status === "NEW" ? "За потвърждаване" : "За изпращане";

  return <div className="view order-view">
    <div className="crumb-row"><nav className="crumbs"><AdminLink href="/admin/orders">Поръчки</AdminLink><span>/</span><span>№ {o.number}</span></nav>
      <div className="pager">
        <AdminLink className="icon-btn" href={data.newerId ? `/admin/orders/${data.newerId}` : "#"} aria-disabled={!data.newerId || undefined} aria-label="По-нова поръчка (K)" title="По-нова · K"><Icon name="left" /></AdminLink>
        <AdminLink className="icon-btn" href={data.olderId ? `/admin/orders/${data.olderId}` : "#"} aria-disabled={!data.olderId || undefined} aria-label="По-стара поръчка (J)" title="По-стара · J"><Icon name="right" /></AdminLink>
      </div></div>
    <div className="title-row">
      <div className="min0"><div className="title-line"><h1>№ {o.number}</h1><StatusPill o={o} /><PayPill o={o} /></div>
        <p>{o.companyName ?? o.customerName} · получена <time dateTime={o.createdAt} title={dateTime(o.createdAt)}>{ago(o.createdAt)}</time> · {int(pieces(o))} бр. · <b className="ink">{eur(o.totalCents)}</b> с ДДС{late && <> · <span className="finding">{late}</span></>}</p></div>
      <div className="actions">
        <AdminLink className="btn" href={`/admin/orders/print?ids=${o.id}`} title="Печат на опис · P"><Icon name="print" />Опис</AdminLink>
        <div className="menu-wrap">
          <button className="btn icon-only" aria-haspopup="menu" aria-expanded={menu} aria-label="Още действия" onClick={() => setMenu(m => !m)}><Icon name="more" /></button>
          {menu && <div className="menu" role="menu">
            {o.paymentMethod === "BANK_TRANSFER" && <button role="menuitem" onClick={() => void run("ref")}><Icon name="copy" />Копирай основание за превод</button>}
            <a role="menuitem" href={`mailto:${o.email}?subject=${encodeURIComponent(`Поръчка № ${o.number}`)}`}><Icon name="mail" />Пиши на клиента</a>
            <a role="menuitem" href={data.statusPath} target="_blank" rel="noopener"><Icon name="external" />Виж като клиента</a>
            {(o.status !== "NEW" && o.status !== "CANCELLED") && <button role="menuitem" onClick={() => void run("back")}><Icon name="back" />Една стъпка назад</button>}
            {["NEW", "CONFIRMED"].includes(o.status) && <button role="menuitem" className="danger" onClick={() => void run("cancel")}>Откажи поръчката…</button>}
          </div>}
        </div>
        {step && <button className="btn primary" onClick={() => void run(step.key)}>{step.label}</button>}
      </div>
    </div>

    <div className="grid g-detail">
      <div className="stack">
        <section className="card items-card">
          <div className="card-head"><h2>{heading}</h2><div className="meta">{o.lines.length} {o.lines.length === 1 ? "артикул" : "артикула"} · {int(pieces(o))} бр.</div></div>
          {o.carrier && <div className="parcel">
            <div className="parcel-id"><span className={`carrier-mark c-${o.carrier}`}>{L.carrier[o.carrier]}</span>
              {o.trackingNumbers.map((n, i) => { const link = trackingLink(o.carrier, n, o.trackingUrl); return <span className="track" key={n}><span className="mono">{n}</span>{o.trackingNumbers.length > 1 && <small>пратка {i + 1} от {o.trackingNumbers.length}</small>}<button className="icon-btn sm" aria-label={`Копирай ${n}`} onClick={() => copy(n)}><Icon name="copy" /></button>{link && <a className="link" href={link} target="_blank" rel="noopener noreferrer">Проследи<Icon name="external" className="ext" /></a>}</span>; })}
              {o.carrier === "OWN" && <span className="muted">без товарителница</span>}</div>
            <p>Изпратена {o.shippedAt && <time dateTime={o.shippedAt} title={dateTime(o.shippedAt)}>{ago(o.shippedAt)}</time>}{o.status === "SHIPPED" && <> · <button className="link" onClick={() => setDialog("ship")}>Промени</button></>}</p>
          </div>}
          <div className="lines">{o.lines.map(l => { const p = byId.get(l.productId), short = p && o.status === "NEW" ? l.quantity - p.stock : 0; return <div className="oline" key={l.id}>
            {p?.coverImageKey ? <CoverImage id={p.id} version={p.coverImageKey} className="thumb" /> : <span className="thumb empty"><Icon name="box" /></span>}
            <div className="min0"><AdminLink className="link-plain" href={`/admin/products/${l.productId}`}><b>{l.name}</b></AdminLink>
              <small><span className="mono">{l.sku}</span>{p?.lengthMm && p.widthMm && p.heightMm ? ` · ${p.lengthMm} × ${p.widthMm} × ${p.heightMm} мм` : ""}</small>
              {o.status === "NEW" && p && (short > 0 ? <small className="finding">на склад {int(p.stock)} бр., не достигат {int(short)}</small> : <small>на склад още {int(p.stock)} бр. след тази поръчка</small>)}</div>
            <div className="num qty"><b>{int(l.quantity)}</b> бр.</div>
            <div className="num unit">{eur(l.unitCents)}</div>
            <div className="num total"><b>{eur(l.unitCents * l.quantity)}</b></div>
          </div>; })}</div>
          {step && step.key !== "complete" && <div className="card-actions"><span className="muted">{o.status === "NEW" ? `Проверете наличността и потвърдете.${data.mail ? " Клиентът получава имейл." : ""}` : o.deliveryMethod === "PICKUP" ? `Вземане от ${WAREHOUSE}.` : `${L.delivery[o.deliveryMethod]}: ${o.city}, ${o.address}.`}</span><button className="btn primary" onClick={() => void run(step.key)}>{step.label}</button></div>}
        </section>

        <section className="card">
          <div className="card-head"><h2>Плащане</h2>{pay && <span className={`pill ${pay.cls}`}>{pay.text}</span>}<div className="meta">{L.payment[o.paymentMethod]}</div></div>
          <div className="card-body">
            <dl className="sums"><dt>Междинна сума без ДДС</dt><dd>{eur(o.subtotalCents)}</dd><dt>ДДС 20%</dt><dd>{eur(o.vatCents)}</dd><dt>Доставка</dt><dd className="muted">{o.deliveryMethod === "PICKUP" ? "няма" : "плаща се на куриера"}</dd>
              <dt className="grand">Общо с ДДС</dt><dd className="grand">{eur(o.totalCents)}</dd></dl>
            <div className="pay-foot">{o.status === "CANCELLED" ? (o.paidAt ? <p className="notice">Поръчката е платена: върнете {eur(o.totalCents)} на клиента.</p> : <p className="muted">Не е платена. Няма какво да се връща.</p>)
              : o.paidAt ? <><p className="muted">Платена на {dateTime(o.paidAt)}</p><button className="btn small ghost" onClick={() => void run("unpay")}>Премахни плащането</button></>
              : o.paymentMethod === "CASH_ON_DELIVERY" ? <><p className="muted">Клиентът плаща {eur(o.totalCents)} на {o.deliveryMethod === "PICKUP" ? "място в склада" : "куриера"}. Отбележете, когато сумата пристигне.</p><button className="btn small" onClick={() => void run("pay")}>Отбележи като платена</button></>
              : <><p className="muted">Основание за превод: <b className="ink">Поръчка {o.number}</b><button className="icon-btn sm" aria-label="Копирай основанието" onClick={() => void run("ref")}><Icon name="copy" /></button></p><button className="btn small" onClick={() => void run("pay")}>Отбележи като платена</button></>}</div>
          </div>
        </section>

        <section className="card">
          <div className="card-head"><h2>Хронология</h2><div className="meta">бележките се виждат само от екипа</div></div>
          <div className="card-body">
            <form className="note-form" onSubmit={addNote}><span className="avatar sm">{initials(userId)}</span>
              <textarea className="input" rows={1} maxLength={2000} placeholder="Бележка за екипа: обаждане, уговорка, проблем с наличността…" aria-label="Бележка за екипа" value={note} onChange={e => { setNote(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${e.target.scrollHeight}px`; }} />
              <button className="btn" disabled={saving || !note.trim()}>Добави</button></form>
            <ol className="feed">{feed.map(f => f.node)}
              <li><span className="dot-mark" /><p>Поръчката е получена през сайта{o.locale === "en" ? " (на английски)" : ""}</p><time dateTime={o.createdAt} title={dateTime(o.createdAt)}>{ago(o.createdAt)}</time></li></ol>
          </div>
        </section>
      </div>

      <div className="stack aside-col">
        {o.notes && <section className="card"><div className="card-head"><h2>Бележка от клиента</h2></div><div className="card-body"><blockquote className="customer-note">„{o.notes}“</blockquote></div></section>}
        <section className="card">
          <div className="card-head"><h2>Клиент</h2><div className="meta">{data.fromCustomer > 1 ? <AdminLink className="link" href={`/admin/orders?view=all&q=${encodeURIComponent(o.email)}`}>{data.fromCustomer} поръчки</AdminLink> : "първа поръчка"}</div></div>
          <div className="card-body kvs">
            {o.companyName && <p><b>{o.companyName}</b>{o.companyEik && <><br /><span className="muted">ЕИК <span className="mono">{o.companyEik}</span>{o.companyVat && <> · ДДС <span className="mono">{o.companyVat}</span></>}</span></>}</p>}
            <p>{o.customerName}{!o.companyName && <><br /><span className="muted">физическо лице</span></>}</p>
            <p className="contact"><a className="link" href={`mailto:${o.email}`}>{o.email}</a><button className="icon-btn sm" aria-label="Копирай имейла" onClick={() => copy(o.email)}><Icon name="copy" /></button></p>
            <p className="contact"><a className="link" href={`tel:${o.phone.replace(/\s/g, "")}`}>{o.phone}</a><button className="icon-btn sm" aria-label="Копирай телефона" onClick={() => copy(o.phone)}><Icon name="copy" /></button></p>
          </div>
        </section>
        <section className="card">
          <div className="card-head"><h2>Доставка</h2><div className="meta">{L.delivery[o.deliveryMethod]}</div></div>
          <div className="card-body kvs">{o.deliveryMethod === "PICKUP" ? <><p>{WAREHOUSE}</p><p className="muted">Клиентът взема поръчката сам. Без товарителница.</p></>
            : <><p className="contact">{o.city}, {o.address}<button className="icon-btn sm" aria-label="Копирай данните за товарителницата" title="Копирай за товарителницата" onClick={() => copy(`${o.customerName}, ${o.phone}, ${o.city}, ${o.address}`)}><Icon name="copy" /></button></p><p className="muted">Получател: {o.customerName}, {o.phone}</p></>}</div>
        </section>
      </div>
    </div>

    {dialog === "ship" && <ShipDialog o={o} mail={data.mail} onClose={() => setDialog("")} onDone={(n, mailed) => { setDialog(""); saved(n, o.status === "SHIPPED" ? "Пратката е запазена" : `№ ${o.number} е изпратена${mailed ? " · клиентът получи имейл" : ""}`, o.status === "SHIPPED" || mailed ? undefined : async () => { const b = await act(n, "back"); if (b) saved(b.order, "Изпращането е отменено"); }); }} />}
    {dialog === "ready" && <ReadyDialog o={o} mail={data.mail} onClose={() => setDialog("")} onDone={(n, mailed) => { setDialog(""); saved(n, `№ ${o.number} чака клиента${mailed ? " · клиентът получи имейл" : ""}`, mailed ? undefined : async () => { const b = await act(n, "back"); if (b) saved(b.order, "Отменено"); }); }} />}
    {dialog === "pay" && <PayDialog o={o} onClose={() => setDialog("")} onDone={n => { setDialog(""); saved(n, `№ ${o.number} е платена`, async () => { const b = await act(n, "unpaid"); if (b) saved(b.order, "Плащането е премахнато"); }); }} />}
    {dialog === "cancel" && <CancelDialog o={o} mail={data.mail} onClose={() => setDialog("")} onDone={(n, mailed) => { setDialog(""); saved(n, `№ ${o.number} е отказана${mailed ? " · клиентът получи имейл" : ""}`); }} />}
  </div>;
}
