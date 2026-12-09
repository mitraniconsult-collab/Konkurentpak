import ranges from "../../data/source-catalogue.json";
import type { Locale } from "../../lib/catalog-seo";

// The four source-approved product ranges the homepage shows, most asked-for first. They are made to order, so no prices.
export const homeCats = ["slotted", "diecut", "laminated", "custom"] as const;
export type HomeCat = typeof homeCats[number];
export type HomeRange = { slug: string; sku: string; cat: HomeCat; name: string; description: string; image: string };
export const homeRanges = (locale: Locale): HomeRange[] => homeCats.map(cat => {
  const r = ranges.find(x => x.category === cat)!;
  return { slug: r.slug, sku: r.sku, cat, name: locale === "en" ? r.nameEn : r.nameBg, description: locale === "en" ? r.descriptionEn : r.descriptionBg, image: r.images[0].src };
});
