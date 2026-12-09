"use client";
// Табло: who is waiting for an answer, what in the catalogue is unfinished, how the site is visited.
import { AdminLink, useAdmin } from "./_lib/admin";
import { describeAudit, useData } from "./_lib/data";
import { ago, eur, int, isLate, lateHours, orderNo, waited, weekStart, type AuditEvent, type ChatSummary, type ContentPage, type Order, type Product, type Quote, type Stats } from "./_lib/model";
import { orderLabels } from "../../lib/orders";
import { BarList, BoxFigure, commonScale, Failed, Icon, LineChart, Loading, QuotePill, useTitle } from "./_lib/ui";

const pageName = (path: string, products: Product[]) => ["/", "/bg"].includes(path) ? "Начална страница" : path === "/en" ? "Начална страница (EN)" : path.endsWith("/cart") ? "Количка" : path === "/bg/products" ? "Каталог" : path === "/en/products" ? "Каталог (EN)"
  : products.find(p => path.endsWith(`/products/${p.slug}`))?.nameBg ?? path;

export default function Overview() {
  useTitle("Табло");
  const { api, role, userId, email } = useAdmin();
  const { data, error, loading, reload } = useData(async () => {
    const [orders, quotes, chats, catalog, stats, pages, audit] = await Promise.all([
      api<{ orders: Order[] }>("/api/admin/orders").catch(() => ({ orders: [] as Order[] })), // until db/orders.sql is applied
      api<{ quotes: Quote[] }>("/api/admin/quotes"), api<{ conversations: ChatSummary[] }>("/api/admin/chat?status=OPEN"),
      api<{ products: Product[] }>("/api/admin/catalog"), api<Stats>("/api/admin/analytics?days=30&path=/"),
      api<{ pages: ContentPage[] }>("/api/admin/pages"), role === "admin" ? api<{ events: AuditEvent[] }>("/api/admin/audit") : Promise.resolve({ events: [] }),
    ]);
    return { orders: orders.orders, quotes: quotes.quotes, chats: chats.conversations, products: catalog.products, stats, pages: pages.pages, audit: audit.events };
  }, [api, role]);

  if (!data) return <div className="view"><div className="title-row"><div><h1>Табло</h1></div></div>{error ? <Failed text={error} retry={reload} /> : <Loading rows={6} />}</div>;
  const { orders, quotes, chats, products, stats, pages, audit } = data;
  const waiting = [
    ...orders.filter(o => o.status === "NEW").map(o => ({ kind: "order" as const, at: o.createdAt, o })),
    ...quotes.filter(q => q.status === "NEW").map(q => ({ kind: "quote" as const, at: q.createdAt, q })),
    ...chats.filter(c => c.needsReply).map(c => ({ kind: "chat" as const, at: c.updatedAt, c })),
  ].sort((a, b) => +new Date(a.at) - +new Date(b.at));
  const late = waiting.filter(w => isLate(w.at)).length, oldest = waiting[0];
  const thisWeek = weekStart(), lastWeek = new Date(+thisWeek - 7 * 864e5);
  const weekCount = quotes.filter(q => new Date(q.createdAt) >= thisWeek).length, lastWeekCount = quotes.filter(q => new Date(q.createdAt) >= lastWeek && new Date(q.createdAt) < thisWeek).length;
  const quoted = quotes.filter(q => q.status === "QUOTED");
  const recent = quotes.filter(q => q.status !== "NEW").sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  const views = stats.types.find(t => t.type === "pageview")?._count._all ?? 0;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Sofia" }).format(new Date());
  const fullDays = stats.daily.filter(d => d.day !== today), todayViews = stats.daily.find(d => d.day === today)?.views ?? 0;
  const live = products.filter(p => p.status !== "ARCHIVED");
  const todo = [
    { n: live.filter(p => p.status === "ACTIVE" && p.priceCents > 0 && p.stock === 0).length, t: "Без наличност", d: "Активни, но не могат да се поръчат", f: "nostock", signal: true },
    { n: live.filter(p => !p.coverImageKey).length, t: "Без снимка", d: "Показват се с празно място в каталога", f: "nophoto" },
    { n: live.filter(p => !p.nameEn).length, t: "Без име на английски", d: "Английската версия показва българското име", f: "noen" },
    { n: live.filter(p => p.status === "DRAFT").length, t: "Чернови", d: "Не се виждат в магазина", f: "DRAFT" },
    { n: live.filter(p => p.priceCents === 0).length, t: "Цена по запитване", d: "Клиентът изпраща запитване вместо поръчка", f: "onrequest" },
  ];
  const legal = pages.filter(p => p.legalReviewRequired).length;
  const scale = commonScale(waiting.flatMap(w => w.kind === "quote" ? [[w.q.lengthMm, w.q.widthMm, w.q.heightMm] as [number, number, number]] : []), [76, 56]);

  return <div className="view">
    <div className="title-row">
      <div><h1>Табло</h1><p>{waiting.length ? <>{waiting.length} {waiting.length === 1 ? "чака" : "чакат"} отговор от екипа{late > 0 && <> · <span className="finding">{late === 1 ? "едно чака" : `${late} чакат`} над {lateHours} ч</span></>}</> : "Никой не чака отговор. Добра работа."}</p></div>
      <div className="actions">
        <AdminLink className="btn" href="/admin/products/new"><Icon name="plus" />Нов продукт</AdminLink>
        {oldest && <AdminLink className="btn primary" href={oldest.kind === "order" ? `/admin/orders/${oldest.o.id}` : oldest.kind === "quote" ? `/admin/quotes/${oldest.q.id}` : `/admin/chat/${oldest.c.id}`}>Отговори на най-старото</AdminLink>}
      </div>
    </div>
    {error && <Failed text={`Последното обновяване не успя: ${error}`} retry={reload} />}
    <div className="card mb"><div className="kpis">
      <div className="kpi"><div className="label">Запитвания тази седмица</div><div className="value num">{weekCount}</div><div className="delta">{lastWeekCount} за цялата минала седмица</div></div>
      <div className="kpi"><div className="label">Изпратени оферти</div><div className="value num">{quoted.length}</div><div className="delta">чакат решение на клиента</div></div>
      <div className="kpi"><div className="label">Отворени разговори</div><div className="value num">{chats.length}</div><div className="delta">{chats.filter(c => c.needsReply).length} чакат отговор</div></div>
      <div className="kpi"><div className="label">Посещения, последните 30 дни</div><div className="value num">{int(views)}</div><div className="delta">само със съгласие за анализ</div></div>
    </div></div>

    <div className="grid g-2-1 mb stretch">
      <section className="card">
        <div className="card-head"><h2>Чакат отговор</h2><div className="meta">най-старите първи</div></div>
        <div className="card-body tight">{waiting.length ? waiting.slice(0, 6).map(w => w.kind === "order"
          ? <div className="queue-row" key={w.o.id}>
              <div className="box-slot"><span className="order-glyph num">{w.o.number}</span></div>
              <div className="who"><AdminLink className="row-link" href={`/admin/orders/${w.o.id}`}><b>{w.o.companyName || w.o.customerName}</b></AdminLink><small>Поръчка {orderNo(w.o)} · <span className="num">{eur(w.o.totalCents)}</span> · {orderLabels.bg.delivery[w.o.deliveryMethod]}</small></div>
              <div className={`wait ${isLate(w.at) ? "late" : ""}`}><b className="num">{waited(w.at)}</b>чака</div>
              <div className="act"><AdminLink className="btn small" href={`/admin/orders/${w.o.id}`}>Прегледай</AdminLink></div>
            </div>
          : w.kind === "quote"
          ? <div className="queue-row" key={w.q.id}>
              <div className="box-slot"><BoxFigure l={w.q.lengthMm} w={w.q.widthMm} h={w.q.heightMm} scale={scale} /></div>
              <div className="who"><AdminLink className="row-link" href={`/admin/quotes/${w.q.id}`}><b>{w.q.company || w.q.customerName}</b></AdminLink><small>Запитване · {int(w.q.lengthMm)} × {int(w.q.widthMm)} × {int(w.q.heightMm)} мм · <span className="num">{int(w.q.quantity)}</span> бр.</small></div>
              <div className={`wait ${isLate(w.at) ? "late" : ""}`}><b className="num">{waited(w.at)}</b>чака</div>
              <div className="act"><AdminLink className="btn small" href={`/admin/quotes/${w.q.id}`}>Отговори</AdminLink></div>
            </div>
          : <div className="queue-row" key={w.c.id}>
              <div className="box-slot"><span className="chat-glyph">{w.c.locale.toUpperCase()}</span></div>
              <div className="who"><AdminLink className="row-link" href={`/admin/chat/${w.c.id}`}><b>Посетител в чата</b></AdminLink><p>„{w.c.messages[0]?.body}“</p></div>
              <div className={`wait ${isLate(w.at) ? "late" : ""}`}><b className="num">{waited(w.at)}</b>чака</div>
              <div className="act"><AdminLink className="btn small" href={`/admin/chat/${w.c.id}`}>Отговори</AdminLink></div>
            </div>)
          : <p className="empty-line">Няма нови поръчки, запитвания и разговори без отговор. Новите се появяват тук автоматично.</p>}
          {waiting.length > 6 && <div className="card-foot"><AdminLink className="link" href="/admin/quotes">Още {waiting.length - 6}</AdminLink></div>}
          {waiting.length < 4 && recent.length > 0 && <>
            <h3 className="list-sub">Наскоро обработени</h3>
            {recent.slice(0, 5 - Math.max(1, waiting.length)).map(q => <AdminLink className="todo" key={q.id} href={`/admin/quotes/${q.id}`}><div><b>{q.company || q.customerName}</b><small>{int(q.lengthMm)} × {int(q.widthMm)} × {int(q.heightMm)} мм · <span className="num">{int(q.quantity)}</span> бр. · {ago(q.createdAt)}</small></div><QuotePill status={q.status} /></AdminLink>)}
          </>}
        </div>
      </section>
      <section className="card fill">
        <div className="card-head"><h2>Каталог за довършване</h2></div>
        <div className="card-body tight">
          {todo.map(t => <AdminLink className="todo" key={t.f} href={`/admin/products?f=${t.f}`}><div><b>{t.t}</b><small>{t.d}</small></div><span className={`n num ${t.signal && t.n ? "signal" : ""}`}>{t.n}</span></AdminLink>)}
          <AdminLink className="todo" href="/admin/pages"><div><b>Правни текстове</b><small>Чакат одобрение от юрист</small></div><span className="n num">{legal}</span></AdminLink>
          <div className="card-foot"><AdminLink className="link" href="/admin/products">Всички продукти</AdminLink></div>
        </div>
      </section>
    </div>

    <div className="grid g-2-1 mb stretch">
      <section className="card">
        <div className="card-head"><h2>Посещения на сайта</h2><div className="meta"><span>последните 30 дни</span><span>днес досега: <b className="num ink">{int(todayViews)}</b></span></div></div>
        <div className="card-body"><LineChart points={fullDays.map(d => ({ label: new Intl.DateTimeFormat("bg-BG", { day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(d.day)), value: d.views }))} /></div>
      </section>
      <section className="card fill">
        <div className="card-head"><h2>Най-гледани</h2><div className="meta">30 дни</div></div>
        <div className="card-body">{stats.pages.length ? <BarList rows={stats.pages.slice(0, 5).map(p => ({ label: pageName(p.path, products), value: p._count._all }))} /> : <p className="empty-line">Още няма данни.</p>}
          <div className="card-foot"><AdminLink className="link" href="/admin/analytics">Цялата статистика</AdminLink></div></div>
      </section>
    </div>

    <div className="grid g-2-1 stretch">
      <section className="card">
        <div className="card-head"><h2>{role === "admin" ? "Последни действия" : "Наскоро променени продукти"}</h2><div className="meta">{role === "admin" ? <AdminLink className="link" href="/admin/audit">История</AdminLink> : <AdminLink className="link" href="/admin/products">Продукти</AdminLink>}</div></div>
        <div className="card-body tight">{role === "admin"
          ? (audit.length ? audit.slice(0, 4).map(e => { const a = describeAudit(e, userId, { products, quotes, pages, orders }, email); return <div className="activity" key={e.id}><span className="avatar sm">{a.badge}</span><p><b>{a.who}</b> {a.what} <span className="muted">{a.target}</span></p><small>{ago(e.createdAt)}</small></div>; }) : <p className="empty-line">Още няма записани действия.</p>)
          : [...products].sort((a, b) => +new Date(b.updatedAt ?? 0) - +new Date(a.updatedAt ?? 0)).slice(0, 4).map(p => <AdminLink className="todo" key={p.id} href={`/admin/products/${p.id}`}><div><b>{p.nameBg}</b><small>{p.sku}</small></div><small>{p.updatedAt ? ago(p.updatedAt) : ""}</small></AdminLink>)}
        </div>
      </section>
      <section className="card fill">
        <div className="card-head"><h2>Оферти при клиента</h2><div className="meta"><AdminLink className="link" href="/admin/quotes">Всички</AdminLink></div></div>
        <div className="card-body tight">{quoted.length ? quoted.slice(0, 4).map(q => <AdminLink className="todo" key={q.id} href={`/admin/quotes/${q.id}`}><div><b>{q.company || q.customerName}</b><small><span className="num">{int(q.quantity)}</span> бр. · {q.lengthMm}×{q.widthMm}×{q.heightMm} мм</small></div><small>{ago(q.createdAt)}</small></AdminLink>)
          : <p className="empty-line">Няма изпратени оферти, които чакат отговор.</p>}</div>
      </section>
    </div>
    {loading && <span className="sr" role="status">Обновяване…</span>}
  </div>;
}
