"use client";
import { useState } from "react";
import { AdminLink, useAdmin } from "../_lib/admin";
import { useData } from "../_lib/data";
import type { Category, Product } from "../_lib/model";
import { Failed, Loading, useTitle } from "../_lib/ui";

export default function Categories() {
  useTitle("Категории");
  const { api, role, toast } = useAdmin();
  const { data, error, reload } = useData(() => api<{ products: Product[]; categories: Category[] }>("/api/admin/catalog"), [api]);
  const [form, setForm] = useState({ nameBg: "", nameEn: "", slug: "" }), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  async function create(e: React.FormEvent) {
    e.preventDefault(); if (busy) return;
    if (!/^[a-z0-9][a-z0-9-]{0,119}$/.test(form.slug)) { setMessage("Адресът е от малки латински букви, цифри и тирета, напр. kutii-za-pica."); return; }
    setBusy(true); setMessage("");
    try { await api("/api/admin/categories", { method: "POST", body: JSON.stringify(form) }); setForm({ nameBg: "", nameEn: "", slug: "" }); toast("Категорията е създадена"); await reload(); }
    catch (err) { setMessage(err instanceof Error ? err.message : "Категорията не е записана."); }
    finally { setBusy(false); }
  }
  const count = (id: string, active?: boolean) => data?.products.filter(p => p.categoryId === id && (!active || p.status === "ACTIVE")).length ?? 0;
  return <div className="view">
    <div className="title-row"><div><h1>Категории</h1><p>{data ? `${data.categories.length} категории` : "Зареждане…"} · адресът на категория не се сменя след създаване</p></div></div>
    {error && <Failed text={error} retry={reload} />}
    <div className="grid g-2-1">
      <div className="card">{!data ? <div className="pad"><Loading rows={4} /></div> : <table className="data compact">
        <thead><tr><th>Категория</th><th>Адрес</th><th className="num">Активни</th><th className="num">Всички</th></tr></thead>
        <tbody>{data.categories.map(c => <tr key={c.id} className="no-hover"><td><b className="w500">{c.nameBg}</b></td><td className="muted">/{c.slug}</td><td className="num">{count(c.id, true)}</td><td className="num"><AdminLink className="link" href={`/admin/products`}>{count(c.id)}</AdminLink></td></tr>)}</tbody>
      </table>}</div>
      <section className="card"><div className="card-head"><h2>Нова категория</h2><div className="meta">само администратор</div></div><div className="card-body">
        {role !== "admin" ? <p className="muted">Само администратор може да създава категории.</p> : <form className="form-grid" onSubmit={create}>
          <div className="field"><label htmlFor="cat-bg">Име</label><input id="cat-bg" className="input" required maxLength={250} value={form.nameBg} onChange={e => setForm({ ...form, nameBg: e.target.value })} /></div>
          <div className="field"><label htmlFor="cat-en">Име на английски</label><input id="cat-en" className="input" maxLength={250} value={form.nameEn} onChange={e => setForm({ ...form, nameEn: e.target.value })} /></div>
          <div className="field"><label htmlFor="cat-slug">Адрес</label><input id="cat-slug" className="input" required maxLength={120} value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value.toLowerCase() })} /><span className="hint">Малки латински букви, цифри и тирета.</span></div>
          <button className="btn primary" disabled={busy}>{busy ? "Създаване…" : "Създай категория"}</button>
          {message && <p className="form-note" role="status">{message}</p>}
        </form>}
      </div></section>
    </div>
  </div>;
}
