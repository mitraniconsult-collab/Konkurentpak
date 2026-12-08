"use client";
// Статистика: consented visits only, on one page, in plain words.
import { useEffect, useState } from "react";
import { useAdmin } from "../_lib/admin";
import { useData } from "../_lib/data";
import { int, type Stats } from "../_lib/model";
import { BarList, Failed, LineChart, Loading, useTitle } from "../_lib/ui";

const LABELS: Record<string, [string, string]> = {
  pageview: ["Преглеждания", "Отворени страници"], click: ["Кликвания", "Записват се само като клетка от мрежа 10 × 10"],
  quote_open: ["Отворени форми за запитване", "Посетителят е отворил формата"], quote_sent: ["Изпратени запитвания", "Запитването е получено"], chat_open: ["Отворен чат", "Посетителят е отворил чата"],
};

export default function Analytics() {
  useTitle("Статистика");
  const { api } = useAdmin();
  const [days, setDays] = useState("30"), [path, setPath] = useState("/"), [picked, setPicked] = useState(false);
  const { data, error, reload } = useData(() => api<Stats>(`/api/admin/analytics?days=${days}&path=${encodeURIComponent(path)}`), [api, days, path]);
  const count = (t: string) => data?.types.find(x => x.type === t)?._count._all ?? 0;
  const max = Math.max(1, ...(data?.heatmap.map(c => c._count._all) ?? []));
  // until someone picks a page, show clicks for the most visited one
  useEffect(() => { const top = data?.pages[0]?.path; if (!picked && top && top !== path) setPath(top); }, [data, picked, path]);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Sofia" }).format(new Date());
  const fullDays = data?.daily.filter(d => d.day !== today) ?? [], todayViews = data?.daily.find(d => d.day === today)?.views ?? 0;
  return <div className="view">
    <div className="title-row">
      <div><h1>Статистика</h1><p>Само посещения със съгласие за анализ. Без имена, имейли, въведен текст или записи на екрана; администрацията не се брои.</p></div>
      <div className="actions"><div className="seg" role="group" aria-label="Период">{["7", "30", "90"].map(d => <button key={d} aria-pressed={days === d} onClick={() => setDays(d)}>{d} дни</button>)}</div></div>
    </div>
    {error && <Failed text={error} retry={reload} />}
    {!data ? !error && <Loading rows={6} /> : <>
      <div className="card mb"><div className="kpis">
        <div className="kpi"><div className="label">Сесии</div><div className="value num">{int(data.sessions)}</div><div className="delta">отделни посещения</div></div>
        {(["pageview", "quote_sent", "chat_open"] as const).map(t => <div className="kpi" key={t}><div className="label">{LABELS[t][0]}</div><div className="value num">{int(count(t))}</div><div className="delta">{LABELS[t][1]}</div></div>)}
      </div></div>
      <div className="grid g-2-1 mb">
        <section className="card"><div className="card-head"><h2>Преглеждания по дни</h2><div className="meta"><span>последните {days} дни</span><span>днес досега: <b className="num ink">{int(todayViews)}</b></span></div></div>
          <div className="card-body"><LineChart points={fullDays.map(d => ({ label: new Intl.DateTimeFormat("bg-BG", { day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(d.day)), value: d.views }))} height={272} /></div></section>
        <section className="card"><div className="card-head"><h2>Най-посещавани страници</h2></div>
          <div className="card-body">{data.pages.length ? <BarList rows={data.pages.slice(0, 8).map(p => ({ label: p.path, value: p._count._all }))} /> : <p className="empty-line">Още няма данни за периода.</p>}</div></section>
      </div>
      <section className="card"><div className="card-head"><h2>Къде кликват посетителите</h2><div className="meta">
        <select className="select small" aria-label="Страница" value={path} onChange={e => { setPicked(true); setPath(e.target.value); }}>{Array.from(new Set(["/", path, ...data.pages.map(p => p.path)])).map(v => <option key={v} value={v}>{v}</option>)}</select></div></div>
        <div className="card-body heat-wrap">
          <div className="heatmap" role="img" aria-label={`Кликвания по клетки на ${path}`}>{Array.from({ length: 100 }, (_, i) => { const n = data.heatmap.find(c => c.x === i % 10 && c.y === Math.floor(i / 10))?._count._all ?? 0; return <span key={i} title={`Ред ${Math.floor(i / 10) + 1}, колона ${i % 10 + 1}: ${n}`} style={{ background: n ? `rgba(36,82,83,${0.12 + 0.88 * n / max})` : "var(--raised)", color: n / max > 0.5 ? "#fff" : "var(--text)" }}>{n || ""}</span>; })}</div>
          <p className="muted small">{data.heatmap.length ? "" : <><b className="ink">Няма кликвания на тази страница за периода.</b><br /></>}Видимият екран е разделен на 10 × 10 клетки; числото е броят кликвания в клетката за избрания период. Размерите на екрана се обединяват. Това не е запис на сесия.</p>
        </div></section>
    </>}
  </div>;
}
