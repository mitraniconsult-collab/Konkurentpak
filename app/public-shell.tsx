import {headers} from "next/headers";
import type {Locale} from "../lib/catalog-seo";
import {CartButton, HeaderMenus} from "./cart-client";

// The same header as the homepage: products menu, search, phone, language and cart. The menus are <details>, so they work without JavaScript.
const words={
 bg:{home:'Начало',tag:'Онлайн магазин',products:'Продукти',all:'Всички продукти',custom:'По ваш размер',materials:'Материали',about:'За нас',contact:'Контакти',search:'Търсене',searchPh:'Кашон, кутия, размер…',find:'Търси',menu:'Меню',cats:[['slotted','Слотерни опаковки'],['diecut','Щанцови опаковки'],['laminated','Каширани опаковки'],['custom','Нестандартни опаковки']]},
 en:{home:'Home',tag:'Online shop',products:'Products',all:'All products',custom:'Custom size box',materials:'Materials',about:'About',contact:'Contact',search:'Search',searchPh:'Box, size…',find:'Search',menu:'Menu',cats:[['slotted','Slotted boxes'],['diecut','Die-cut boxes'],['laminated','Litho-laminated packs'],['custom','Custom packaging']]},
};
const SearchIcon=()=><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>;
const PhoneIcon=()=><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2"/></svg>;

export async function PublicShell({locale,children}:{locale:Locale;children:React.ReactNode}){
 const en=locale==='en',t=words[locale],home=`/?lang=${locale}`;
 // The language switch keeps the visitor on the same page.
 const path=(await headers()).get('x-site-path')??`/${locale}/products`,other=(l:Locale)=>path.replace(/^\/(bg|en)(?=\/|$)/,`/${l}`);
 const links=<><a href={`${home}#season`}>{t.custom}</a><a href={`${home}#fabric`}>{t.materials}</a><a href={`${home}#workshop`}>{t.about}</a><a href={`${home}#contacts`}>{t.contact}</a></>;
 const search=<form className="sbox" role="search" action={`/${locale}/products`} method="get"><SearchIcon/><input name="q" type="search" placeholder={t.searchPh} aria-label={t.search} autoComplete="off"/><button type="submit">{t.find}</button></form>;
 const lang=<div className="lang" role="group" aria-label="Език / Language"><a href={other('bg')} lang="bg" aria-current={en?undefined:'true'}>BG</a><a href={other('en')} lang="en" aria-current={en?'true':undefined}>EN</a></div>;
 return <div className="catalogue">
  <link rel="stylesheet" href="/fonts/fonts.css" precedence="default"/>
  <header className="site-head"><HeaderMenus/><div className="bar">
   <details className="menu-burger site-menu"><summary className="x" aria-label={t.menu}><span aria-hidden="true">☰</span></summary>
    <div className="burger-panel">{search}<nav className="burger-links" aria-label={t.menu}><a href={`/${locale}/products`}>{t.all}</a>{t.cats.map(([slug,name])=><a key={slug} className="sub" href={`${home}&cat=${slug}#grid`}>{name}</a>)}{links}</nav>
     <div className="burger-foot"><a href="tel:+35929251335"><PhoneIcon/>02 925 1335</a>{lang}</div></div></details>
   <a className="logo" href={home} aria-label={t.home}><img src="/img/logo.png" width="2560" height="559" alt="Конкурент Пак"/><span className="tag">{t.tag}</span></a>
   <nav className="cats" aria-label="Main">
    <details className="dd site-menu"><summary>{t.products}</summary><div className="dd-menu">{t.cats.map(([slug,name])=><a key={slug} href={`${home}&cat=${slug}#grid`}>{name}</a>)}<a className="all" href={`/${locale}/products`}>{t.all}</a></div></details>
    {links}
   </nav>
   <details className="search site-menu"><summary className="x" aria-label={t.search}><SearchIcon/></summary><div className="search-panel">{search}</div></details>
   <div className="util"><a className="phone" href="tel:+35929251335"><PhoneIcon/>02 925 1335</a>{lang}<CartButton locale={locale}/></div>
  </div></header>
  <main className="wrap">{children}</main>
  <footer><div className="wrap"><span>© {new Date().getFullYear()} Конкурент Пак ЕООД</span><a href={`/${locale}/pages/about`}>{en?'About':'За нас'}</a><a href={`/${locale}/pages/privacy`}>{en?'Privacy':'Поверителност'}</a><a href={`/${locale}/pages/cookies`}>{en?'Cookies':'Бисквитки'}</a><a href={`/${locale}/pages/terms`}>{en?'Terms':'Условия'}</a><a href={`/${locale}/pages/delivery`}>{en?'Delivery':'Доставка'}</a><button type="button" data-cookie-settings>{en?'Cookie settings':'Настройки за бисквитки'}</button><a href="mailto:office@konkurentpack.com">office@konkurentpack.com</a></div></footer>
 </div>;
}
