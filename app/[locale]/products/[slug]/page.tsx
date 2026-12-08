import {attributeLabels} from "../../../../lib/product-attributes";
import { sourceRange, madeToOrder } from "../../../../lib/source-catalogue";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { productBySlug, productGallery, relatedProducts } from "../../../../lib/catalog";
import { indexable, localizedName, productStructuredData, safeJsonLd, siteOrigin, validLocale } from "../../../../lib/catalog-seo";
import { coverSrc, gallerySrc } from "../../../../lib/product-media";
import { catalogCopy } from "../../../../lib/catalog-copy";
import { AddToCart } from "../../../cart-client";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ locale: string; slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!validLocale(locale)) return { robots:{index:false} };
  try {
    const product = await productBySlug(slug);
    if (!product) return { title:locale === "bg" ? "Продуктът не е намерен" : "Product not found", robots:{index:false} };
    const origin=siteOrigin(), name=localizedName(product,locale), description=(locale === "en" ? product.descriptionEn || product.descriptionBg : product.descriptionBg) || name;
    return { title:`${name} | Конкурент Пак`,description:description.slice(0,160),robots:{index:indexable(),follow:indexable()},alternates:{canonical:`${origin}/${locale}/products/${slug}`,languages:{bg:`${origin}/bg/products/${slug}`,en:`${origin}/en/products/${slug}`}},openGraph:{title:name,description:description.slice(0,160),url:`${origin}/${locale}/products/${slug}`,locale:locale === "bg" ? "bg_BG" : "en_GB",type:"website"} };
  } catch { return { title:catalogCopy[locale].error, robots:{index:false} }; }
}
export default async function ProductPage({params}:Props) {
  const {locale,slug}=await params;
  if (!validLocale(locale)) notFound();
  const t=catalogCopy[locale];
  let product: Awaited<ReturnType<typeof productBySlug>>;
  try { product=await productBySlug(slug); }
  catch { return <><p className="empty" role="status">{t.error}</p><a href={`/${locale}/products`}>{t.back}</a></>; }
  if (!product) notFound();
  const name=localizedName(product,locale), category=localizedName(product.category,locale), origin=siteOrigin();
  const description=(locale === "en" ? product.descriptionEn || product.descriptionBg : product.descriptionBg) || "";
  let related: typeof product[]=[];
  try { related=await relatedProducts(product); } catch { /* Main product remains usable if recommendations are temporarily unavailable. */ }
  const cover=coverSrc(product), photos=cover ? [cover, ...(await productGallery(product.id)).map(image => gallerySrc(product.id, image.id, product.updatedAt))] : [];
  const breadcrumbs={"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:[{"@type":"ListItem",position:1,name:t.home,item:`${origin}/?lang=${locale}`},{"@type":"ListItem",position:2,name:t.catalog,item:`${origin}/${locale}/products`},{"@type":"ListItem",position:3,name,item:`${origin}/${locale}/products/${slug}`}]};
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd(productStructuredData(product,locale,origin))}}/>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd(breadcrumbs)}}/>
    <nav className="breadcrumbs" aria-label="Breadcrumb"><a href={`/?lang=${locale}`}>{t.home}</a><span>/</span><a href={`/${locale}/products`}>{t.catalog}</a><span>/</span><span>{name}</span></nav>
    <div className="actions" style={{justifyContent:"space-between",marginTop:16}}><a href={`/${locale}/products?category=${encodeURIComponent(product.category.slug)}`}>{category}</a><a href={`/${locale === "bg" ? "en" : "bg"}/products/${slug}`}>{t.lang}</a></div>
    <section className="product">
      {photos.length > 1 ? <PhotoGallery photos={photos} name={name} locale={locale}/> : (product.coverImageKey || sourceRange(product)) ? <img className="catalog-cover product-cover" src={coverSrc(product) || sourceRange(product)!.images[0].src} alt={name} fetchPriority="high"/> : <div className="product-art" aria-hidden="true"><svg viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="3"><path d="M10 35 60 10 110 35 110 90 60 115 10 90Z M10 35 60 60 110 35 M60 60V115 M35 22 85 47"/></svg></div>}
      <div><h1>{name}</h1><p className="price">{product.priceCents > 0 ? new Intl.NumberFormat(locale === "bg" ? "bg-BG" : "en-IE",{style:"currency",currency:product.currency}).format(product.priceCents/100) : t.quote}</p>{product.priceCents > 0 && <p className="muted">{t.vat}</p>}
        <dl><div><dt>SKU</dt><dd>{product.sku}</dd></div><div><dt>{t.category}</dt><dd>{category}</dd></div><div><dt>{locale === "bg" ? "Наличност" : "Availability"}</dt><dd>{madeToOrder(product) ? (locale === "bg" ? "Изработка по заявка" : "Made to order") : product.stock > 0 ? `${t.available}: ${product.stock} ${t.units}` : t.unavailable}</dd></div>{([['material',locale==='bg'?'Материал':'Material'],['flute',locale==='bg'?'Вълна':'Flute'],['colour',locale==='bg'?'Цвят':'Colour']] as const).map(([key,label])=>product[key]&&<div key={key}><dt>{label}</dt><dd>{attributeLabels[locale][product[key] as keyof typeof attributeLabels.bg]??product[key]}</dd></div>)}{([['lengthMm',locale==='bg'?'Дължина':'Length'],['widthMm',locale==='bg'?'Ширина':'Width'],['heightMm',locale==='bg'?'Височина':'Height']] as const).map(([key,label])=>product[key]&&<div key={key}><dt>{label}</dt><dd>{product[key]} mm</dd></div>)}</dl>
        {product.priceCents > 0 && product.stock > 0 && <AddToCart productId={product.id} stock={product.stock} locale={locale}/>}
        <a className={`button ${product.priceCents > 0 && product.stock > 0 ? "secondary" : ""}`} href={`/?lang=${locale}&quote=${encodeURIComponent(product.slug)}`}>{t.enquiry}</a><p className="muted">{t.contact}</p>
      </div>
    </section>
    {description && <section style={{marginTop:40}}><h2>{t.description}</h2><p className="description">{description}</p></section>}
    {sourceRange(product) && <section className="source-gallery"><h2>{locale === "bg" ? "Примери за изпълнени опаковки" : "Examples of completed packaging"}</h2><p className="muted">{locale === "bg" ? "Снимките показват изпълнения. Размерът, дизайнът, количеството и цената се уточняват с оферта." : "Photos show completed work. Dimensions, design, quantity and price are agreed in a quote."}</p><div className="gallery-grid">{sourceRange(product)!.images.map((img,i)=><a key={img.src} href={img.src} target="_blank" rel="noopener noreferrer" aria-label={`${name} — ${i+1}`}><img src={img.src} alt={`${name} — ${locale === "bg" ? "пример" : "example"} ${i+1}`} loading="lazy" decoding="async" width={800} height={600}/></a>)}</div></section>}
    {related.length > 0 && <section className="related"><h2>{t.related}</h2><div className="results">{related.map(p=><article key={p.id}>{(p.coverImageKey || sourceRange(p)) && <a href={`/${locale}/products/${p.slug}`}><img className="catalog-cover" src={coverSrc(p) || sourceRange(p)!.images[0].src} alt={localizedName(p,locale)} loading="lazy" decoding="async"/></a>}<h2><a href={`/${locale}/products/${p.slug}`}>{localizedName(p,locale)}</a></h2><p>{p.priceCents > 0 ? new Intl.NumberFormat(locale === "bg" ? "bg-BG" : "en-IE",{style:"currency",currency:p.currency}).format(p.priceCents/100) : t.quote}</p><a className="button secondary" href={`/${locale}/products/${p.slug}`}>{t.details}</a></article>)}</div></section>}
  </>;
}

// Several photos without JavaScript: each thumbnail is a label for a hidden radio that shows its photo (arrow keys work too).
function PhotoGallery({photos,name,locale}:{photos:string[];name:string;locale:"bg"|"en"}) {
  const of = (i:number) => locale === "bg" ? `${name}, снимка ${i+1} от ${photos.length}` : `${name}, photo ${i+1} of ${photos.length}`;
  return <div className="photo-gallery">
    {photos.map((src,i)=><input key={src} type="radio" name="product-photo" id={`product-photo-${i}`} className="photo-pick" defaultChecked={i===0} aria-label={of(i)}/>)}
    <div className="photo-stage">{photos.map((src,i)=><img key={src} className="catalog-cover product-cover" src={src} alt={i ? of(i) : name} fetchPriority={i ? undefined : "high"} loading={i ? "lazy" : undefined} decoding="async"/>)}</div>
    <div className="photo-thumbs" aria-hidden="true">{photos.map((src,i)=><label key={src} htmlFor={`product-photo-${i}`}><img src={src} alt="" loading="lazy" decoding="async"/></label>)}</div>
  </div>;
}
