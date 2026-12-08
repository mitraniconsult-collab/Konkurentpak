"use client";
// История: the last 100 staff actions, in words (administrators only).
import { useState } from "react";
import { useAdmin } from "../_lib/admin";
import { describeAudit, useData } from "../_lib/data";
import { dateTime, type AuditEvent, type ContentPage, type Product, type Quote } from "../_lib/model";
import { Failed, Loading, useTitle } from "../_lib/ui";

export default function Audit() {
  useTitle("История");
  const { api, role, userId } = useAdmin();
  const [mine, setMine] = useState(false);
  const { data, error, reload } = useData(async () => {
    if (role !== "admin") return null;
    const [audit, catalog, quotes, pages] = await Promise.all([api<{ events: AuditEvent[] }>("/api/admin/audit"), api<{ products: Product[] }>("/api/admin/catalog"), api<{ quotes: Quote[] }>("/api/admin/quotes"), api<{ pages: ContentPage[] }>("/api/admin/pages")]);
    return { events: audit.events, ctx: { products: catalog.products, quotes: quotes.quotes, pages: pages.pages } };
  }, [api, role]);
  if (role !== "admin") return <div className="view"><div className="title-row"><div><h1>История</h1><p>Само администратор може да преглежда историята.</p></div></div></div>;
  const events = (data?.events ?? []).filter(e => !mine || e.actorId === userId);
  return <div className="view">
    <div className="title-row"><div><h1>История</h1><p>Последните 100 действия на екипа. Без пароли и без съдържание на клиентски запитвания.</p></div>
      <div className="actions"><label className="check"><input type="checkbox" checked={mine} onChange={e => setMine(e.target.checked)} />Само моите</label></div></div>
    {error && <Failed text={error} retry={reload} />}
    {!data ? !error && <Loading rows={8} /> : <div className="card narrow-wide"><table className="data compact">
      <thead><tr><th>Кой</th><th>Действие</th><th>Обект</th><th className="num">Кога</th></tr></thead>
      <tbody>{events.length ? events.map(e => { const a = describeAudit(e, userId, data.ctx); return <tr key={e.id} className="no-hover"><td><div className="cell-id"><span className="avatar sm">{a.who === "Вие" ? "Вие" : a.who.slice(-4)}</span><b className="w500">{a.who}</b></div></td><td>{a.what}</td><td className="muted">{a.target || "—"}</td><td className="num muted small">{dateTime(e.createdAt)}</td></tr>; })
        : <tr className="no-hover"><td colSpan={4} className="muted center">Няма действия.</td></tr>}</tbody>
    </table></div>}
  </div>;
}
