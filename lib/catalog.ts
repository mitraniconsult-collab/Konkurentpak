import { combineRelated, relatedLimit } from "./related-products";
import { cache } from "react";
import { prisma } from "./prisma";
import type { CatalogQuery } from "./catalog-query";
import type { Prisma } from "@prisma/client";

export const publicProduct = {
  id: true, slug: true, sku: true, nameBg: true, nameEn: true,
  descriptionBg: true, descriptionEn: true, priceCents: true, currency: true,
  material:true,flute:true,colour:true,lengthMm:true,widthMm:true,heightMm:true,
  stock: true, updatedAt: true, categoryId: true, coverImageKey: true,
  category: { select: { slug: true, nameBg: true, nameEn: true } }
} satisfies Prisma.ProductSelect;

export async function listCatalog(query: CatalogQuery) {
  const where: Prisma.ProductWhereInput = {
    status: "ACTIVE",
    ...(query.material?{material:query.material}:{}),...(query.flute?{flute:query.flute}:{}),...(query.colour?{colour:query.colour}:{}),
    ...(query.lengthMm?{lengthMm:query.lengthMm}:{}),...(query.widthMm?{widthMm:query.widthMm}:{}),...(query.heightMm?{heightMm:query.heightMm}:{}),
    ...(query.q ? { OR: ["nameBg", "nameEn", "sku"].map(key => ({ [key]: { contains: query.q, mode: "insensitive" } })) } : {}),
    ...(query.category ? { category: { slug: query.category } } : {}),
    ...(query.inStock ? { stock: { gt: 0 } } : {}),
    ...(query.minPrice !== undefined || query.maxPrice !== undefined ? { priceCents: { gt:0, ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}), ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}) } } : {})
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
// Photos after the cover for one active product. An empty list if the gallery table is not migrated yet.
export async function productGallery(productId: string) {
  try { return await prisma.productImage.findMany({ where: { productId, product: { status: "ACTIVE" } }, select: { id: true }, orderBy: [{ position: "asc" }, { id: "asc" }] }); }
  catch { return []; }
}


export async function relatedProducts(product: {id:string; categoryId:string}): Promise<PublicProduct[]> {
  const selection = await prisma.product.findUnique({where:{id:product.id},select:{relatedProductIds:true}});
  const ids = selection?.relatedProductIds ?? [];
  const manual = ids.length ? await prisma.product.findMany({where:{status:"ACTIVE",id:{in:ids,not:product.id}},select:publicProduct}) : [];
  const sameCategory = await prisma.product.findMany({where:{status:"ACTIVE",categoryId:product.categoryId,id:{not:product.id}},select:publicProduct,orderBy:[{nameBg:"asc"},{id:"asc"}],take:relatedLimit});
  let result = combineRelated(product.id,ids,manual,sameCategory,[]);
  if (result.length < relatedLimit) {
    const other = await prisma.product.findMany({where:{status:"ACTIVE",id:{notIn:[product.id,...result.map(p=>p.id)]}},select:publicProduct,orderBy:[{nameBg:"asc"},{id:"asc"}],take:relatedLimit-result.length});
    result=combineRelated(product.id,ids,manual,sameCategory,other);
  }
  return result;
}
