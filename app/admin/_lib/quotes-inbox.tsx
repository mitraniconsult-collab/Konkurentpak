"use client";
// Запитвания: a list by status on the left, the selected enquiry on the right.
import { useEffect, useState } from "react";
import { AdminLink, useAdmin } from "./admin";
import { describeAudit, useData } from "./data";
import { ago, dims, eur, int, isLate, notesWithoutProduct, quoteStatusLabel, quotedSku, waited, type AuditEvent, type Product, type Quote } from "./model";
import { BoxFigure, Empty, Failed, Icon, Loading, useTitle } from "./ui";
import { quoteStatuses, type QuoteStatusValue } from "../../../lib/quote-status";

const TABS: [string, string, (q: Quote) => boolean][] = [
  ["NEW", "Нови", q => q.status === "NEW"], ["REVIEWING", "В работа", q => q.status === "REVIEWING"],
  ["QUOTED", "Оферти", q => q.status === "QUOTED"], ["DONE", "Приключени", q => q.status === "ACCEPTED" || q.status === "DECLINED"],
];

export function QuotesInbox({ id }: { id?: string }) {
  const { api, role, userId, toast, refreshCounts, go, email: staffEmail } = useAdmin();
  const { data, error, reload, setData } = useData(async () => {
    const [quotes, catalog, audit] = await Promise.all([api<{ quotes: Quote[] }>("/api/admin/quotes"), api<{ products: Product[] }>("/api/admin/catalog"), role === "admin" ? api<{ events: AuditEvent[] }>("/api/admin/audit") : Promise.resolve({ events: [] })]);
    return { quotes: quotes.quotes, products: catalog.products, events: audit.events };
  }, [api, role]);
  const [tab, setTab] = useState("NEW"), [q, setQ] = useState(""), [busy, setBusy] = useState(false), [wide, setWide] = useState(true);
  useEffect(() => { const m = matchMedia("(min-width: 721px)"); setWide(m.matches); const on = () => setWide(m.matches); m.addEventListener("change", on); return () => m.removeEventListener("change", on); }, []);
  const quotes = data?.quotes ?? [];
  const chosen = quotes.find(x => x.id === id);
  useEffect(() => { if (chosen) setTab(TABS.find(t => t[2](chosen))![0]); }, [chosen?.id]);
  const term = q.trim().toLowerCase();
  const list = quotes.filter(TABS.find(t => t[0] === tab)![2]).filter(x => !term || `${x.customerName} ${x.company ?? ""} ${x.email}`.toLowerCase().includes(term))
    .sort((a, b) => tab === "NEW" ? +new Date(a.createdAt) - +new Date(b.createdAt) : +new Date(b.createdAt) - +new Date(a.createdAt));
  const selected = chosen ?? (wide ? list[0] : undefined);
  useTitle(selected ? selected.company || selected.customerName : "Запитвания");

  async function setStatus(status: QuoteStatusValue) {
    if (!selected || busy || selected.status === status) return;
    setBusy(true);
    try {
      await api("/api/admin/quotes", { method: "PATCH", body: JSON.stringify({ id: selected.id, status }) });
      setData(d => d && { ...d, quotes: d.quotes.map(x => x.id === selected.id ? { ...x, status } : x), events: [{ id: `local-${Date.now()}`, actorId: userId, action: `quote.${status.toLowerCase()}`, targetId: selected.id, createdAt: new Date().toISOString() }, ...d.events] });
      toast(`Статус: ${quoteStatusLabel[status]}`); refreshCounts();
    } catch (e) { toast(e instanceof Error ? e.message : "Статусът не е запазен."); }
    finally { setBusy(false); }
  }

  return <div className="view flush"><div className="inbox" data-open={id ? "detail" : "list"}>
    <div className="pane list-pane">
      <div className="pane-head">
        {selected ? <h2 className="pane-h">Запитвания</h2> : <h1>Запитвания</h1>}
        <input className="input small mb-s" placeholder="Търсене по клиент, фирма или имейл" aria-label="Търсене в запитванията" value={q} onChange={e => setQ(e.target.value)} />
        <div className="tabs" role="tablist">{TABS.map(([k, text, test]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); if (id) go("/admin/quotes"); }}>{text}<span className="num">{quotes.filter(test).length}</span></button>)}</div>
      </div>
      {error && <div className="pad"><Failed text={error} retry={reload} /></div>}
      {!data ? !error && <div className="pad"><Loading rows={5} /></div> : list.length ? list.map(x => <AdminLink key={x.id} href={`/admin/quotes/${x.id}`} className={`irow ${x.status === "NEW" ? "unread" : ""}`} aria-current={selected?.id === x.id ? "true" : undefined}>
        <span className="box-mini"><BoxFigure l={x.lengthMm} w={x.widthMm} h={x.heightMm} box={[52, 40]} /></span>
        <span className="min0"><b>{x.company || x.customerName}</b><small>{int(x.lengthMm)} × {int(x.widthMm)} × {int(x.heightMm)} мм · <span className="num">{int(x.quantity)}</span> бр.</small><small>{x.company ? x.customerName : x.email}</small></span>
        <span className={`when ${x.status === "NEW" && isLate(x.createdAt) ? "late" : ""}`}>{x.status === "NEW" ? `чака ${waited(x.createdAt)}` : ago(x.createdAt)}</span>
      </AdminLink>) : <Empty>{term ? "Няма запитвания по това търсене." : tab === "NEW" ? "Няма нови запитвания. Новите от сайта се появяват тук." : "Няма запитвания в този раздел."}</Empty>}
    </div>
    <div className="pane detail-pane">{selected && data ? <QuoteDetail key={selected.id} quote={selected} products={data.products} events={data.events.filter(e => e.targetId === selected.id)} busy={busy} setStatus={setStatus} me={userId} staffEmail={staffEmail} />
      : <div className="detail"><p className="muted">{data && !list.length ? "" : "Изберете запитване вляво."}</p></div>}</div>
  </div></div>;
}

function QuoteDetail({ quote: x, products, events, busy, setStatus, me, staffEmail }: { quote: Quote; products: Product[]; events: AuditEvent[]; busy: boolean; setStatus: (s: QuoteStatusValue) => void; me: string; staffEmail: string }) {
  const { toast } = useAdmin();
  const sku = quotedSku(x.notes), product = sku ? products.find(p => p.sku === sku) : undefined, note = notesWithoutProduct(x.notes);
  const size = dims(x.lengthMm, x.widthMm, x.heightMm)!;
  const total = product && product.priceCents > 0 ? product.priceCents * x.quantity : null;
  const short = product && product.status === "ACTIVE" && product.stock < x.quantity ? x.quantity - product.stock : 0;
  const first = x.customerName.split(" ")[0];
  const subject = `Оферта: ${product?.nameBg ?? "кутия"} ${x.lengthMm}×${x.widthMm}×${x.heightMm} мм, ${int(x.quantity)} бр.`;
  const body = `Здравейте, ${first},\n\nБлагодарим за запитването. Предлагаме:\n\n${product?.nameBg ?? "Кутия от велпапе"}, ${size}\nКоличество: ${int(x.quantity)} бр.\nЕдинична цена: … € без ДДС\nСрок за изработка: … работни дни\n\nПоздрави,\n${staffEmail}\nКонкурент Пак`;
  return <div className="detail">
    <AdminLink className="btn small ghost back-btn" href="/admin/quotes"><Icon name="back" />Всички запитвания</AdminLink>
    <div className="detail-head">
      <div className="min0"><h1>{x.company || x.customerName}</h1><p>{x.company ? `${x.customerName} · ` : ""}получено {ago(x.createdAt)}</p></div>
      <div className="actions">
        <button className="btn" onClick={() => { void navigator.clipboard?.writeText(x.email); toast("Имейлът е копиран"); }}><Icon name="copy" />Копирай имейла</button>
        <a className="btn primary" href={`mailto:${x.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}><Icon name="mail" />Отговори с оферта</a>
      </div>
    </div>
    <div className="status-steps" role="group" aria-label="Статус на запитването">{quoteStatuses.map(s => <button key={s} disabled={busy} aria-pressed={x.status === s} onClick={() => setStatus(s)}>{quoteStatusLabel[s]}</button>)}</div>
    <p className="hint mb">Статусът е за екипа. Клиентът не получава съобщение при промяна.</p>
    <div className="spec">
      <figure><BoxFigure l={x.lengthMm} w={x.widthMm} h={x.heightMm} box={[250, 180]} a4 /><figcaption>В мащаб, до лист A4</figcaption></figure>
      <dl className="kv">
        <dt>Размери</dt><dd className="num">{size}</dd>
        <dt>Количество</dt><dd><span className="num">{int(x.quantity)}</span> бр.</dd>
        <dt>Продукт</dt><dd>{product ? <><AdminLink className="link" href={`/admin/products/${product.id}`}>{product.nameBg}</AdminLink> <span className="muted">· {product.status === "ACTIVE" ? `${int(product.stock)} бр. на склад` : "не е активен"}</span></> : sku ? <span className="muted">{sku} (не е в каталога)</span> : <span className="dash">—</span>}</dd>
        <dt>Материал</dt><dd>{x.material || <span className="dash">—</span>}</dd>
        <dt>Имейл</dt><dd><a className="link" href={`mailto:${x.email}`}>{x.email}</a></dd>
        <dt>Телефон</dt><dd>{x.phone ? <a className="link num" href={`tel:${x.phone.replace(/\s/g, "")}`}>{x.phone}</a> : <span className="dash">—</span>}</dd>
        <dt>Фирма</dt><dd>{x.company || <span className="dash">—</span>}</dd>
      </dl>
    </div>
    {note && <blockquote className="note">„{note}“</blockquote>}
    {total !== null && <div className="estimate mb"><div><span className="muted">По каталожна цена</span><br /><span className="num">{int(x.quantity)} × {eur(product!.priceCents)}</span>{short > 0 && <> · <span className="finding">не достигат <span className="num">{int(short)}</span> бр. на склад</span></>}</div><b className="num">{eur(total)}</b></div>}
    <section>
      <h2 className="sub-h">Хронология</h2>
      {events.map(e => { const a = describeAudit(e, me, {}); return <div className="activity" key={e.id}><span className="avatar sm">{a.who === "Вие" ? "Вие" : a.who.slice(-4)}</span><p><b>{a.who}</b> {a.what.replace(/ (на|от)$/, "")}</p><small>{ago(e.createdAt)}</small></div>; })}
      <div className="activity"><span className="avatar sm plain"><Icon name="enquiry" /></span><p>Запитването е получено през сайта</p><small>{ago(x.createdAt)}</small></div>
    </section>
  </div>;
}
