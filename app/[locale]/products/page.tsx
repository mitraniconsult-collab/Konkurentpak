import {materials,flutes,colours,attributeLabels} from "../../../lib/product-attributes";
import { sourceRange, madeToOrder } from "../../../lib/source-catalogue";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { listCatalog } from "../../../lib/catalog";
import { parseCatalogQuery } from "../../../lib/catalog-query";
import { indexable, localizedName, siteOrigin, validLocale } from "../../../lib/catalog-seo";
import { coverSrc } from "../../../lib/product-media";
import { catalogCopy } from "../../../lib/catalog-copy";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!validLocale(locale)) return { robots: { index: false } };
  const origin = siteOrigin(), t = catalogCopy[locale], query = await searchParams;
  return { title: `${t.catalog} | Конкурент Пак`, description: t.contact, robots: { index: indexable() && !Object.keys(query).length, follow: indexable() }, alternates: { canonical: `${origin}/${locale}/products`, languages: { bg: `${origin}/bg/products`, en: `${origin}/en/products` } } };
}
export default async function ProductsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!validLocale(locale)) notFound();
  const t = catalogCopy[locale], raw = await searchParams, url = new URLSearchParams();
  Object.entries(raw).forEach(([key, value]) => { if (typeof value === "string") url.set(key, value); });
  const query = parseCatalogQuery(url), activeFilters = !!(query?.q || query?.category || query?.minPrice !== undefined || query?.maxPrice !== undefined || query?.inStock || query?.material || query?.flute || query?.colour || query?.lengthMm || query?.widthMm || query?.heightMm);
  let result: Awaited<ReturnType<typeof listCatalog>> | null = null;
  if (query && process.env.DATABASE_URL) { try { result = await listCatalog(query); } catch { /* Display an unavailable state, never invented catalogue entries. */ } }
  const pageLink = (page: number) => { const next = new URLSearchParams(url); next.set("page", String(page)); return `/${locale}/products?${next}`; };
  return <>
    <nav className="breadcrumbs" aria-label="Breadcrumb"><a href={`/?lang=${locale}`}>{t.home}</a><span>/</span><span>{t.catalog}</span></nav>
    <div className="actions" style={{justifyContent:"space-between"}}><h1>{t.catalog}</h1><a href={`/${locale === "bg" ? "en" : "bg"}/products?${url}`}>{t.lang}</a></div>
    <form className="filters" method="get">
      <label>{t.search}<input name="q" maxLength={100} defaultValue={query?.q ?? ""}/></label>
      <label>{t.category}<select name="category" defaultValue={query?.category ?? ""}><option value="">{t.all}</option>{result?.categories.map(c=><option value={c.slug} key={c.slug}>{localizedName(c,locale)}</option>)}</select></label>
      <label>{t.min}<input type="number" name="minPrice" min="0" max="1000000" step="0.01" defaultValue={typeof raw.minPrice === "string" ? raw.minPrice : ""}/></label>
      <label>{t.max}<input type="number" name="maxPrice" min="0" max="1000000" step="0.01" defaultValue={typeof raw.maxPrice === "string" ? raw.maxPrice : ""}/></label>
      <label>{t.sort}<select name="sort" defaultValue={query?.sort ?? "name"}><option value="name">{t.name}</option><option value="price-asc">{t.asc}</option><option value="price-desc">{t.desc}</option></select></label>
      <label className="check"><input type="checkbox" name="inStock" value="true" defaultChecked={query?.inStock}/>{t.stock}</label>
      <details className="attribute-filters" open={Boolean(query?.material||query?.flute||query?.colour||query?.lengthMm||query?.widthMm||query?.heightMm)}><summary>{locale === "bg" ? "Материал, вълна, цвят и размери" : "Material, flute, colour and dimensions"}</summary><div className="filters">
        {([['material',locale==='bg'?'Материал':'Material',materials],['flute',locale==='bg'?'Вълна':'Flute',flutes],['colour',locale==='bg'?'Цвят':'Colour',colours]] as const).map(([key,label,values])=><label key={key}>{label}<select name={key} defaultValue={query?.[key]??""}><option value="">{locale==='bg'?'Всички':'Any'}</option>{values.map(value=><option key={value} value={value}>{attributeLabels[locale][value as keyof typeof attributeLabels.bg]??value}</option>)}</select></label>)}
        {([['lengthMm',locale==='bg'?'Дължина (mm)':'Length (mm)'],['widthMm',locale==='bg'?'Ширина (mm)':'Width (mm)'],['heightMm',locale==='bg'?'Височина (mm)':'Height (mm)']] as const).map(([key,label])=><label key={key}>{label}<input type="number" name={key} min="1" max="10000" step="1" defaultValue={query?.[key]??""}/></label>)}
      </div><p className="muted">{locale==='bg'?'Размерите са точни стойности. Изделията без зададени характеристики не попадат в съответния филтър.':'Dimensions use exact values. Products without specified attributes do not match those filters.'}</p></details>
      <div className="actions"><button className="button">{t.apply}</button><a href={`/${locale}/products`}>{t.reset}</a></div>
    </form>
    {!query ? <p className="empty" role="alert">{t.invalid}</p> : !result ? <p className="empty" role="status">{t.error}</p> : <>
      <p className="muted">{t.results}: {result.total}</p>
      {!result.products.length ? <div className="empty"><p>{activeFilters ? t.noMatches : t.empty}</p><p>{t.contact}</p><a className="button" href={`/?lang=${locale}#season`}>{t.enquiry}</a></div> : <div className="results">{result.products.map(p=><article key={p.id}>
        {(p.coverImageKey || sourceRange(p)) && <img className="catalog-cover" src={coverSrc(p) || sourceRange(p)!.images[0].src} alt="" loading="lazy" decoding="async"/>}
        <p className="muted">{localizedName(p.category,locale)} · SKU {p.sku}</p>
        <h2><a href={`/${locale}/products/${p.slug}`}>{localizedName(p,locale)}</a></h2>
        <p>{p.priceCents > 0 ? new Intl.NumberFormat(locale === "bg" ? "bg-BG" : "en-IE", { style:"currency",currency:p.currency }).format(p.priceCents/100) : t.quote}</p>
        <p className="muted">{madeToOrder(p) ? (locale === "bg" ? "Изработка по заявка" : "Made to order") : p.stock > 0 ? `${t.available}: ${p.stock} ${t.units}` : t.unavailable}</p>
        <a className="button" href={`/${locale}/products/${p.slug}`}>{t.details}</a>
      </article>)}</div>}
      {result.totalPages > 1 && <nav className="pagination" aria-label={t.page}>{query.page > 1 && <a className="button secondary" href={pageLink(query.page-1)}>{t.previous}</a>}<span>{t.page} {query.page} / {result.totalPages}</span>{query.page < result.totalPages && <a className="button secondary" href={pageLink(query.page+1)}>{t.next}</a>}</nav>}
    </>}
  </>;
}
