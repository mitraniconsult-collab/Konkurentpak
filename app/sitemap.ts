import type { MetadataRoute } from "next";
import { prisma } from "../lib/prisma";
import { siteOrigin } from "../lib/catalog-seo";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin=siteOrigin();
  const entries:MetadataRoute.Sitemap=["bg","en"].map(locale=>({url:`${origin}/${locale}`,changeFrequency:"weekly" as const,priority:1,alternates:{languages:{bg:`${origin}/bg`,en:`${origin}/en`}}}));
  for(const locale of ["bg","en"]) entries.push({url:`${origin}/${locale}/products`,changeFrequency:"daily",priority:0.8,alternates:{languages:{bg:`${origin}/bg/products`,en:`${origin}/en/products`}}});
  if(!process.env.DATABASE_URL) return entries;
  try {
    const products=await prisma.product.findMany({where:{status:"ACTIVE"},select:{slug:true,updatedAt:true},take:20000,orderBy:{id:"asc"}});
    for(const product of products) for(const locale of ["bg","en"]) entries.push({url:`${origin}/${locale}/products/${product.slug}`,lastModified:product.updatedAt,changeFrequency:"weekly",priority:0.6,alternates:{languages:{bg:`${origin}/bg/products/${product.slug}`,en:`${origin}/en/products/${product.slug}`}}});
    const pages=await prisma.contentPage.findMany({where:{published:true,legalReviewRequired:false},select:{slug:true,updatedAt:true}});
    for(const page of pages)for(const locale of ['bg','en'])entries.push({url:`${origin}/${locale}/pages/${page.slug}`,lastModified:page.updatedAt,changeFrequency:'monthly',priority:0.4});
    return entries;
  } catch { throw new Error("Sitemap catalogue read failed"); }
}
