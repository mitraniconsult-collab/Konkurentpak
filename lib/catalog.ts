import { cache } from "react";
import { prisma } from "./prisma";
import type { CatalogQuery } from "./catalog-query";
import type { Prisma } from "@prisma/client";

export const publicProduct = {
  id: true, slug: true, sku: true, nameBg: true, nameEn: true,
  descriptionBg: true, descriptionEn: true, priceCents: true, currency: true,
  stock: true, updatedAt: true, categoryId: true, coverImageKey: true,
  category: { select: { slug: true, nameBg: true, nameEn: true } }
} satisfies Prisma.ProductSelect;

export async function listCatalog(query: CatalogQuery) {
  const where: Prisma.ProductWhereInput = {
    status: "ACTIVE",
    ...(query.q ? { OR: ["nameBg", "nameEn", "sku"].map(key => ({ [key]: { contains: query.q, mode: "insensitive" } })) } : {}),
    ...(query.category ? { category: { slug: query.category } } : {}),
    ...(query.inStock ? { stock: { gt: 0 } } : {}),
    ...(query.minPrice !== undefined || query.maxPrice !== undefined ? { priceCents: { ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}), ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}) } } : {})
  };
  const orderBy: Prisma.ProductOrderByWithRelationInput[] = query.sort === "price-asc" ? [{ priceCents: "asc" }, { id: "asc" }] : query.sort === "price-desc" ? [{ priceCents: "desc" }, { id: "asc" }] : [{ nameBg: "asc" }, { id: "asc" }];
  const [products, total, categories] = await prisma.$transaction([
    prisma.product.findMany({ where, select: publicProduct, orderBy, skip: (query.page - 1) * query.limit, take: query.limit }),
    prisma.product.count({ where }),
    prisma.category.findMany({ select: { slug: true, nameBg: true, nameEn: true }, orderBy: { nameBg: "asc" } })
  ]);
  return { products, total, categories, totalPages: Math.ceil(total / query.limit) };
}

export const productBySlug = cache(async (slug: string) => {
  if (!/^[a-z0-9][a-z0-9-]{0,119}$/.test(slug)) return null;
  return prisma.product.findFirst({ where: { slug, status: "ACTIVE" }, select: publicProduct });
});
export type PublicProduct = Prisma.ProductGetPayload<{ select: typeof publicProduct }>;
