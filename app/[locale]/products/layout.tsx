import { notFound } from "next/navigation";
import { validLocale } from "../../../lib/catalog-seo";
import { catalogCopy } from "../../../lib/catalog-copy";
import "./catalog.css";

export default async function CatalogLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!validLocale(locale)) notFound();
  const t = catalogCopy[locale];
  return <div className="catalogue">
    <header><div className="wrap"><a className="brand" href={`/?lang=${locale}`} aria-label={t.home}><img src="/img/logo.png" width="2560" height="559" alt="Конкурент Пак" /></a><nav aria-label={t.catalog}><a href={`/${locale}/products`}>{t.catalog}</a><a href="tel:+35929251335">02 925 1335</a></nav></div></header>
    <main className="wrap">{children}</main>
    <footer><div className="wrap"><span>© {new Date().getFullYear()} Конкурент Пак ЕООД</span><a href="mailto:office@konkurentpack.com">office@konkurentpack.com</a></div></footer>
  </div>;
}
