export type Locale = "bg" | "en";
export const validLocale = (locale: string): locale is Locale => locale === "bg" || locale === "en";
export function localizedName(item: { nameBg: string; nameEn: string | null }, locale: Locale) {
  return locale === "en" ? item.nameEn?.trim() || item.nameBg : item.nameBg;
}
export function siteOrigin() {
  for (const candidate of [process.env.NEXT_PUBLIC_SITE_URL, process.env.VERCEL_BRANCH_URL && `https://${process.env.VERCEL_BRANCH_URL}`, process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`]) {
    if (!candidate) continue;
    try { const url = new URL(candidate); if (["https:", "http:"].includes(url.protocol)) return url.origin; } catch { /* Try the next configured origin. */ }
  }
  return "http://localhost:3000";
}
export const indexable = () => process.env.SITE_INDEXABLE === "true" && process.env.VERCEL_ENV === "production";
export const safeJsonLd = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");
export function productStructuredData(product: { sku: string; nameBg: string; nameEn: string | null; descriptionBg: string | null; descriptionEn: string | null; slug: string; priceCents: number; currency: string; stock: number }, locale: Locale, origin: string) {
  const url = `${origin}/${locale}/products/${product.slug}`;
  return {
    "@context": "https://schema.org", "@type": "Product", name: localizedName(product, locale), sku: product.sku,
    description: (locale === "en" ? product.descriptionEn || product.descriptionBg : product.descriptionBg) || undefined,
    url, brand: { "@type": "Brand", name: "Конкурент Пак" },
    ...(product.priceCents > 0 ? { offers: {
      "@type": "Offer", url, price: (product.priceCents / 100).toFixed(2), priceCurrency: product.currency,
      availability: `https://schema.org/${product.stock > 0 ? "InStock" : "OutOfStock"}`,
      priceSpecification: { "@type": "UnitPriceSpecification", price: (product.priceCents / 100).toFixed(2), priceCurrency: product.currency, valueAddedTaxIncluded: false }
    } } : {})
  };
}
