"use client";
import { useCallback, useEffect, useState } from "react";
import { useAdmin } from "./admin";
import type { AuditEvent, ContentPage, Order, Product, Quote } from "./model";

// Load once per screen (and on demand), keeping the last good data when a refresh fails.
export function useData<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T>(), [error, setError] = useState(""), [loading, setLoading] = useState(true);
  const run = useCallback(async () => {
    setLoading(true);
    try { setData(await load()); setError(""); } catch (e) { setError(e instanceof Error ? e.message : "Данните не се заредиха."); }
    finally { setLoading(false); }
  }, deps);
  useEffect(() => { void run(); }, [run]);
  return { data, error, loading, reload: run, setData };
}

const AUDIT: Record<string, string> = {
  "product.create": "създаде продукт", "product.image.add": "добави снимка към", "product.image.remove": "изтри снимка от", "product.image.order": "пренареди снимките на", "product.cover.remove": "махна основната снимка на", "product.update": "редактира продукт", "product.archive": "архивира продукт", "product.cover": "смени снимката на",
  "product.related": "подреди свързаните продукти на", "category.create": "създаде категория", "chat.reply": "отговори в чата", "chat.close": "затвори разговор",
  "page.save": "запази страница", "privacy.export": "експортира лични данни", "privacy.erase": "заличи лични данни",
  "order.new": "върна в „Нова“ поръчка", "order.confirmed": "потвърди поръчка", "order.shipped": "отбеляза като изпратена поръчка", "order.completed": "приключи поръчка", "order.cancelled": "отказа поръчка",
  "order.paid": "отбеляза плащане по поръчка", "order.unpaid": "премахна плащането по поръчка",
  "quote.new": "върна запитване в „Ново“", "quote.reviewing": "пое запитване", "quote.quoted": "изпрати оферта на", "quote.accepted": "отбеляза като прието запитване от", "quote.declined": "отказа запитване от",
};
// Audit rows keep only ids; this turns them into a sentence using whatever the screen already loaded.
export function describeAudit(e: AuditEvent, me: string, ctx: { products?: Product[]; quotes?: Quote[]; pages?: ContentPage[]; orders?: Order[] }, myEmail = "") {
  e = { ...e, action: e.action.replace(/\.mail$/, "") };
  const mine = e.actorId === me, who = mine ? "Вие" : `Служител ${e.actorId.slice(0, 4)}`;
  const badge = mine ? (myEmail.split("@")[0].split(/[._-]/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join("") || "Вие") : e.actorId.slice(0, 2).toUpperCase();
  const target = ctx.products?.find(p => p.id === e.targetId)?.nameBg
    ?? (() => { const q = ctx.quotes?.find(x => x.id === e.targetId); return q ? q.company || q.customerName : undefined; })()
    ?? ctx.pages?.find(p => p.slug === e.targetId)?.titleBg
    ?? (() => { const o = ctx.orders?.find(x => x.id === e.targetId); return o ? `№ ${o.number}` : undefined; })()
    ?? (e.targetId.startsWith("quotes:") ? `${e.targetId.slice(7)} запитвания` : e.action.startsWith("chat.") ? "" : e.targetId);
  return { who, badge, what: AUDIT[e.action] ?? e.action, target };
}
