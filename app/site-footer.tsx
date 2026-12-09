import type {Locale} from "../lib/catalog-seo";
import "./site-footer.css";

// The footer on every public page, with the EU funding notice the grant requires.
const words={
 bg:{address:'Адрес',addr:'бул. Илиянци 41, гр. София',contact:'Контакти',hoursTitle:'Работно време',hours:'Понеделник – петък, 9:00–17:00. Склад за получаване на готова продукция до 16:00.',about:'За нас',terms:'Общи условия',privacy:'Политика за поверителност',cookies:'Политика за бисквитки',delivery:'Доставка и връщане',settings:'Настройки за бисквитки',
  eu:'Проект BG16RFPR001-1.012-0922-C01 „Дигитализация на предприятията“ по Програма „Конкурентоспособност и иновации в предприятията“ 2021–2027, съфинансиран от Европейския съюз.'},
 en:{address:'Address',addr:'41 Iliyantsi Blvd, Sofia, Bulgaria',contact:'Contact',hoursTitle:'Opening hours',hours:'Monday – Friday, 9:00–17:00. Warehouse collection until 16:00.',about:'About',terms:'Terms and Conditions',privacy:'Privacy Policy',cookies:'Cookie Policy',delivery:'Delivery and returns',settings:'Cookie settings',
  eu:'Project BG16RFPR001-1.012-0922-C01 “Digitalisation of enterprises” under the Programme “Competitiveness and Innovation in Enterprises” 2021–2027, co-funded by the European Union.'},
};
export function SiteFooter({locale}:{locale:Locale}){
 const t=words[locale],page=(slug:string)=>`/${locale}/pages/${slug}`;
 return <footer className="site-foot" id="contacts">
  <div className="cols">
   <div><img src="/img/logo-white.png" alt="Конкурент Пак" width="3131" height="684" className="logo"/></div>
   <div><p className="lbl">{t.address}</p><p>Конкурент Пак ЕООД<br/>{t.addr}</p></div>
   <div><p className="lbl">{t.contact}</p><p className="num"><a href="tel:+35929251335">02 925 1335</a>, <a href="tel:+35929251331">02 925 1331</a><br/>GSM: <a href="tel:+359886437674">0886 437 674</a><br/><a href="mailto:office@konkurentpack.com">office@konkurentpack.com</a></p></div>
   <div><p className="lbl">{t.hoursTitle}</p><p>{t.hours}</p></div>
  </div>
  <p className="links"><a href={page('about')}>{t.about}</a><a href={page('terms')}>{t.terms}</a><a href={page('privacy')}>{t.privacy}</a><a href={page('cookies')}>{t.cookies}</a><a href={page('delivery')}>{t.delivery}</a><button type="button" data-cookie-settings>{t.settings}</button></p>
  <div className="eu"><div className="logos"><img src="/img/eu-financing.png" alt={locale==='en'?'Funded by the European Union':'Финансирано от Европейския съюз'}/><img src="/img/eu-programme.png" alt={locale==='en'?'Programme Competitiveness and Innovation in Enterprises':'Програма Конкурентоспособност и иновации в предприятията'}/></div><p>{t.eu}</p></div>
  <p className="copy">© {new Date().getFullYear()} Конкурент Пак ЕООД</p>
 </footer>;
}
