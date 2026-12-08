"use client";
// Страници: the six site texts, BG and EN side by side, with legal approval for the legal ones.
import { useEffect, useMemo, useState } from "react";
import { useAdmin } from "../_lib/admin";
import { useData } from "../_lib/data";
import { ago, type ContentPage } from "../_lib/model";
import { legalSlugs, pageSlugs } from "../../../lib/content-input";
import { Failed, Loading, useTitle } from "../_lib/ui";

const isLegal = (slug: string) => (legalSlugs as readonly string[]).includes(slug);
const NAMES: Record<string, string> = { about: "За нас", contact: "Контакти", privacy: "Поверителност", cookies: "Бисквитки", terms: "Условия", delivery: "Доставка" };

export default function Pages() {
  useTitle("Страници");
  const { api, role, toast, setDirty, confirm } = useAdmin();
  const { data, error, reload, setData } = useData(() => api<{ pages: ContentPage[] }>("/api/admin/pages").then(d => d.pages), [api]);
  const [slug, setSlug] = useState<string>(pageSlugs[0]), [form, setForm] = useState<ContentPage | null>(null), [approved, setApproved] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const stored = useMemo(() => data?.find(p => p.slug === slug) ?? { slug, titleBg: "", titleEn: "", bodyBg: "", bodyEn: "", published: false, legalReviewRequired: isLegal(slug) }, [data, slug]);
  useEffect(() => { if (data) { setForm(stored); setApproved(false); setMessage(""); } }, [data, stored]);
  const changed = !!form && JSON.stringify(form) !== JSON.stringify(stored);
  useEffect(() => { setDirty(changed || approved); }, [changed, approved, setDirty]);
  useEffect(() => () => setDirty(false), [setDirty]);
  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!form || busy) return;
    setBusy(true); setMessage("");
    try {
      const { page } = await api<{ page: ContentPage }>("/api/admin/pages", { method: "PUT", body: JSON.stringify({ ...form, legalApproved: approved }) });
      setData(list => [...(list ?? []).filter(p => p.slug !== page.slug), page]); setApproved(false); toast("Страницата е запазена");
    } catch (err) { setMessage(err instanceof Error ? err.message : "Страницата не е запазена."); }
    finally { setBusy(false); }
  }
  const pick = (next: string) => { if (next === slug) return; if (!changed) { setSlug(next); return; } confirm({ title: "Незапазени промени", text: "Промените по тази страница ще се загубят.", ok: "Продължи без запазване", onOk: () => setSlug(next) }); };
  const review = (data ?? []).filter(p => p.legalReviewRequired).length;
  return <div className="view">
    <div className="title-row"><div><h1>Страници</h1><p>{review ? <><span className="finding">{review} {review === 1 ? "правен текст чака" : "правни текста чакат"} одобрение</span> от дружеството преди пускане</> : "Всички правни текстове са одобрени."}</p></div></div>
    {error && <Failed text={error} retry={reload} />}
    {!data || !form ? !error && <Loading rows={6} /> : <div className="grid g-pages">
      <nav className="card page-list" aria-label="Страници">{pageSlugs.map(s => { const p = data.find(x => x.slug === s); return <button key={s} aria-current={s === slug ? "true" : undefined} onClick={() => pick(s)}>
        <b>{p?.titleBg || NAMES[s]}</b><small>{!p ? "още не е създадена" : p.legalReviewRequired ? <span className="missing">чака правна проверка</span> : p.published ? "публикувана" : "чернова"}</small></button>; })}</nav>
      <form className="card" onSubmit={save}>
        <div className="card-head"><h2>{form.titleBg || NAMES[slug]}</h2><div className="meta">{stored.updatedAt && <span>запазена {ago(stored.updatedAt)}</span>}{stored.published && <a className="link" href={`/bg/pages/${slug}`} target="_blank" rel="noopener">Виж ↗</a>}</div></div>
        <div className="card-body form-grid">
          <div className="two">{(["Bg", "En"] as const).map(l => <div key={l} className="lang-col"><h3><span className="flag">{l.toUpperCase()}</span>{l === "Bg" ? "Български" : "English"}</h3><div className="form-grid">
            <div className="field"><label htmlFor={`t${l}`}>{l === "Bg" ? "Заглавие" : "Title"}</label><input id={`t${l}`} className="input" required maxLength={200} value={form[`title${l}`]} onChange={e => setForm({ ...form, [`title${l}`]: e.target.value })} /></div>
            <div className="field"><label htmlFor={`b${l}`}>{l === "Bg" ? "Текст" : "Text"}</label><textarea id={`b${l}`} className="input" rows={16} required maxLength={25000} value={form[`body${l}`]} onChange={e => setForm({ ...form, [`body${l}`]: e.target.value })} /></div>
          </div></div>)}</div>
          <p className="hint">Текстът се показва като обикновен текст. HTML и скриптове не се изпълняват.</p>
          <label className="check"><input type="checkbox" checked={form.published} onChange={e => setForm({ ...form, published: e.target.checked })} />Публикувана</label>
          {isLegal(slug) && <div className="notice">Правният текст се маркира като проект, докато администратор не потвърди одобрение от дружеството. Всяка нова редакция изисква ново потвърждение.
            {role === "admin" && <label className="check mt"><input type="checkbox" checked={approved} onChange={e => setApproved(e.target.checked)} />Потвърждавам, че тази редакция е одобрена от дружеството.</label>}</div>}
          <div className="row-actions"><button className="btn primary" disabled={busy || (!changed && !approved)}>{busy ? "Запазване…" : "Запази страницата"}</button>{changed && <button type="button" className="btn" onClick={() => setForm(stored)}>Отхвърли</button>}</div>
          {message && <p className="form-note" role="status">{message}</p>}
        </div>
      </form>
    </div>}
  </div>;
}
