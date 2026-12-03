import type { MetadataRoute } from "next";
import { indexable, siteOrigin } from "../lib/catalog-seo";
export default function robots(): MetadataRoute.Robots {
  return indexable() ? {rules:{userAgent:"*",allow:"/",disallow:["/admin","/api/"]},sitemap:`${siteOrigin()}/sitemap.xml`} : {rules:{userAgent:"*",disallow:"/"}};
}
