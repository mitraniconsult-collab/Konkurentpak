// Order rules shared by the cart, the checkout API, the staff screen and the emails. No database access here.

export const vatRate = 0.2;
const uuid = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
export const maxLines = 50, maxQuantity = 100_000, maxTotalCents = 2_000_000_000;
export const orderStatuses = ["NEW", "CONFIRMED", "SHIPPED", "COMPLETED", "CANCELLED"] as const;
export const deliveryMethods = ["ECONT_OFFICE", "SPEEDY_OFFICE", "ADDRESS", "PICKUP"] as const;
// Card payments arrive with the payment provider; until then the checkout offers these two.
export const paymentMethods = ["BANK_TRANSFER", "CASH_ON_DELIVERY"] as const;
export type OrderStatusValue = typeof orderStatuses[number];
export type DeliveryMethodValue = typeof deliveryMethods[number];
export type PaymentMethodValue = typeof paymentMethods[number] | "CARD";
export const isOrderStatus = (value: unknown): value is OrderStatusValue => typeof value === "string" && (orderStatuses as readonly string[]).includes(value);

export const carriers = ["ECONT", "SPEEDY", "BOXNOW", "SAMEDAY", "DHL", "OWN", "OTHER"] as const;
export type CarrierValue = typeof carriers[number];
// The courier the customer already chose at checkout.
export const deliveryCarrier: Partial<Record<DeliveryMethodValue, CarrierValue>> = { ECONT_OFFICE: "ECONT", SPEEDY_OFFICE: "SPEEDY" };
// Couriers' public tracking pages (checked December 2026). Own delivery has none; "other" uses the address staff enter.
const trackingPages: Partial<Record<CarrierValue, (n: string) => string>> = {
  ECONT: n => `https://www.econt.com/services/track-shipment/${n}`,
  SPEEDY: n => `https://www.speedy.bg/bg/track-shipment?shipmentNumber=${n}`,
  BOXNOW: n => `https://boxnow.bg/track?track=${n}`,
  SAMEDAY: n => `https://sameday.bg/#awb=${n}`,
  DHL: n => `https://www.dhl.com/bg-bg/home/tracking/tracking-express.html?submit=1&tracking-id=${n}`,
};
export function trackingLink(carrier: CarrierValue | null | undefined, number: string, customUrl?: string | null) {
  if (carrier === "OTHER") return customUrl || null;
  const page = carrier ? trackingPages[carrier] : undefined;
  return page ? page(encodeURIComponent(number)) : null;
}
// A guess from the number's shape: Econt 13 digits, Speedy 11 starting with 6, Sameday "1" + letters + digits,
// 10 digits DHL when the check digit fits, else BOX NOW. Only used when the delivery method names no courier.
export function guessCarrier(raw: string): CarrierValue | null {
  const n = raw.replace(/\s/g, "").toUpperCase();
  if (/^\d{13}$/.test(n)) return "ECONT";
  if (/^6\d{10}$/.test(n)) return "SPEEDY";
  if (/^1[A-Z]{2,6}\d{6,}$/.test(n)) return "SAMEDAY";
  if (/^\d{10}$/.test(n)) return Number(n.slice(0, 9)) % 7 === Number(n[9]) ? "DHL" : "BOXNOW";
  return null;
}
export const cancelReasons = ["Клиентът се отказа", "Няма наличност", "Не е платена навреме", "Друго"] as const;

export type CartItem = { productId: string; quantity: number };
export function cartItems(input: unknown): CartItem[] | null {
  if (!Array.isArray(input) || !input.length || input.length > maxLines) return null;
  const items: CartItem[] = [];
  for (const x of input) {
    if (!x || typeof x !== "object") return null;
    const { productId, quantity } = x as Record<string, unknown>;
    if (typeof productId !== "string" || !/^[a-z0-9]{1,60}$/i.test(productId) || items.some(i => i.productId === productId)) return null;
    if (typeof quantity !== "number" || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > maxQuantity) return null;
    items.push({ productId, quantity });
  }
  return items;
}

// Prices are without VAT; VAT is added once on the whole order.
export function orderTotals(lines: { unitCents: number; quantity: number }[]) {
  const subtotalCents = lines.reduce((sum, l) => sum + l.unitCents * l.quantity, 0), vatCents = Math.round(subtotalCents * vatRate);
  return { subtotalCents, vatCents, totalCents: subtotalCents + vatCents };
}

// Single-line fields end up in email subjects and headers of the staff screen, so control characters and line breaks are refused.
const text = (x: unknown, min: number, max: number, multiline = false) => typeof x === "string" && x.trim().length >= min && x.trim().length <= max && (multiline || !/[\u0000-\u001f\u007f]/.test(x)) ? x.trim() : null;
const optional = (x: unknown, max: number, multiline = false) => x === undefined || x === null || x === "" ? "" : text(x, 1, max, multiline);
export type OrderInput = {
  clientId: string; items: CartItem[]; locale: "bg" | "en"; customerName: string; email: string; phone: string;
  companyName: string | null; companyEik: string | null; companyVat: string | null;
  deliveryMethod: DeliveryMethodValue; city: string | null; address: string | null; paymentMethod: PaymentMethodValue; notes: string | null; expectedTotalCents: number;
};
// The checkout form as the server accepts it, or the name of the first field that is wrong.
export function orderInput(raw: Record<string, unknown>): OrderInput | string {
  if (!uuid(raw.clientId)) return "clientId";
  const items = cartItems(raw.items); if (!items) return "items";
  const customerName = text(raw.customerName, 2, 120); if (!customerName) return "customerName";
  const email = text(raw.email, 3, 254); if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "email";
  const phone = text(raw.phone, 6, 20); if (!phone || !/^[0-9 +()-]{6,20}$/.test(phone)) return "phone";
  const company = raw.asCompany === true;
  const companyName = company ? text(raw.companyName, 2, 160) : null; if (company && !companyName) return "companyName";
  const companyEik = company ? text(raw.companyEik, 9, 13) : null; if (company && !/^\d{9}(\d{4})?$/.test(companyEik ?? "")) return "companyEik";
  const companyVat = company ? optional(raw.companyVat, 12) : ""; if (companyVat === null || companyVat && !/^BG\d{9,10}$/.test(companyVat)) return "companyVat";
  if (!(deliveryMethods as readonly unknown[]).includes(raw.deliveryMethod)) return "deliveryMethod";
  const deliveryMethod = raw.deliveryMethod as DeliveryMethodValue, pickup = deliveryMethod === "PICKUP";
  const city = pickup ? null : text(raw.city, 2, 80); if (!pickup && !city) return "city";
  const address = pickup ? null : text(raw.address, 2, 200); if (!pickup && !address) return "address";
  if (!(paymentMethods as readonly unknown[]).includes(raw.paymentMethod)) return "paymentMethod";
  const notes = optional(raw.notes, 2000, true); if (notes === null) return "notes";
  if (raw.terms !== true) return "terms";
  const expectedTotalCents = raw.expectedTotalCents;
  if (typeof expectedTotalCents !== "number" || !Number.isSafeInteger(expectedTotalCents) || expectedTotalCents < 1) return "expectedTotalCents";
  return { clientId: raw.clientId as string, items, locale: raw.locale === "en" ? "en" : "bg", customerName, email, phone, companyName, companyEik, companyVat: companyVat || null,
    deliveryMethod, city, address, paymentMethod: raw.paymentMethod as PaymentMethodValue, notes: notes || null, expectedTotalCents };
}

// A calendar day picked in the admin ("2026-12-08", Sofia time): today means now, an earlier day means its midday.
export function pickedDay(raw: unknown, now = new Date(), maxDaysBack = 60): Date | null {
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Sofia" }).format(now);
  if (raw === today) return now;
  const day = new Date(`${raw}T10:00:00Z`);
  return Number.isNaN(day.getTime()) || raw > today || now.getTime() - day.getTime() > maxDaysBack * 864e5 ? null : day;
}
export type ShipInput = { carrier: CarrierValue; numbers: string[]; trackingUrl: string | null; shippedAt: Date; notify: boolean };
// The shipping dialog as the server accepts it, or the name of the first field that is wrong.
export function shipInput(raw: Record<string, unknown>, now = new Date()): ShipInput | string {
  if (!(carriers as readonly unknown[]).includes(raw.carrier)) return "carrier";
  const carrier = raw.carrier as CarrierValue, list = raw.numbers ?? [];
  if (!Array.isArray(list) || list.length > 5 || list.some(n => typeof n !== "string")) return "numbers";
  const numbers = [...new Set((list as string[]).map(n => n.replace(/\s/g, "").toUpperCase()).filter(Boolean))];
  if (numbers.some(n => !/^[A-Z0-9-]{4,40}$/.test(n)) || carrier !== "OWN" && !numbers.length) return "numbers";
  let trackingUrl: string | null = null;
  if (carrier === "OTHER" && raw.trackingUrl) {
    trackingUrl = text(raw.trackingUrl, 12, 500);
    if (!trackingUrl || !/^https?:\/\/[^\s"'<>]+$/i.test(trackingUrl)) return "trackingUrl";
  }
  const shippedAt = pickedDay(raw.shippedOn, now); if (!shippedAt) return "shippedOn";
  return { carrier, numbers: carrier === "OWN" ? [] : numbers, trackingUrl, shippedAt, notify: raw.notify === true };
}

export const orderLabels = {
  bg: {
    status: { NEW: "Нова", CONFIRMED: "Потвърдена", SHIPPED: "Изпратена", COMPLETED: "Приключена", CANCELLED: "Отказана" },
    delivery: { ECONT_OFFICE: "До офис на Еконт", SPEEDY_OFFICE: "До офис на Спиди", ADDRESS: "До адрес", PICKUP: "Вземане от склада" },
    payment: { BANK_TRANSFER: "Банков превод", CASH_ON_DELIVERY: "Плащане при получаване", CARD: "С карта" },
    carrier: { ECONT: "Еконт", SPEEDY: "Спиди", BOXNOW: "BOX NOW", SAMEDAY: "Sameday", DHL: "DHL Express", OWN: "Собствен транспорт", OTHER: "Друг куриер" },
  },
  en: {
    status: { NEW: "New", CONFIRMED: "Confirmed", SHIPPED: "Shipped", COMPLETED: "Completed", CANCELLED: "Cancelled" },
    delivery: { ECONT_OFFICE: "To an Econt office", SPEEDY_OFFICE: "To a Speedy office", ADDRESS: "To an address", PICKUP: "Collection from the warehouse" },
    payment: { BANK_TRANSFER: "Bank transfer", CASH_ON_DELIVERY: "Payment on delivery", CARD: "Card" },
    carrier: { ECONT: "Econt", SPEEDY: "Speedy", BOXNOW: "BOX NOW", SAMEDAY: "Sameday", DHL: "DHL Express", OWN: "our own delivery", OTHER: "courier" },
  },
} as const;
export const money = (cents: number, locale: "bg" | "en" = "bg") => new Intl.NumberFormat(locale === "en" ? "en-IE" : "bg-BG", { style: "currency", currency: "EUR" }).format(cents / 100);

export type MailOrder = Omit<OrderInput, "clientId" | "items" | "expectedTotalCents"> & {
  number: number; status: OrderStatusValue; subtotalCents: number; vatCents: number; totalCents: number; lines: { sku: string; name: string; unitCents: number; quantity: number }[];
  statusUrl?: string; carrier?: CarrierValue | null; trackingNumbers?: string[]; trackingUrl?: string | null; paidAt?: Date | string | null;
};
const pickupAddress = { bg: "бул. Илиянци 41, София, пн–пт до 16:00", en: "41 Iliyantsi Blvd, Sofia, Mon–Fri until 16:00" };
function summary(o: MailOrder, lang: "bg" | "en") {
  const L = orderLabels[lang], bg = lang === "bg";
  return [
    ...o.lines.map(l => `${l.name} (${l.sku}) — ${l.quantity} × ${money(l.unitCents, lang)} = ${money(l.unitCents * l.quantity, lang)}`),
    "",
    `${bg ? "Междинна сума без ДДС" : "Subtotal excl. VAT"}: ${money(o.subtotalCents, lang)}`,
    `${bg ? "ДДС 20%" : "VAT 20%"}: ${money(o.vatCents, lang)}`,
    `${bg ? "Общо с ДДС" : "Total incl. VAT"}: ${money(o.totalCents, lang)}`,
    "",
    `${bg ? "Доставка" : "Delivery"}: ${L.delivery[o.deliveryMethod]}${o.deliveryMethod === "PICKUP" ? ` (${pickupAddress[lang]})` : `, ${o.city}, ${o.address}`}`,
    `${bg ? "Плащане" : "Payment"}: ${L.payment[o.paymentMethod]}`,
    ...(o.companyName ? [`${bg ? "Фактура към" : "Invoice to"}: ${o.companyName}, ${bg ? "ЕИК" : "EIK"} ${o.companyEik}${o.companyVat ? `, ${o.companyVat}` : ""}`] : []),
  ].join("\n");
}
const signature = { bg: "\n\nКонкурент Пак ЕООД\n02 925 1335 · office@konkurentpack.com", en: "\n\nKonkurent Pak EOOD\n+359 2 925 1335 · office@konkurentpack.com" };
// "placed" goes to the customer when the order is saved, "staff" to the team; the rest follow staff actions.
export type OrderMailKind = "placed" | "staff" | "CONFIRMED" | "SHIPPED" | "READY" | "CANCELLED";
export function orderEmail(o: MailOrder, kind: OrderMailKind) {
  const lang = kind === "staff" ? "bg" : o.locale, bg = lang === "bg", no = `№ ${o.number}`;
  if (kind === "staff") return { subject: `Нова поръчка ${no}: ${o.companyName ?? o.customerName}, ${money(o.totalCents)}`,
    text: `${o.customerName}${o.companyName ? `, ${o.companyName}` : ""}\n${o.email} · ${o.phone}\n\n${summary(o, "bg")}${o.notes ? `\n\nБележка: ${o.notes}` : ""}\n\nПоръчката е в администрацията, раздел „Поръчки“.` };
  const pay = o.paymentMethod === "BANK_TRANSFER"
    ? (bg ? `Ще ви изпратим проформа фактура с данните за банков превод. Основание: Поръчка ${o.number}.` : `We will send you a pro forma invoice with the bank transfer details. Reference: Order ${o.number}.`)
    : (bg ? "Плащате при получаване на куриера или в склада." : "You pay on delivery to the courier or at the warehouse.");
  const shipping = o.deliveryMethod === "PICKUP" ? "" : (bg ? " Доставката се заплаща на куриера по неговата тарифа." : " Delivery is paid to the courier at their rate.");
  const hello = `${bg ? "Здравейте" : "Hello"}, ${o.customerName},\n\n`;
  const follow = o.statusUrl ? `\n\n${bg ? "Състояние на поръчката" : "Order status"}: ${o.statusUrl}` : "";
  const tracking = (o.trackingNumbers ?? []).map(n => { const link = trackingLink(o.carrier, n, o.trackingUrl); return `${bg ? "Товарителница" : "Tracking number"} ${n}${link ? `: ${link}` : ""}`; }).join("\n");
  const unpaid = o.paidAt ? "" : o.paymentMethod === "CASH_ON_DELIVERY" ? (bg ? ` При получаване платете ${money(o.totalCents, lang)}.` : ` Please pay ${money(o.totalCents, lang)} on delivery.`) : "";
  if (kind === "placed") return { subject: bg ? `Получихме поръчка ${no}` : `We have received order ${no}`,
    text: `${hello}${bg ? `Благодарим за поръчката. Ще я прегледаме и ще ви потвърдим наличността и срока до един работен ден. ${pay}${shipping}` : `Thank you for your order. We will check it and confirm availability and timing within one working day. ${pay}${shipping}`}${follow}\n\n${summary(o, lang)}${signature[lang]}` };
  const carrier = o.carrier ? orderLabels[lang].carrier[o.carrier] : "";
  const line = {
    CONFIRMED: bg ? `Потвърждаваме поръчка ${no}. ${pay}` : `We confirm order ${no}. ${pay}`,
    SHIPPED: (bg ? `Поръчка ${no} е изпратена${carrier ? ` с ${o.carrier === "OWN" ? "наш транспорт" : carrier}` : ""}.${shipping}${unpaid}` : `Order ${no} has been shipped${carrier ? ` with ${carrier}` : ""}.${shipping}${unpaid}`) + (tracking ? `\n\n${tracking}` : ""),
    READY: bg ? `Поръчка ${no} е готова. Можете да я вземете от склада: ${pickupAddress.bg}.${o.paidAt ? "" : ` Сума за плащане: ${money(o.totalCents, lang)}.`}` : `Order ${no} is ready. You can collect it from our warehouse: ${pickupAddress.en}.${o.paidAt ? "" : ` Amount due: ${money(o.totalCents, lang)}.`}`,
    CANCELLED: bg ? `Поръчка ${no} е отказана. Ако имате въпроси, отговорете на този имейл или се обадете на 02 925 1335.` : `Order ${no} has been cancelled. If you have any questions, reply to this email or call +359 2 925 1335.`,
  }[kind];
  const subject = kind === "READY" ? (bg ? `Поръчка ${no} е готова за вземане` : `Order ${no} is ready for collection`)
    : bg ? `Поръчка ${no}: ${orderLabels.bg.status[kind].toLowerCase()}` : `Order ${no}: ${orderLabels.en.status[kind].toLowerCase()}`;
  return { subject, text: `${hello}${line}${follow}\n\n${summary(o, lang)}${signature[lang]}` };
}
