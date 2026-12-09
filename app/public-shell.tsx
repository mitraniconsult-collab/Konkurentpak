import type {Locale} from "../lib/catalog-seo";
import {SiteHeader} from "./site-header";
import {SiteFooter} from "./site-footer";

// Every public page except the homepage: the shared header and footer around the page.
export function PublicShell({locale,children}:{locale:Locale;children:React.ReactNode}){
 return <div className="catalogue">
  <link rel="stylesheet" href="/fonts/fonts.css" precedence="default"/>
  <SiteHeader locale={locale}/>
  <main className="wrap">{children}</main>
  <SiteFooter locale={locale}/>
 </div>;
}
