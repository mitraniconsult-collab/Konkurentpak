import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { validLocale } from "../../../lib/catalog-seo";
import { PublicShell } from "../../public-shell";
import { Checkout } from "./checkout";
import "../products/catalog.css";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return { title: locale === "en" ? "Cart and checkout | Konkurent Pak" : "Количка и поръчка | Конкурент Пак", robots: { index: false, follow: false } };
}
export default async function CartPage({ params }: Props) {
  const { locale } = await params;
  if (!validLocale(locale)) notFound();
  return <PublicShell locale={locale}><nav className="breadcrumbs"><a href={`/?lang=${locale}`}>{locale === "en" ? "Home" : "Начало"}</a><span>/</span><a href={`/${locale}/products`}>{locale === "en" ? "Catalogue" : "Каталог"}</a></nav><Checkout locale={locale} /></PublicShell>;
}
