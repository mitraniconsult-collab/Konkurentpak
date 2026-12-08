import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "../../../../lib/prisma";
import { validLocale, type Locale } from "../../../../lib/catalog-seo";
import { money, orderLabels, trackingLink } from "../../../../lib/orders";
import { PublicShell } from "../../../public-shell";
import "../../products/catalog.css";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ locale: string; token: string }> };

// The buyer's own page for one order, reached only through the private link in the confirmation and the emails.
const read = (token: string) => /^[a-f0-9]{32}$/.test(token) ? prisma.order.findUnique({ where: { accessToken: token }, include: { lines: { orderBy: { id: "asc" } } } }) : null;
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return { title: locale === "en" ? "Your order | Konkurent Pak" : "Вашата поръчка | Конкурент Пак", robots: { index: false, follow: false }, referrer: "no-referrer" };
}

const copy = {
  bg: { home: "Начало", order: "Поръчка", steps: ["Получена", "Потвърдена", "Изпратена", "Доставена"], pickupSteps: ["Получена", "Потвърдена", "Готова за вземане", "Взета"],
    now: { NEW: "Получихме поръчката. Ще я прегледаме и ще потвърдим наличността и срока до един работен ден.", CONFIRMED: "Поръчката е потвърдена и я подготвяме за изпращане.", READY: "Поръчката е готова. Можете да я вземете от склада: бул. Илиянци 41, София, понеделник–петък до 16:00.", SHIPPED: "Поръчката е изпратена.", COMPLETED: "Поръчката е доставена. Благодарим!", PICKED: "Поръчката е взета. Благодарим!", CANCELLED: "Поръчката е отказана. Ако имате въпроси, обадете се на 02 925 1335." },
    tracking: "Проследяване", track: "Проследете пратката", parcel: (i: number, n: number) => `пратка ${i} от ${n}`, ownDelivery: "Доставяме с наш транспорт. Ще се обадим преди доставката.",
    payment: "Плащане", paid: "Платена", bank: (ref: string, sum: string) => `Платете ${sum} с банков превод по проформа фактурата, която ще получите по имейл. Основание: ${ref}.`, cod: (sum: string) => `Платете ${sum} при получаване.`,
    items: "Поръчани продукти", subtotal: "Междинна сума без ДДС", vat: "ДДС 20%", total: "Общо с ДДС", delivery: "Доставка", questions: "Въпроси: 02 925 1335 · office@konkurentpack.com", ref: (n: number) => `Поръчка ${n}` },
  en: { home: "Home", order: "Order", steps: ["Received", "Confirmed", "Shipped", "Delivered"], pickupSteps: ["Received", "Confirmed", "Ready for collection", "Collected"],
    now: { NEW: "We have received your order. We will check it and confirm availability and timing within one working day.", CONFIRMED: "Your order is confirmed and we are preparing it.", READY: "Your order is ready. You can collect it from our warehouse: 41 Iliyantsi Blvd, Sofia, Monday–Friday until 16:00.", SHIPPED: "Your order has been shipped.", COMPLETED: "Your order has been delivered. Thank you!", PICKED: "Your order has been collected. Thank you!", CANCELLED: "Your order has been cancelled. If you have any questions, call +359 2 925 1335." },
    tracking: "Tracking", track: "Track the parcel", parcel: (i: number, n: number) => `parcel ${i} of ${n}`, ownDelivery: "We deliver with our own transport and will call before delivery.",
    payment: "Payment", paid: "Paid", bank: (ref: string, sum: string) => `Please pay ${sum} by bank transfer using the pro forma invoice you will receive by email. Reference: ${ref}.`, cod: (sum: string) => `Please pay ${sum} on delivery.`,
    items: "Items", subtotal: "Subtotal excl. VAT", vat: "VAT 20%", total: "Total incl. VAT", delivery: "Delivery", questions: "Questions: +359 2 925 1335 · office@konkurentpack.com", ref: (n: number) => `Order ${n}` },
};

export default async function OrderStatusPage({ params }: Props) {
  const { locale, token } = await params;
  if (!validLocale(locale)) notFound();
  let order: Awaited<ReturnType<typeof read>>;
  try { order = await read(token); } catch { return <PublicShell locale={locale}><p className="empty" role="status">{locale === "en" ? "Order status is temporarily unavailable. Please call +359 2 925 1335." : "Състоянието на поръчката временно не е достъпно. Обадете се на 02 925 1335."}</p></PublicShell>; }
  if (!order) notFound();
  const o = order, t = copy[locale as Locale], Lb = orderLabels[locale as Locale], fmt = (c: number) => money(c, locale as Locale);
  const day = (d: Date | null) => d ? new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "bg-BG", { timeZone: "Europe/Sofia", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(d) : "";
  const pickup = o.deliveryMethod === "PICKUP";
  const steps = (pickup ? t.pickupSteps : t.steps).map((label, i) => ({ label, at: [o.createdAt, o.confirmedAt, pickup ? o.readyAt : o.shippedAt, o.completedAt][i] }));
  const now = o.status === "CANCELLED" ? t.now.CANCELLED : o.status === "COMPLETED" ? (pickup ? t.now.PICKED : t.now.COMPLETED) : o.status === "SHIPPED" ? t.now.SHIPPED : pickup && o.readyAt ? t.now.READY : t.now[o.status];
  return <PublicShell locale={locale}>
    <nav className="breadcrumbs"><a href={`/?lang=${locale}`}>{t.home}</a><span>/</span><span>{t.order} № {o.number}</span></nav>
    <section className="order-status">
      <h1>{t.order} № {o.number}</h1>
      <p className="lead">{now}</p>
      {o.status !== "CANCELLED" && <ol className="steps">{steps.map((s, i) => <li key={s.label} className={s.at ? "done" : steps[i - 1]?.at ? "current" : ""}><b>{s.label}</b><span>{day(s.at)}</span></li>)}</ol>}
      {o.carrier && <div className="status-card"><h2>{t.tracking}</h2>
        {o.carrier === "OWN" ? <p>{t.ownDelivery}</p> : <ul className="tracks">{o.trackingNumbers.map((n, i) => { const link = trackingLink(o.carrier, n, o.trackingUrl); return <li key={n}><span>{Lb.carrier[o.carrier!]} · <b className="track-no">{n}</b>{o.trackingNumbers.length > 1 && <> · {t.parcel(i + 1, o.trackingNumbers.length)}</>}</span>{link && <a className="button" href={link} target="_blank" rel="noopener noreferrer">{t.track}</a>}</li>; })}</ul>}
      </div>}
      {o.status !== "CANCELLED" && <div className="status-card"><h2>{t.payment}</h2><p>{o.paidAt ? `${t.paid} · ${fmt(o.totalCents)}` : o.paymentMethod === "CASH_ON_DELIVERY" ? t.cod(fmt(o.totalCents)) : t.bank(t.ref(o.number), fmt(o.totalCents))}</p></div>}
      <div className="status-card"><h2>{t.items}</h2>
        <div className="cart-sum wide">{o.lines.map(l => <div key={l.id}><span>{l.name} × {l.quantity}</span><span>{fmt(l.unitCents * l.quantity)}</span></div>)}
          <div><span>{t.subtotal}</span><span>{fmt(o.subtotalCents)}</span></div><div><span>{t.vat}</span><span>{fmt(o.vatCents)}</span></div><div className="grand"><span>{t.total}</span><span>{fmt(o.totalCents)}</span></div>
          <div><span>{t.delivery}</span><span>{Lb.delivery[o.deliveryMethod]}{pickup ? "" : `, ${o.city}, ${o.address}`}</span></div></div>
      </div>
      <p className="muted">{t.questions}</p>
    </section>
  </PublicShell>;
}
