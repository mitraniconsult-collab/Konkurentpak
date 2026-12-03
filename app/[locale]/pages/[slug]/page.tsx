import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {prisma} from "../../../../lib/prisma";
import {pageSlugs} from "../../../../lib/content-input";
import {validLocale,siteOrigin,indexable} from "../../../../lib/catalog-seo";
import {cache} from "react";
import {PublicShell} from "../../../public-shell";
import "../../products/catalog.css";
export const dynamic="force-dynamic";
type Props={params:Promise<{locale:string;slug:string}>};
const read=cache(async(slug:string)=>{if(!(pageSlugs as readonly string[]).includes(slug))return null;return prisma.contentPage.findFirst({where:{slug,published:true}});});
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {locale,slug}=await params;if(!validLocale(locale))return {robots:{index:false}};
 try{const page=await read(slug);if(!page)return {robots:{index:false}};const title=locale==='en'?page.titleEn:page.titleBg,body=locale==='en'?page.bodyEn:page.bodyBg;
 return {title:`${title} | Конкурент Пак`,description:body.slice(0,160),robots:{index:indexable()&&!page.legalReviewRequired,follow:indexable()},alternates:{canonical:`${siteOrigin()}/${locale}/pages/${slug}`,languages:{bg:`${siteOrigin()}/bg/pages/${slug}`,en:`${siteOrigin()}/en/pages/${slug}`}}};}catch{return {robots:{index:false}};}
}
export default async function ContentPage({params}:Props){
 const {locale,slug}=await params;if(!validLocale(locale))notFound();let page;try{page=await read(slug);}catch{return <PublicShell locale={locale}><p role="status">{locale==='bg'?'Страницата временно не е достъпна.':'This page is temporarily unavailable.'}</p></PublicShell>;}
 if(!page)notFound();const title=locale==='en'?page.titleEn:page.titleBg;
 return <PublicShell locale={locale}><nav className="breadcrumbs"><a href={`/?lang=${locale}`}>{locale==='bg'?'Начало':'Home'}</a><span>/</span><span>{title}</span></nav><h1>{title}</h1><a href={`/${locale==='bg'?'en':'bg'}/pages/${slug}`}>{locale==='bg'?'English':'Български'}</a>
 {page.legalReviewRequired&&<p className="legal-note">{locale==='bg'?'Проект за преглед в тестовия сайт. Текстът очаква потвърждение от дружеството преди пускане.':'Preview draft. This text requires company approval before launch.'}</p>}
 <div className="page-copy">{locale==='en'?page.bodyEn:page.bodyBg}</div>
 {slug==='contact'&&<p><a className="button" href={`/?lang=${locale}#season`}>{locale==='bg'?'Запитване за оферта':'Request a quote'}</a></p>}
 {slug==='privacy'&&<p><a href="mailto:office@konkurentpack.com?subject=Personal%20data%20request">{locale==='bg'?'Искане относно лични данни':'Personal data request'}</a> · <a href="https://cpdp.bg/" rel="noopener noreferrer">{locale==='bg'?'Комисия за защита на личните данни':'Bulgarian data protection authority'}</a></p>}
 </PublicShell>;
}
