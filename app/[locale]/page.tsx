import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { indexable, siteOrigin, validLocale } from "../../lib/catalog-seo";
import { homeCopy } from "../_home/copy";
import { HomePage } from "../_home/home-page";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!validLocale(locale)) return { robots: { index: false } };
  const t = homeCopy[locale], origin = siteOrigin();
  return { title: t.title, description: t.description, robots: { index: indexable(), follow: indexable() },
    alternates: { canonical: `${origin}/${locale}`, languages: { bg: `${origin}/bg`, en: `${origin}/en`, "x-default": `${origin}/bg` } },
    openGraph: { title: t.title, description: t.description, url: `${origin}/${locale}`, siteName: "Конкурент Пак", locale: locale === "bg" ? "bg_BG" : "en_GB", type: "website", images: [{ url: `${origin}/img/factory.jpg` }] },
    icons: { icon: [{ url: "/img/favicon-32.png", sizes: "32x32" }, { url: "/img/favicon-192.png", sizes: "192x192" }], apple: "/img/apple-touch-icon.png" } };
}

export default async function Home({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!validLocale(locale)) notFound();
  const q = await searchParams, cat = q.cat;
  return <HomePage locale={locale} cat={Array.isArray(cat) ? cat : cat ? [cat] : []} sort={typeof q.sort === "string" ? q.sort : undefined} />;
}
