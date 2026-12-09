import "../../public/styles/utilities.css";
import "./home.css";
import { prisma } from "../../lib/prisma";
import { safeJsonLd, siteOrigin, type Locale } from "../../lib/catalog-seo";
import { SiteHeader } from "../site-header";
import { SiteFooter } from "../site-footer";
import { BoxArt } from "./box-art";
import { homeCopy } from "./copy";
import { homeCats, homeRanges, type HomeCat } from "./ranges";
import { FluteCanvas, HomeMotion, ProductGrid, QuoteButton, QuoteDialog } from "./home-client";

// The "За нас" text staff edit in the admin; the built-in text when there is no database (or the page is unpublished).
async function aboutPage(locale: Locale) {
  if (!process.env.DATABASE_URL) return null;
  try { const p = await prisma.contentPage.findFirst({ where: { slug: "about", published: true }, select: { titleBg: true, titleEn: true, bodyBg: true, bodyEn: true } }); return p && { title: locale === "en" ? p.titleEn : p.titleBg, body: locale === "en" ? p.bodyEn : p.bodyBg }; }
  catch { return null; }
}

export async function HomePage({ locale, cat, sort }: { locale: Locale; cat: string[]; sort?: string }) {
  const t = homeCopy[locale], ranges = homeRanges(locale), origin = siteOrigin(), about = await aboutPage(locale);
  const cats = cat.filter((c): c is HomeCat => (homeCats as readonly string[]).includes(c));
  const jsonLd = [
    { "@context": "https://schema.org", "@type": "Organization", name: "Конкурент Пак ЕООД", url: `${origin}/${locale}`, logo: `${origin}/img/logo.png`, email: "office@konkurentpack.com", telephone: "+35929251335",
      address: { "@type": "PostalAddress", streetAddress: locale === "en" ? "41 Iliyantsi Blvd" : "бул. Илиянци 41", addressLocality: locale === "en" ? "Sofia" : "София", addressCountry: "BG" } },
    { "@context": "https://schema.org", "@type": "WebSite", name: "Конкурент Пак", url: `${origin}/${locale}`, inLanguage: locale,
      potentialAction: { "@type": "SearchAction", target: `${origin}/${locale}/products?q={search_term_string}`, "query-input": "required name=search_term_string" } },
  ];
  return <div className="home">
    <link rel="stylesheet" href="/fonts/fonts.css" precedence="default" />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
    <div className="ticker t-label"><div className="ticker__track" aria-hidden="true">{[0, 1, 2, 3].map(i => <span key={i}>{t.ticker}</span>)}</div></div>
    <SiteHeader locale={locale} progress />
    <main>
      <section id="hero" className="hero gutter">
        <div className="w-full text-center relative z-10" id="heroWord">
          <h1 className="hero__word load" style={{ animationDelay: "0ms" }}><span className="sr-only">{t.h1}</span><span aria-hidden="true">Конкурентпак</span></h1>
        </div>
        <div className="hero__box" id="heroBox"><div className="load" style={{ animationDelay: "140ms" }} aria-hidden="true"><BoxArt /></div></div>
        <a className="hero__cta btn load" style={{ animationDelay: "280ms" }} href={`/${locale}/products`}>{t.heroCta} <span aria-hidden="true">→</span></a>
      </section>

      <section id="shop" className="gutter py-16 md:py-20" style={{ scrollMarginTop: 96 }}>
        <ProductGrid locale={locale} ranges={ranges} initialCats={cats} initialSort={sort === "name" ? "name" : "pop"} />
      </section>

      <section id="season" className="grid md:grid-cols-2 items-stretch border-t" style={{ borderColor: "var(--line)" }}>
        <div className="gutter py-16 md:py-24 flex flex-col justify-center gap-6">
          <span className="t-label tag rv self-start">{t.customTag}</span>
          <h2 className="h-sec rv">{t.customTitle}</h2>
          <p className="t-body rv">{t.customText}</p>
          <div className="rv"><QuoteButton>{t.quoteBtn} <span aria-hidden="true">→</span></QuoteButton></div>
        </div>
        <div className="ph season__img" id="seasonImg"><img src="/img/CRW_1422.jpg" alt="" loading="lazy" /></div>
      </section>

      <section id="fabric" className="gutter py-16 md:py-24 border-t" style={{ borderColor: "var(--line)" }}>
        <div className="grid gap-12 lg:grid-cols-2 items-start">
          <div>
            <h2 className="h-sec rv mb-6">{t.matTitle}</h2>
            <p className="t-body rv mb-8">{t.matText}</p>
            <table className="flutes rv">
              <thead><tr><th className="t-label">{t.waveType}</th><th className="t-label">{t.waveHeight}</th></tr></thead>
              <tbody className="t-name">{t.waves.map(([flute, use, height]) => <tr key={flute}><td>{flute} <span className="t-body" style={{ fontSize: 14 }}>{use}</span></td><td className="num">{height}</td></tr>)}</tbody>
            </table>
          </div>
          <figure className="rv">
            <div className="ph" style={{ aspectRatio: "4/3", background: "#f6efe2" }}><FluteCanvas label={t.macroAria} /></div>
            <figcaption className="t-label pt-3"><span className="tag">{t.macro}</span>&nbsp; <span>{t.macroCap}</span></figcaption>
          </figure>
        </div>
      </section>

      <section id="workshop" className="gutter py-16 md:py-24 border-t" style={{ borderColor: "var(--line)" }}>
        <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr] items-center">
          <div className="ph rv" style={{ aspectRatio: "16/11" }}><img src="/img/factory.jpg" alt="" loading="lazy" /></div>
          <div className="flex flex-col gap-8">
            <h2 className="h-sec rv">{about?.title ?? t.aboutTitle}</h2>
            <p className="t-body rv" style={{ whiteSpace: "pre-line" }}>{about?.body ?? t.aboutText}</p>
            <div className="grid grid-cols-3 gap-4">{t.counts.map(([n, label]) => <div className="rv" key={label}><div className="count" style={{ ["--to" as string]: n }} aria-label={String(n)} /><p className="t-label pt-2">{label}</p></div>)}</div>
          </div>
        </div>
      </section>

      <section id="signup" className="gutter py-16 border-t" style={{ borderColor: "var(--line)" }}>
        <div className="grid gap-6 md:grid-cols-[1fr_1.2fr_auto] md:items-end">
          <h2 className="t-name" style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.2, color: "var(--ink)" }}>{t.newsTitle}</h2>
          <p className="t-body">{t.newsText}</p>
          <a className="btn" href={`mailto:office@konkurentpack.com?subject=${encodeURIComponent(t.newsSubject)}`}>{t.subscribe}</a>
        </div>
      </section>
    </main>
    <SiteFooter locale={locale} />
    <QuoteDialog locale={locale} />
    <HomeMotion />
  </div>;
}
