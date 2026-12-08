"use client";
// Продукти: the catalogue as a table with state filters, search and bulk publish/archive.
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AdminLink, useAdmin } from "../_lib/admin";
import { useData } from "../_lib/data";
import { ago, dims, eur, int, productBody, type Category, type Product, type ProductStatus } from "../_lib/model";
import { attributeLabels } from "../../../lib/product-attributes";
import { CoverImage, Empty, Failed, Icon, Loading, ProductPill, useTitle } from "../_lib/ui";

type Filter = { id: string; label: string; test: (p: Product) => boolean; signal?: boolean; card?: boolean };
const live = (p: Product) => p.status !== "ARCHIVED";
const FILTERS: Filter[] = [
  { id: "all", label: "Всички", test: () => true, card: true },
  { id: "ACTIVE", label: "Активни", test: p => p.status === "ACTIVE", card: true },
  { id: "DRAFT", label: "Чернови", test: p => p.status === "DRAFT", card: true },
  { id: "ARCHIVED", label: "Архивирани", test: p => p.status === "ARCHIVED", card: true },
  { id: "nophoto", label: "Без снимка", test: p => live(p) && !p.coverImageKey, card: true, signal: true },
  { id: "nostock", label: "Без наличност", test: p => p.status === "ACTIVE" && p.priceCents > 0 && p.stock === 0 },
  { id: "noen", label: "Без име на английски", test: p => live(p) && !p.nameEn },
  { id: "onrequest", label: "Цена по запитване", test: p => live(p) && p.priceCents === 0 },
];
const label = (v?: string | null) => v ? (attributeLabels.bg as Record<string, string>)[v] ?? v : null;

export default function ProductsPage() { return <Suspense><Products /></Suspense>; }

function Products() {
  useTitle("Продукти");
  const { api, toast } = useAdmin(), params = useSearchParams();
  const [filter, setFilter] = useState(params.get("f") ?? "all"), [q, setQ] = useState(""), [category, setCategory] = useState(""), [selected, setSelected] = useState<Set<string>>(new Set()), [busy, setBusy] = useState(false);
  const { data, error, reload } = useData(() => api<{ products: Product[]; categories: Category[] }>("/api/admin/catalog"), [api]);
  const active = FILTERS.find(f => f.id === filter) ?? FILTERS[0];
  const rows = useMemo(() => (data?.products ?? []).filter(p => active.test(p) && (!category || p.categoryId === category) && (!q.trim() || `${p.nameBg} ${p.nameEn ?? ""} ${p.sku}`.toLowerCase().includes(q.trim().toLowerCase()))), [data, active, category, q]);
  const cat = (id: string) => data?.categories.find(c => c.id === id)?.nameBg ?? "";

  async function bulk(status: ProductStatus) {
    if (!data || busy) return;
    setBusy(true);
    const chosen = data.products.filter(p => selected.has(p.id)), failed: string[] = [];
    for (const p of chosen) {
      try { await api("/api/admin/catalog", { method: "PATCH", body: JSON.stringify({ ...productBody(p), status }) }); } catch { failed.push(p.nameBg); }
    }
    setBusy(false); setSelected(new Set()); await reload();
    toast(failed.length ? `Не се запазиха: ${failed.join(", ")}` : `${chosen.length} ${chosen.length === 1 ? "продукт е" : "продукта са"} ${status === "ACTIVE" ? "публикувани" : "архивирани"}`);
  }
  const toggle = (id: string) => setSelected(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const latest = data?.products.reduce<string | undefined>((a, p) => !a || (p.updatedAt && p.updatedAt > a) ? p.updatedAt : a, undefined);

  return <div className="view">
    <div className="title-row">
      <div><h1>Продукти</h1><p>{data ? <>{data.products.length} продукта в {data.categories.length} категории{latest && <> · последна промяна {ago(latest)}</>}</> : "Каталогът се зарежда…"}</p></div>
      <div className="actions"><AdminLink className="btn" href="/admin/categories">Категории</AdminLink><AdminLink className="btn primary" href="/admin/products/new"><Icon name="plus" />Нов продукт</AdminLink></div>
    </div>
    {error && <Failed text={error} retry={reload} />}
    {!data ? !error && <Loading rows={8} /> : <>
      <div className="counts" role="group" aria-label="Филтър по състояние">
        {FILTERS.filter(f => f.card || f.id === filter).map(f => { const n = data.products.filter(f.test).length; return <button key={f.id} className={`count-card ${f.signal && n ? "signal" : ""}`} aria-pressed={filter === f.id} onClick={() => { setFilter(f.id); setSelected(new Set()); }}><span>{f.label}</span><b className="num">{n}</b></button>; })}
      </div>
      <div className="toolbar">
        <input className="input small" placeholder="Търсене по име или SKU" aria-label="Търсене" value={q} onChange={e => setQ(e.target.value)} />
        <select className="select small" aria-label="Категория" value={category} onChange={e => setCategory(e.target.value)}><option value="">Всички категории</option>{data.categories.map(c => <option key={c.id} value={c.id}>{c.nameBg}</option>)}</select>
        <span className="total">{rows.length} от {data.products.length}</span>
      </div>
      {selected.size > 0 && <div className="bulk"><b>{selected.size} {selected.size === 1 ? "избран" : "избрани"}</b><button className="btn small" disabled={busy} onClick={() => void bulk("ACTIVE")}>Публикувай</button><button className="btn small" disabled={busy} onClick={() => void bulk("ARCHIVED")}>Архивирай</button><button className="btn small ghost push" onClick={() => setSelected(new Set())}>Откажи избора</button></div>}
      <div className="card"><table className="data">
        <thead><tr><th className="check-col"><input type="checkbox" className="check" aria-label="Избери всички показани" checked={rows.length > 0 && rows.every(r => selected.has(r.id))} onChange={e => setSelected(e.target.checked ? new Set(rows.map(r => r.id)) : new Set())} /></th><th>Продукт</th><th className="hide-sm">Конструкция</th><th className="num">Цена</th><th className="num">Наличност</th><th>Статус</th><th className="hide-sm num">Последна промяна</th></tr></thead>
        <tbody>{rows.length ? rows.map(p => <tr key={p.id} className={selected.has(p.id) ? "selected" : ""}>
          <td className="check-col"><input type="checkbox" className="check" aria-label={`Избери ${p.nameBg}`} checked={selected.has(p.id)} onChange={() => toggle(p.id)} /></td>
          <td><div className="cell-id"><CoverImage id={p.id} version={p.coverImageKey} /><div className="min0"><AdminLink className="row-link" href={`/admin/products/${p.id}`}><b>{p.nameBg}</b></AdminLink><small>{p.sku} · {cat(p.categoryId)}</small></div></div></td>
          <td className="hide-sm muted">{[p.flute && `${p.flute} вълна`, label(p.colour)?.toLowerCase(), label(p.material)?.toLowerCase()].filter(Boolean).join(" · ") || <span className="dash">—</span>}<br /><span className="num">{dims(p.lengthMm, p.widthMm, p.heightMm) ?? ""}</span></td>
          <td className="num price">{p.priceCents > 0 ? eur(p.priceCents) : <span className="muted">по запитване</span>}</td>
          <td className="num stock">{p.status === "ARCHIVED" || p.priceCents === 0 ? <span className="dash">—</span> : <><span className={p.status === "ACTIVE" && !p.stock ? "stock-out" : ""}>{int(p.stock)}</span> <span className="muted">бр.</span></>}</td>
          <td className="status"><ProductPill status={p.status} /></td>
          <td className="hide-sm num muted small">{p.updatedAt ? ago(p.updatedAt) : ""}</td>
        </tr>) : <tr className="no-hover"><td colSpan={7}><Empty>{data.products.length ? <>Няма продукти по тези условия. <button className="link" onClick={() => { setFilter("all"); setQ(""); setCategory(""); }}>Покажи всички</button></> : <>Каталогът е празен. <AdminLink className="link" href="/admin/products/new">Добавете първия продукт</AdminLink></>}</Empty></td></tr>}</tbody>
      </table></div>
      <p className="foot-note">Показват се до 100 последно променени продукта.</p>
    </>}
  </div>;
}
