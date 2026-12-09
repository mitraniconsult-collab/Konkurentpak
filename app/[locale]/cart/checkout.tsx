"use client";
// Cart and checkout on one page: today's prices from the server, the order form, then the confirmation.
import { useEffect, useRef, useState } from "react";
import { deliveryMethods, maxQuantity, money, orderLabels, paymentMethods, type DeliveryMethodValue, type PaymentMethodValue } from "../../../lib/orders";
import { readCart, useCart, writeCart } from "../../cart-client";

type Line = { productId: string; quantity: number; slug: string; sku: string; name: string; unitCents: number; stock: number; image: string | null; problem: null | "unavailable" | "stock" };
type Totals = { subtotalCents: number; vatCents: number; totalCents: number };
type Priced = Totals & { lines: Line[]; ready: boolean };
type Receipt = Totals & { number: number; email: string; statusPath: string; deliveryMethod: DeliveryMethodValue; paymentMethod: PaymentMethodValue; lines: { sku: string; name: string; unitCents: number; quantity: number }[]; mail: boolean };

const copy = {
  bg: {
    title: "Количка и поръчка", empty: "Количката е празна.", browse: "Към каталога", loading: "Зареждане на цените…", retry: "Опитай отново",
    offline: "Онлайн поръчките временно не са достъпни. Изпратете запитване или се обадете на 02 925 1335.", loadError: "Цените не се заредиха.",
    unavailable: "Вече не се предлага онлайн. Премахнете го, за да продължите.", stock: (n: number) => `В наличност са ${n} бр.`, reduce: (n: number) => `Намали на ${n}`,
    remove: "Премахни", qty: "Количество", each: "/ бр.", subtotal: "Междинна сума без ДДС", vat: "ДДС 20%", total: "Общо с ДДС", shipping: "Доставка", courier: "по тарифата на куриера",
    contact: "Данни за контакт", name: "Име и фамилия", phone: "Телефон", email: "Имейл", asCompany: "Купувам като фирма (фактура)", companyName: "Име на фирмата", eik: "ЕИК", vatNo: "ДДС номер (по избор)",
    delivery: "Доставка", city: "Град", office: "Офис на куриера", address: "Адрес за доставка", courierNote: "Доставката се плаща на куриера по неговата тарифа.", pickupNote: "бул. Илиянци 41, София. Пн–Пт до 16:00.",
    payment: "Плащане", BANK_TRANSFER: "Ще получите проформа фактура с данните за превод.", CASH_ON_DELIVERY: "Плащате на куриера или в склада при получаване.",
    notes: "Бележка към поръчката (по избор)", agree: ["Съгласен/съгласна съм с ", "Общите условия", " и ", "Политиката за поверителност", "."],
    place: (t: string) => `Изпрати поръчката · ${t}`, sending: "Изпращане…",
    changed: "Цените или наличността са променени. Прегледайте количката и изпратете отново.", field: "Проверете отбелязаното поле.",
    tooMany: "Изпратени са твърде много поръчки. Опитайте след няколко минути или се обадете на 02 925 1335.", failed: "Поръчката не е потвърдена. Опитайте отново или се обадете на 02 925 1335.",
    network: "Няма връзка със сървъра. Опитайте отново: поръчката няма да бъде изпратена два пъти.",
    follow: "Следете поръчката", followNote: "Запазете тази връзка: на нея виждате състоянието и проследяването на пратката.",
    done: (n: number) => `Поръчка № ${n} е получена`, thanks: "Благодарим! Ще прегледаме поръчката и ще потвърдим наличността и срока до един работен ден.", mailed: (e: string) => `Потвърждение ще получите на ${e}.`,
  },
  en: {
    title: "Cart and checkout", empty: "Your cart is empty.", browse: "Browse the catalogue", loading: "Loading prices…", retry: "Try again",
    offline: "Online ordering is temporarily unavailable. Send an enquiry or call +359 2 925 1335.", loadError: "Prices could not be loaded.",
    unavailable: "No longer available online. Remove it to continue.", stock: (n: number) => `${n} in stock.`, reduce: (n: number) => `Change to ${n}`,
    remove: "Remove", qty: "Quantity", each: "each", subtotal: "Subtotal excl. VAT", vat: "VAT 20%", total: "Total incl. VAT", shipping: "Delivery", courier: "courier rate",
    contact: "Contact details", name: "Full name", phone: "Phone", email: "Email", asCompany: "Buying as a company (invoice)", companyName: "Company name", eik: "Company ID (EIK)", vatNo: "VAT number (optional)",
    delivery: "Delivery", city: "City", office: "Courier office", address: "Delivery address", courierNote: "Delivery is paid to the courier at their rate.", pickupNote: "41 Iliyantsi Blvd, Sofia. Mon–Fri until 16:00.",
    payment: "Payment", BANK_TRANSFER: "You will receive a pro forma invoice with the transfer details.", CASH_ON_DELIVERY: "You pay the courier or at the warehouse on delivery.",
    notes: "Order note (optional)", agree: ["I agree to the ", "Terms", " and the ", "Privacy Policy", "."],
    place: (t: string) => `Place order · ${t}`, sending: "Sending…",
    changed: "Prices or stock have changed. Review your cart and send it again.", field: "Check the highlighted field.",
    tooMany: "Too many orders have been sent. Try again in a few minutes or call +359 2 925 1335.", failed: "The order was not confirmed. Try again or call +359 2 925 1335.",
    network: "No connection to the server. Try again: the order will not be sent twice.",
    follow: "Follow your order", followNote: "Keep this link: it shows the order status and the parcel tracking.",
    done: (n: number) => `Order № ${n} received`, thanks: "Thank you! We will check your order and confirm availability and timing within one working day.", mailed: (e: string) => `A confirmation will be sent to ${e}.`,
  },
};

// One id per checkout attempt, kept until the order is confirmed, so a retried submit never creates a second order.
function attemptId() {
  try { const id = sessionStorage.getItem("kp_order_attempt") || crypto.randomUUID(); sessionStorage.setItem("kp_order_attempt", id); return id; }
  catch { return crypto.randomUUID(); }
}

export function Checkout({ locale }: { locale: "bg" | "en" }) {
  const t = copy[locale], L = orderLabels[locale], cart = useCart(), fmt = (c: number) => money(c, locale);
  const [priced, setPriced] = useState<Priced | null>(null), [state, setState] = useState<"loading" | "ready" | "error" | "offline">("loading");
  const [delivery, setDelivery] = useState<DeliveryMethodValue>("ECONT_OFFICE"), [company, setCompany] = useState(false);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [bad, setBad] = useState(""), [receipt, setReceipt] = useState<Receipt | null>(null);
  const request = useRef(0), formRef = useRef<HTMLFormElement>(null), started = useRef(false);
  const announce = (step: string) => dispatchEvent(new CustomEvent("kp-track", { detail: step }));
  const items = cart ? Object.entries(cart).map(([productId, quantity]) => ({ productId, quantity })) : [];

  async function price() {
    if (!items.length) return;
    const mine = ++request.current;
    try {
      const response = await fetch("/api/cart", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items, locale }) });
      if (mine !== request.current) return;
      if (response.status === 503) { setState("offline"); return; }
      if (!response.ok) throw Error();
      setPriced(await response.json()); setState("ready");
    } catch { if (mine === request.current) setState("error"); }
  }
  useEffect(() => { void price(); }, [JSON.stringify(cart)]);

  const setQuantity = (id: string, q: number) => { const next = readCart(); if (q > 0) next[id] = Math.min(q, maxQuantity); else delete next[id]; writeCart(next); };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (busy || !priced?.ready || !form.reportValidity()) return;
    const d = new FormData(form), s = (k: string) => String(d.get(k) ?? "");
    setBusy(true); setMessage(""); setBad("");
    try {
      const response = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(20000), body: JSON.stringify({
        clientId: attemptId(), locale, items, expectedTotalCents: priced.totalCents, website: s("website"),
        customerName: s("customerName"), email: s("email"), phone: s("phone"), asCompany: d.get("asCompany") === "on", companyName: s("companyName"), companyEik: s("companyEik"), companyVat: s("companyVat"),
        deliveryMethod: s("deliveryMethod"), city: s("city"), address: s("address"), paymentMethod: s("paymentMethod"), notes: s("notes"), terms: d.get("terms") === "on",
      }) });
      const data = await response.json().catch(() => ({}));
      if ((response.status === 201 || response.status === 200) && data.order) {
        if (response.status === 201) announce("order_placed");
        setReceipt({ ...data.order, mail: !!data.mail }); writeCart({});
        try { sessionStorage.removeItem("kp_order_attempt"); } catch { /* nothing kept */ }
        scrollTo({ top: 0 }); return;
      }
      if (response.status === 409 && data.cart) { setPriced(data.cart); setMessage(t.changed); return; }
      const field = response.status === 400 && typeof data.field === "string" ? form.elements.namedItem(data.field) : null;
      if (field instanceof HTMLElement) { setBad(data.field); setMessage(t.field); field.focus(); return; }
      setMessage(response.status === 429 ? t.tooMany : t.failed);
    } catch { setMessage(t.network); }
    finally { setBusy(false); }
  }

  if (receipt) return <section className="receipt">
    <h1>{t.done(receipt.number)}</h1>
    <p>{t.thanks} {receipt.mail && t.mailed(receipt.email)}</p>
    <p>{t[receipt.paymentMethod as "BANK_TRANSFER" | "CASH_ON_DELIVERY"]} {receipt.deliveryMethod === "PICKUP" ? t.pickupNote : t.courierNote}</p>
    <div className="cart-sum">
      {receipt.lines.map(l => <div key={l.sku}><span>{l.name} × {l.quantity}</span><span>{fmt(l.unitCents * l.quantity)}</span></div>)}
      <Totals t={t} fmt={fmt} totals={receipt} />
      <div><span>{t.shipping}</span><span>{L.delivery[receipt.deliveryMethod]}</span></div>
    </div>
    <p className="follow"><a className="button" href={receipt.statusPath}>{t.follow}</a> <a className="button secondary" href={`/${locale}/products`}>{t.browse}</a></p>
    <p className="muted">{t.followNote}</p>
  </section>;

  return <>
    <h1>{t.title}</h1>
    {cart && !items.length ? <div className="empty"><p>{t.empty}</p><a className="button" href={`/${locale}/products`}>{t.browse}</a></div>
      : state === "offline" ? <p className="empty" role="status">{t.offline}</p>
      : state === "error" && !priced ? <p className="empty" role="alert">{t.loadError} <button className="button secondary" type="button" onClick={() => { setState("loading"); void price(); }}>{t.retry}</button></p>
      : !priced ? <p className="empty" role="status">{t.loading}</p>
      : <>
        <section className="cart-lines" aria-label={t.title}>{priced.lines.map(l => <div className={`cart-line ${l.problem ? "has-problem" : ""}`} key={l.productId}>
          {l.image ? <img src={l.image} alt="" width={72} height={72} /> : <span className="cart-thumb" />}
          <div className="min0">{l.slug ? <a href={`/${locale}/products/${l.slug}`}><b>{l.name}</b></a> : <b>—</b>}<small>{l.sku}{l.unitCents > 0 && <> · {fmt(l.unitCents)} {t.each}</>}</small>
            {l.problem === "unavailable" && <small className="problem">{t.unavailable}</small>}
            {l.problem === "stock" && <small className="problem">{t.stock(l.stock)} {l.stock > 0 && <button type="button" className="link-btn" onClick={() => setQuantity(l.productId, l.stock)}>{t.reduce(l.stock)}</button>}</small>}</div>
          <label className="qty">{t.qty}<input key={`${l.productId}:${l.quantity}`} type="number" min={1} max={maxQuantity} step={1} defaultValue={l.quantity} disabled={l.problem === "unavailable"}
            onBlur={e => { const q = Math.floor(+e.target.value); if (q >= 1 && q !== l.quantity) setQuantity(l.productId, q); else e.target.value = String(l.quantity); }}
            onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} /></label>
          <b className="line-total">{l.problem === "unavailable" ? "—" : fmt(l.unitCents * l.quantity)}</b>
          <button type="button" className="link-btn" onClick={() => setQuantity(l.productId, 0)}>{t.remove}</button>
        </div>)}
          <div className="cart-sum"><Totals t={t} fmt={fmt} totals={priced} /><div><span>{t.shipping}</span><span>{delivery === "PICKUP" ? "—" : t.courier}</span></div></div>
        </section>

        <form className="order-form" ref={formRef} onSubmit={submit} method="post" onInput={() => { if (!started.current) { started.current = true; announce("checkout_start"); } }}>
          <div className="order-grid">
            <fieldset><legend>{t.contact}</legend>
              <label>{t.name}<input name="customerName" required minLength={2} maxLength={120} autoComplete="name" aria-invalid={bad === "customerName" || undefined} /></label>
              <label>{t.phone}<input name="phone" type="tel" required pattern="[0-9 +()\-]{6,20}" autoComplete="tel" aria-invalid={bad === "phone" || undefined} /></label>
              <label>{t.email}<input name="email" type="email" required maxLength={254} autoComplete="email" aria-invalid={bad === "email" || undefined} /></label>
              <label className="check"><input name="asCompany" type="checkbox" checked={company} onChange={e => setCompany(e.target.checked)} />{t.asCompany}</label>
              {company && <>
                <label>{t.companyName}<input name="companyName" required minLength={2} maxLength={160} autoComplete="organization" aria-invalid={bad === "companyName" || undefined} /></label>
                <label>{t.eik}<input name="companyEik" required inputMode="numeric" pattern="\d{9}|\d{13}" aria-invalid={bad === "companyEik" || undefined} /></label>
                <label>{t.vatNo}<input name="companyVat" pattern="BG\d{9,10}" placeholder="BG" aria-invalid={bad === "companyVat" || undefined} /></label>
              </>}
            </fieldset>
            <fieldset><legend>{t.delivery}</legend>
              {deliveryMethods.map(m => <label className="option" key={m}><input type="radio" name="deliveryMethod" value={m} checked={delivery === m} onChange={() => setDelivery(m)} /><span><b>{L.delivery[m]}</b><small>{m === "PICKUP" ? t.pickupNote : t.courierNote}</small></span></label>)}
              {delivery !== "PICKUP" && <>
                <label>{t.city}<input name="city" required minLength={2} maxLength={80} autoComplete="address-level2" aria-invalid={bad === "city" || undefined} /></label>
                <label>{delivery === "ADDRESS" ? t.address : t.office}<input name="address" required minLength={2} maxLength={200} autoComplete={delivery === "ADDRESS" ? "street-address" : "off"} aria-invalid={bad === "address" || undefined} /></label>
              </>}
            </fieldset>
            <fieldset><legend>{t.payment}</legend>
              {paymentMethods.map((m, i) => <label className="option" key={m}><input type="radio" name="paymentMethod" value={m} defaultChecked={i === 0} /><span><b>{L.payment[m]}</b><small>{t[m]}</small></span></label>)}
              <label>{t.notes}<textarea name="notes" rows={3} maxLength={2000} /></label>
            </fieldset>
          </div>
          <div className="hp" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
          <div className="order-submit">
            <label className="check"><input name="terms" type="checkbox" required aria-invalid={bad === "terms" || undefined} /><span>{t.agree[0]}<a href={`/${locale}/pages/terms`} target="_blank" rel="noopener">{t.agree[1]}</a>{t.agree[2]}<a href={`/${locale}/pages/privacy`} target="_blank" rel="noopener">{t.agree[3]}</a>{t.agree[4]}</span></label>
            {message && <p className="form-error" role="alert">{message}</p>}
            <button className="button" type="submit" disabled={busy || !priced.ready}>{busy ? t.sending : t.place(fmt(priced.totalCents))}</button>
          </div>
        </form>
      </>}
  </>;
}

function Totals({ t, fmt, totals }: { t: typeof copy.bg | typeof copy.en; fmt: (c: number) => string; totals: Totals }) {
  return <>
    <div><span>{t.subtotal}</span><span>{fmt(totals.subtotalCents)}</span></div>
    <div><span>{t.vat}</span><span>{fmt(totals.vatCents)}</span></div>
    <div className="grand"><span>{t.total}</span><span>{fmt(totals.totalCents)}</span></div>
  </>;
}
