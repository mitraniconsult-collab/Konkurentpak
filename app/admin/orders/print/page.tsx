"use client";
// Опис за склада: one A4 packing list per order, with boxes to tick while picking.
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AdminLink, useAdmin } from "../../_lib/admin";
import { useData } from "../../_lib/data";
import { dateTime, eur, int, type Order, type OrderProduct } from "../../_lib/model";
import { Failed, Icon, Loading, useTitle } from "../../_lib/ui";
import { L, pieces } from "../../_lib/order-ui";

type Detail = { order: Order; products: OrderProduct[] };
export default function PrintPage() { return <Suspense><PackingLists /></Suspense>; }

function PackingLists() {
  useTitle("Опис за склада");
  const { api } = useAdmin(), ids = (useSearchParams().get("ids") ?? "").split(",").filter(id => /^[a-z0-9]{1,60}$/i.test(id)).slice(0, 50);
  const { data, error, reload } = useData(() => Promise.all(ids.map(id => api<Detail>(`/api/admin/orders/${id}`))), [api, ids.join(",")]);
  const printedAt = dateTime(new Date().toISOString());
  return <div className="view print-view">
    <div className="title-row no-print">
      <div><nav className="crumbs"><AdminLink href="/admin/orders">Поръчки</AdminLink><span>/</span><span>Печат</span></nav><h1>Опис за склада</h1><p>{ids.length} {ids.length === 1 ? "поръчка" : "поръчки"} · по един лист на поръчка</p></div>
      <div className="actions"><button className="btn primary" disabled={!data} onClick={() => print()}><Icon name="print" />Отпечатай</button></div>
    </div>
    {error ? <Failed text={error} retry={reload} /> : !data ? <Loading rows={6} /> : data.map(({ order: o, products }) => { const dims = new Map(products.map(p => [p.id, p])); return <article className="slip" key={o.id}>
      <header><img src="/img/favicon-192.png" alt="" width={28} height={28} /><div><b>Конкурент Пак ЕООД</b><span>бул. Илиянци 41, София · 02 925 1335</span></div><h2>Опис № {o.number}</h2></header>
      <div className="slip-meta">
        <div><span>Получател</span><b>{o.companyName ?? o.customerName}</b>{o.companyName && <>{o.customerName}<br /></>}{o.phone}</div>
        <div><span>Доставка</span><b>{L.delivery[o.deliveryMethod]}</b>{o.deliveryMethod === "PICKUP" ? "бул. Илиянци 41" : `${o.city}, ${o.address}`}</div>
        <div><span>Плащане</span><b>{o.paidAt ? "Платена" : L.payment[o.paymentMethod]}</b>{o.paymentMethod === "CASH_ON_DELIVERY" && !o.paidAt && `наложен платеж ${eur(o.totalCents)}`}</div>
      </div>
      <table><thead><tr><th className="tick-col">Взето</th><th>Артикул</th><th>Размер, мм</th><th className="num">Брой</th></tr></thead>
        <tbody>{o.lines.map(l => { const p = dims.get(l.productId); return <tr key={l.id}><td className="tick-col"><span className="tick" /></td><td><b>{l.name}</b><br /><span className="mono">{l.sku}</span></td><td>{p?.lengthMm && p.widthMm && p.heightMm ? `${p.lengthMm} × ${p.widthMm} × ${p.heightMm}` : "—"}</td><td className="num"><b>{int(l.quantity)}</b></td></tr>; })}</tbody>
        <tfoot><tr><td /><td colSpan={2}>Общо</td><td className="num"><b>{int(pieces(o))}</b></td></tr></tfoot></table>
      {o.notes && <p className="slip-note">Бележка от клиента: „{o.notes}“</p>}
      <footer><span>Приготвил: ____________________</span><span>Проверил: ____________________</span><span>{printedAt}</span></footer>
    </article>; })}
  </div>;
}
