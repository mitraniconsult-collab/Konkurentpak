"use client";
// Поръчки: views by what each order needs next, search, bulk confirm and print. Each row opens the order page.
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AdminLink, useAdmin } from "../_lib/admin";
import { useData } from "../_lib/data";
import { ago, dateTime, eur, hoursSince, int, orderLate, orderLateness, waited, type Order } from "../_lib/model";
import { Failed, Icon, Loading, useTitle } from "../_lib/ui";
import { L, PayPill, StatusPill, deliveryLine, nextOrder, oldestFirst, pieces, readyToShip, useOrderAction } from "../_lib/order-ui";

const VIEWS: [string, string, (o: Order) => boolean][] = [
  ["open", "Отворени", o => !["COMPLETED", "CANCELLED"].includes(o.status)],
  ["confirm", "За потвърждаване", o => o.status === "NEW"],
  ["ship", "За изпращане", o => o.status === "CONFIRMED"],
  ["unpaid", "Неплатени", o => !o.paidAt && o.paymentMethod === "BANK_TRANSFER" && o.status !== "CANCELLED"],
  ["shipped", "Изпратени", o => o.status === "SHIPPED"],
  ["all", "Всички", () => true],
];
const QUEUES = ["confirm", "ship"];
const searchable = (o: Order) => [o.number, o.customerName, o.companyName, o.companyEik, o.email, o.phone.replace(/\s/g, ""), o.city, ...o.trackingNumbers, ...o.lines.map(l => `${l.sku} ${l.name}`)].join(" ").toLowerCase();

export default function OrdersPage() { return <Suspense><Orders /></Suspense>; }

function Orders() {
  useTitle("Поръчки");
  const { api, toast, go } = useAdmin(), router = useRouter(), params = useSearchParams(), act = useOrderAction();
  const { data, error, reload, setData } = useData(() => api<{ orders: Order[]; mail: boolean }>("/api/admin/orders"), [api]);
  const view = VIEWS.find(v => v[0] === params.get("view")) ?? VIEWS[0];
  const [q, setQ] = useState(params.get("q") ?? ""), [selected, setSelected] = useState<Set<string>>(new Set()), [busy, setBusy] = useState(false), search = useRef<HTMLInputElement>(null);
  const orders = data?.orders ?? [];
  // "№ 12" or "#12" is one order; anything else searches names, contacts, ЕИК, tracking numbers and products.
  const term = q.trim().toLowerCase(), exact = term.match(/^[№#]\s*(\d+)$/)?.[1], digits = /^\d[\d\s]*$/.test(term) ? term.replace(/\s/g, "") : term;
  const rows = orders.filter(view[2]).filter(o => !term || (exact ? String(o.number) === exact : searchable(o).includes(digits))).sort((a, b) => QUEUES.includes(view[0]) ? oldestFirst(a, b) : oldestFirst(b, a));
  const fresh = orders.filter(o => o.status === "NEW").sort(oldestFirst), toShip = orders.filter(readyToShip), next = nextOrder(orders);
  const chosen = rows.filter(o => selected.has(o.id));

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select") || e.metaKey || e.ctrlKey || e.altKey || document.querySelector(".overlay")) return;
      if (e.key === "/") { e.preventDefault(); search.current?.focus(); }
      else if (e.key.toLowerCase() === "n" && next) go(`/admin/orders/${next.id}`);
    };
    addEventListener("keydown", keys); return () => removeEventListener("keydown", keys);
  }, [next, go]);

  const toggle = (id: string) => setSelected(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  async function confirmChosen() {
    const can = chosen.filter(o => o.status === "NEW"), skipped = chosen.length - can.length;
    setBusy(true);
    const done: Order[] = [];
    for (const o of can) { const r = await act(o, "confirm", { notify: data?.mail }); if (r) done.push(r.order); }
    setBusy(false); setSelected(new Set());
    setData(d => d && { ...d, orders: d.orders.map(o => done.find(x => x.id === o.id) ?? o) });
    toast(`Потвърдени: ${done.length}${skipped ? ` · пропуснати ${skipped}, защото вече не са нови` : ""}${data?.mail && done.length ? " · клиентите получиха имейл" : ""}`);
  }

  const finding = !data ? "" : [fresh.length ? <span key="n">{fresh.length} {fresh.length === 1 ? "нова чака" : "нови чакат"} потвърждение{hoursSince(fresh[0].createdAt) >= orderLate.NEW && <>, <span className="finding">най-старата от {waited(fresh[0].createdAt)}</span></>}</span> : <span key="n">Няма нови поръчки</span>,
    toShip.length > 0 && <span key="s"> · {toShip.length} {toShip.length === 1 ? "е готова" : "са готови"} за изпращане</span>];
  return <div className="view orders">
    <div className="title-row">
      <div><h1>Поръчки</h1><p>{finding}</p></div>
      <div className="actions">{next && <AdminLink className="btn primary" href={`/admin/orders/${next.id}`}>{next.status === "NEW" ? "Потвърди най-старата" : "Изпрати следващата"}<span className="kbd on-dark">N</span></AdminLink>}</div>
    </div>
    <div className="tabs views" role="tablist">{VIEWS.map(([key, label, test]) => <button key={key} role="tab" aria-selected={view[0] === key} onClick={() => { setSelected(new Set()); router.replace(key === "open" ? "/admin/orders" : `/admin/orders?view=${key}`); }}>{label}<span>{orders.filter(test).length}</span></button>)}</div>
    <div className="list-tools">
      <label className="search-field"><Icon name="search" /><input ref={search} className="input" type="search" placeholder="№ поръчка, клиент, ЕИК, телефон, товарителница" aria-label="Търсене в поръчките" value={q} onChange={e => setQ(e.target.value)} /><span className="kbd">/</span></label>
      {data && <span className="total">{rows.length} {rows.length === 1 ? "поръчка" : "поръчки"} · {eur(rows.reduce((s, o) => s + (o.status === "CANCELLED" ? 0 : o.totalCents), 0))}</span>}
    </div>
    {chosen.length > 0 && <div className="bulk">
      <b>Избрани {chosen.length}</b>
      <button className="btn small" disabled={busy || !chosen.some(o => o.status === "NEW")} onClick={() => void confirmChosen()}><Icon name="check" />Потвърди</button>
      <AdminLink className="btn small" href={`/admin/orders/print?ids=${chosen.map(o => o.id).join(",")}`}><Icon name="print" />Печат на описи</AdminLink>
      <button className="btn small ghost-dark" onClick={() => setSelected(new Set())}>Изчисти</button>
    </div>}
    {error && <Failed text={error} retry={reload} />}
    {!data ? !error && <Loading rows={6} /> : rows.length ? <>
      <table className="data orders-table">
        <thead><tr>
          <th className="check-col"><label className="check"><input type="checkbox" aria-label="Избери всички" checked={chosen.length === rows.length} onChange={e => setSelected(e.target.checked ? new Set(rows.map(o => o.id)) : new Set())} /></label></th>
          <th>Поръчка</th><th>Клиент</th><th>Получена</th><th>Доставка</th><th>Плащане</th><th>Статус</th><th className="num">Сума</th>
        </tr></thead>
        <tbody>{rows.map(o => { const late = orderLateness(o); return <tr key={o.id} className={`${o.status === "NEW" ? "unread" : ""} ${selected.has(o.id) ? "selected" : ""}`} onClick={e => { if (!(e.target as HTMLElement).closest(".check-col, a")) go(`/admin/orders/${o.id}`); }}>
          <td className="check-col"><label className="check"><input type="checkbox" aria-label={`Избери № ${o.number}`} checked={selected.has(o.id)} onChange={() => toggle(o.id)} /></label></td>
          <td className="ono"><AdminLink href={`/admin/orders/${o.id}`}>№ {o.number}</AdminLink></td>
          <td className="who"><b>{o.companyName ?? o.customerName}</b><small>{o.companyName ? o.customerName : o.email}</small></td>
          <td className="when"><time dateTime={o.createdAt} title={dateTime(o.createdAt)}>{ago(o.createdAt)}</time>{late && <small className="finding">{late}</small>}</td>
          <td className="ship">{deliveryLine(o)}<small>{o.carrier ? <>{L.carrier[o.carrier]}{o.trackingNumbers[0] && <> · <span className="mono">{o.trackingNumbers[0]}</span></>}</> : o.deliveryMethod === "PICKUP" ? (o.readyAt ? `готова ${ago(o.readyAt)}` : "бул. Илиянци 41") : o.address}</small></td>
          <td><PayPill o={o} /></td>
          <td><StatusPill o={o} /></td>
          <td className="num"><b className={o.status === "CANCELLED" ? "struck" : ""}>{eur(o.totalCents)}</b><small>{int(pieces(o))} бр.</small></td>
        </tr>; })}</tbody>
      </table>
      <p className="keys">Клавиши: <span className="kbd">/</span> търсене · <span className="kbd">N</span> следващата за действие · <span className="kbd">J</span><span className="kbd">K</span> следваща и предишна в поръчка · <span className="kbd">P</span> печат</p>
    </> : <div className="empty-box">{term ? `Няма поръчки за „${q.trim()}“.` : view[0] === "confirm" ? "Няма нови поръчки. Новите от сайта се появяват тук." : view[0] === "ship" ? "Няма потвърдени поръчки за изпращане." : view[0] === "open" ? "Няма отворени поръчки. Новите от сайта се появяват тук." : "Няма поръчки в този изглед."}</div>}
  </div>;
}
