"use client";
// One product: main content on the left, status/photo/organisation on the right, one save bar for all of it.
import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AdminLink, useAdmin } from "../../_lib/admin";
import { describeAudit, useData } from "../../_lib/data";
import { ago, parsePrice, priceInput, eur, type AuditEvent, type Category, type Product, type ProductStatus } from "../../_lib/model";
import { attributeLabels, colours, flutes, materials } from "../../../../lib/product-attributes";
import { BoxFigure, Failed, Icon, Loading, ProductPill, useTitle } from "../../_lib/ui";
import { ProductCover } from "../../product-cover";
import { ProductRelations } from "../../product-relations";

const FLUTE_THICKNESS: Record<string, string> = { E: "1,5–2,0 мм", B: "2,5–3,0 мм", C: "3,5–4,0 мм", EC: "5,0–5,5 мм", BC: "6,5–7,0 мм" };
const attr = (v: string) => (attributeLabels.bg as Record<string, string>)[v] ?? v;
type Form = { sku: string; slug: string; nameBg: string; nameEn: string; descriptionBg: string; descriptionEn: string; categoryId: string; status: ProductStatus; price: string; onRequest: boolean; stock: string; material: string; flute: string; colour: string; l: string; w: string; h: string };
const toForm = (p: Product): Form => ({ sku: p.sku, slug: p.slug, nameBg: p.nameBg, nameEn: p.nameEn ?? "", descriptionBg: p.descriptionBg ?? "", descriptionEn: p.descriptionEn ?? "", categoryId: p.categoryId, status: p.status,
  price: p.priceCents ? priceInput(p.priceCents) : "", onRequest: p.priceCents === 0, stock: String(p.stock), material: p.material ?? "", flute: p.flute ?? "", colour: p.colour ?? "", l: p.lengthMm ? String(p.lengthMm) : "", w: p.widthMm ? String(p.widthMm) : "", h: p.heightMm ? String(p.heightMm) : "" });
const blank = (categoryId: string): Form => ({ sku: "", slug: "", nameBg: "", nameEn: "", descriptionBg: "", descriptionEn: "", categoryId, status: "DRAFT", price: "", onRequest: false, stock: "0", material: "corrugated", flute: "", colour: "", l: "", w: "", h: "" });
const dim = (v: string) => { const n = Number(v); return v.trim() === "" ? null : Number.isSafeInteger(n) && n >= 1 && n <= 10000 ? n : NaN; };

function check(f: Form) {
  const e: Partial<Record<keyof Form, string>> = {};
  if (!f.nameBg.trim()) e.nameBg = "Въведете име на български.";
  if (!f.sku.trim()) e.sku = "Въведете SKU.";
  if (!/^[a-z0-9][a-z0-9-]*$/.test(f.slug)) e.slug = "Малки латински букви, цифри и тирета, напр. kashon-300.";
  if (!f.categoryId) e.categoryId = "Изберете категория.";
  if (!f.onRequest && parsePrice(f.price) === null) e.price = "Въведете цена, напр. 0,62, или отбележете „Цена по запитване“.";
  if (!/^\d+$/.test(f.stock.trim())) e.stock = "Цяло число, 0 или повече.";
  (["l", "w", "h"] as const).forEach(k => { if (Number.isNaN(dim(f[k]))) e[k] = "1–10 000 мм"; });
  return e;
}

export default function ProductPage() {
  const { id } = useParams<{ id: string }>(), isNew = id === "new";
  const router = useRouter();
  const { api, role, userId, toast, setDirty, dirty } = useAdmin();
  const { data, error, reload } = useData(async () => {
    const [catalog, audit] = await Promise.all([api<{ products: Product[]; categories: Category[] }>("/api/admin/catalog"), role === "admin" && !isNew ? api<{ events: AuditEvent[] }>("/api/admin/audit") : Promise.resolve({ events: [] })]);
    return { ...catalog, events: audit.events.filter(e => e.targetId === id) };
  }, [api, role, id]);
  const product = data?.products.find(p => p.id === id);
  const [form, setForm] = useState<Form | null>(null), [saved, setSaved] = useState<Form | null>(null);
  const [related, setRelated] = useState<string[] | null>(null), [savedRelated, setSavedRelated] = useState<string[] | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({}), [busy, setBusy] = useState(false), [failure, setFailure] = useState("");
  useTitle(isNew ? "Нов продукт" : product?.nameBg ?? "Продукт");

  useEffect(() => {
    if (!data || form) return;
    const start = isNew ? blank(data.categories[0]?.id ?? "") : product ? toForm(product) : null;
    setForm(start); setSaved(start);
  }, [data, form, isNew, product]);
  const changed = useMemo(() => JSON.stringify(form) !== JSON.stringify(saved) || JSON.stringify(related) !== JSON.stringify(savedRelated), [form, saved, related, savedRelated]);
  useEffect(() => { setDirty(changed); }, [changed, setDirty]);
  useEffect(() => () => setDirty(false), [setDirty]);

  async function save() {
    if (!form || busy) return;
    const found = check(form); setErrors(found);
    if (Object.keys(found).length) { setFailure("Поправете отбелязаните полета."); return; }
    setBusy(true); setFailure("");
    const body = { ...(isNew ? {} : { id }), sku: form.sku.trim(), slug: form.slug, nameBg: form.nameBg.trim(), nameEn: form.nameEn.trim(), descriptionBg: form.descriptionBg, descriptionEn: form.descriptionEn, categoryId: form.categoryId, status: form.status,
      priceCents: form.onRequest ? 0 : parsePrice(form.price), stock: Number(form.stock), material: form.material || null, flute: form.flute || null, colour: form.colour || null, lengthMm: dim(form.l), widthMm: dim(form.w), heightMm: dim(form.h) };
    try {
      const result = await api<{ id: string }>("/api/admin/catalog", { method: isNew ? "POST" : "PATCH", body: JSON.stringify(body) });
      if (!isNew && related && JSON.stringify(related) !== JSON.stringify(savedRelated)) await api(`/api/admin/catalog/${id}/related`, { method: "PUT", body: JSON.stringify({ ids: related }) });
      setSaved(form); setSavedRelated(related); setDirty(false);
      toast(isNew ? "Продуктът е създаден като чернова" : "Промените са запазени");
      if (isNew) router.replace(`/admin/products/${result.id}`); else void reload();
    } catch (e) { setFailure(e instanceof Error ? e.message : "Промените не са запазени."); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    const keys = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); if (changed) void save(); } };
    addEventListener("keydown", keys); return () => removeEventListener("keydown", keys);
  });

  if (!data || !form) return <div className="view"><Crumbs name={isNew ? "Нов продукт" : "…"} />{error ? <Failed text={error} retry={reload} /> : !data ? <Loading rows={8} /> : <div className="title-row"><div><h1>Няма такъв продукт</h1><p><AdminLink className="link" href="/admin/products">Към продуктите</AdminLink></p></div></div>}</div>;
  const set = (patch: Partial<Form>) => setForm(f => f && { ...f, ...patch });
  const field = (k: keyof Form) => ({ value: form[k] as string, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set({ [k]: e.target.value } as Partial<Form>), "aria-invalid": !!errors[k] || undefined, "aria-describedby": errors[k] ? `err-${k}` : undefined });
  const err = (k: keyof Form) => errors[k] && <span className="field-error" id={`err-${k}`}>{errors[k]}</span>;
  const enDone = [form.nameEn, form.descriptionEn].filter(v => v.trim()).length;
  const L = dim(form.l), W = dim(form.w), H = dim(form.h), hasDims = !!(L && W && H);
  const cents = parsePrice(form.price), category = data.categories.find(c => c.id === form.categoryId);
  const description = form.descriptionBg.trim() || "Опаковки от велпапе по размер. Поискайте оферта от Конкурент Пак.";

  return <div className="view">
    <div className={`savebar ${changed ? "show" : ""}`} role="region" aria-label="Незапазени промени">
      <span className="warn" /><b>{busy ? "Запазване…" : failure ? failure : "Незапазени промени"}</b><span className="push" />
      <button type="button" className="btn small" disabled={busy} onClick={() => { setForm(saved); setRelated(savedRelated); setErrors({}); setFailure(""); }}>Отхвърли</button>
      <button type="button" className="btn small primary" disabled={busy} onClick={() => void save()}>Запази</button>
    </div>
    <Crumbs name={isNew ? "Нов продукт" : form.sku || product?.sku || ""} />
    <div className="title-row">
      <div className="min0"><h1>{form.nameBg || (isNew ? "Нов продукт" : "Без име")}</h1>
        <p>{isNew ? "Нов продукт започва като чернова и не се вижда в магазина." : <><ProductPill status={product!.status} /> {category?.nameBg}{product?.updatedAt && <> · променен {ago(product.updatedAt)}</>}</>}</p></div>
      {!isNew && <div className="actions">{product!.status === "ACTIVE" && <a className="btn" href={`/bg/products/${product!.slug}`} target="_blank" rel="noopener"><Icon name="external" />Виж в магазина</a>}</div>}
    </div>
    {failure && !changed && <Failed text={failure} />}
    <form className="grid g-detail" onSubmit={e => { e.preventDefault(); void save(); }} noValidate>
      <div className="stack">
        <section className="card"><div className="card-head"><h2>Име и описание</h2><div className="meta"><span className={`tag ${enDone < 2 ? "signal" : ""}`}>EN {enDone} от 2</span></div></div>
          <div className="card-body"><div className="two">
            <div className="lang-col"><h3><span className="flag">BG</span>Български</h3><div className="form-grid">
              <div className="field"><label htmlFor="nameBg">Име</label><input id="nameBg" className="input" maxLength={250} {...field("nameBg")} onChange={e => set({ nameBg: e.target.value })} />{err("nameBg")}</div>
              <div className="field"><label htmlFor="descriptionBg">Описание</label><textarea id="descriptionBg" className="input" rows={5} maxLength={10000} {...field("descriptionBg")} /></div>
            </div></div>
            <div className="lang-col"><h3><span className="flag">EN</span>English</h3><div className="form-grid">
              <div className="field"><label htmlFor="nameEn">Name <button type="button" className="link push small" onClick={() => set({ nameEn: form.nameBg })}>Копирай от BG</button></label><input id="nameEn" className="input" maxLength={250} placeholder={form.nameBg} {...field("nameEn")} /></div>
              <div className="field"><label htmlFor="descriptionEn">Description <button type="button" className="link push small" onClick={() => set({ descriptionEn: form.descriptionBg })}>Копирай от BG</button></label><textarea id="descriptionEn" className="input" rows={5} maxLength={10000} {...field("descriptionEn")} /></div>
            </div></div>
          </div></div></section>

        <section className="card"><div className="card-head"><h2>Размери и конструкция</h2><div className="meta">вътрешни размери</div></div>
          <div className="card-body"><div className="dim-figure">
            <div className="form-grid">
              <div className="three">{([["l", "Дължина"], ["w", "Ширина"], ["h", "Височина"]] as const).map(([k, text]) => <div className="field" key={k}><label htmlFor={k}>{text}</label><div className="affix"><input id={k} className="input num" inputMode="numeric" {...field(k)} /><span>мм</span></div>{err(k)}</div>)}</div>
              <div className="three">
                <div className="field"><label htmlFor="flute">Вълна</label><select id="flute" className="select" {...field("flute")}><option value="">Не е зададено</option>{flutes.map(v => <option key={v} value={v}>{v} · {FLUTE_THICKNESS[v]}</option>)}</select></div>
                <div className="field"><label htmlFor="colour">Цвят</label><select id="colour" className="select" {...field("colour")}><option value="">Не е зададено</option>{colours.map(v => <option key={v} value={v}>{attr(v)}</option>)}</select></div>
                <div className="field"><label htmlFor="material">Материал</label><select id="material" className="select" {...field("material")}><option value="">Не е зададено</option>{materials.map(v => <option key={v} value={v}>{attr(v)}</option>)}</select></div>
              </div>
            </div>
            <figure>{hasDims ? <BoxFigure l={L!} w={W!} h={H!} box={[190, 130]} a4 /> : <span className="muted small">Въведете трите размера, за да видите кутията в мащаб.</span>}{hasDims && <figcaption>В мащаб, до лист A4</figcaption>}</figure>
          </div></div></section>

        <section className="card"><div className="card-head"><h2>Цена и наличност</h2><div className="meta">цените са без ДДС</div></div>
          <div className="card-body"><div className="form-grid">
            <div className="two">
              <div className="field"><label htmlFor="price">Цена за брой</label><div className="affix"><input id="price" className="input num" inputMode="decimal" placeholder="0,00" disabled={form.onRequest} {...field("price")} onBlur={() => { if (cents !== null) set({ price: priceInput(cents) }); }} /><span>€ / бр.</span></div>
                {err("price") || <span className="hint">{form.onRequest ? "Клиентите изпращат запитване вместо поръчка." : cents !== null ? `В магазина: ${eur(cents)}` : "Може със запетая или точка: 0,62"}</span>}</div>
              <div className="field"><label htmlFor="stock">Наличност</label><div className="affix"><input id="stock" className="input num" inputMode="numeric" {...field("stock")} /><span>бр.</span></div>{err("stock") || <span className="hint">При 0 в магазина пише „Няма наличност“.</span>}</div>
            </div>
            <label className="check"><input type="checkbox" checked={form.onRequest} onChange={e => set({ onRequest: e.target.checked })} />Цена по запитване</label>
          </div></div></section>

        <section className="card"><div className="card-head"><h2>Свързани продукти</h2><div className="meta">{related ? `${related.length} от 4` : ""}</div></div>
          <div className="card-body">{isNew ? <p className="muted">Запазете продукта, за да изберете свързани продукти.</p>
            : <ProductRelations id={id} ids={related} onLoad={ids => { setRelated(ids); setSavedRelated(ids); }} onChange={setRelated} />}</div></section>
      </div>

      <div className="stack">
        <section className="card"><div className="card-head"><h2>Статус</h2></div><div className="card-body"><div className="radio-list" role="radiogroup" aria-label="Статус">
          {([["DRAFT", "Чернова", "Вижда се само тук"], ["ACTIVE", "Активен", "Видим в магазина и може да се поръча"], ["ARCHIVED", "Архивиран", "Скрит, историята се пази"]] as const).map(([v, text, note]) =>
            <label key={v}><input type="radio" name="status" value={v} checked={form.status === v} onChange={() => set({ status: v })} /><span><b>{text}</b><small>{note}</small></span></label>)}
        </div></div></section>
        <section className="card"><div className="card-head"><h2>Снимка</h2><div className="meta">JPG, PNG, WebP до 2 MB</div></div><div className="card-body">
          {isNew ? <p className="muted">Запазете продукта, за да добавите снимка.</p> : <ProductCover key={id} id={id} hasCover={!!product?.coverImageKey} name={form.nameBg} />}
        </div></section>
        <section className="card"><div className="card-head"><h2>Организация</h2></div><div className="card-body"><div className="form-grid">
          <div className="field"><label htmlFor="categoryId">Категория</label><select id="categoryId" className="select" {...field("categoryId")}>{!form.categoryId && <option value="">Изберете</option>}{data.categories.map(c => <option key={c.id} value={c.id}>{c.nameBg}</option>)}</select>{err("categoryId")}</div>
          <div className="field"><label htmlFor="sku">SKU</label><input id="sku" className="input" maxLength={80} {...field("sku")} onChange={e => set({ sku: e.target.value, ...(isNew && (!form.slug || form.slug === form.sku.toLowerCase()) ? { slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+/, "") } : {}) })} />{err("sku")}</div>
          <div className="field"><label htmlFor="slug">Адрес в магазина</label><input id="slug" className="input" maxLength={120} {...field("slug")} onChange={e => set({ slug: e.target.value.toLowerCase() })} />{err("slug") || <span className="hint">/bg/products/<b>{form.slug || "…"}</b></span>}</div>
        </div></div></section>
        <section className="card"><div className="card-head"><h2>В търсачките</h2></div><div className="card-body"><div className="serp">
          <div className="u">konkurentpak.vercel.app › bg › products › {form.slug || "…"}</div>
          <div className="t">{form.nameBg || "Нов продукт"} | Конкурент Пак</div>
          <div className="d">{description.slice(0, 155)}{description.length > 155 ? "…" : ""}</div>
        </div></div></section>
        {role === "admin" && !isNew && <section className="card"><div className="card-head"><h2>История</h2><div className="meta"><AdminLink className="link" href="/admin/audit">Всички</AdminLink></div></div><div className="card-body">
          {data.events.length ? data.events.slice(0, 4).map(e => { const a = describeAudit(e, userId, {}); return <div className="activity" key={e.id}><span className="avatar sm">{a.who === "Вие" ? "Вие" : a.who.slice(-4)}</span><p className="small">{a.who} {a.what}</p><small>{ago(e.createdAt)}</small></div>; }) : <p className="muted small">Няма записани промени сред последните 100 действия.</p>}
        </div></section>}
      </div>
    </form>
    {dirty && <span className="sr" role="status">Има незапазени промени</span>}
  </div>;
}

const Crumbs = ({ name }: { name: string }) => <div className="crumbs"><AdminLink href="/admin/products">Продукти</AdminLink><span>/</span><span>{name}</span></div>;
