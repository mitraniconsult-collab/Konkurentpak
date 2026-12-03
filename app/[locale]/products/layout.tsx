import {notFound} from "next/navigation";
import {validLocale} from "../../../lib/catalog-seo";
import {PublicShell} from "../../public-shell";
import "./catalog.css";
export default async function CatalogLayout({children,params}:{children:React.ReactNode;params:Promise<{locale:string}>}){const {locale}=await params;if(!validLocale(locale))notFound();return <PublicShell locale={locale}>{children}</PublicShell>;}
