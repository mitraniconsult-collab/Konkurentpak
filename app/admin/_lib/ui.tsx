"use client";
// Small building blocks shared by the admin screens.
import { useEffect, useRef, useState } from "react";
import { useAdmin } from "./admin";
import { int, productStatusLabel, quoteStatusLabel, type ProductStatus } from "./model";
import type { QuoteStatusValue } from "../../../lib/quote-status";
import { orderLabels, type OrderStatusValue } from "../../../lib/orders";

const ICONS = {
  home: "M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z",
  enquiry: "M2.5 4.5h11v8h-11z M2.5 4.5 8 9l5.5-4.5",
  chat: "M2.5 3.5h11v7.5H7l-3 2.5V11H2.5z",
  box: "M8 2 13.5 4.8v6.4L8 14 2.5 11.2V4.8z M2.5 4.8 8 7.6l5.5-2.8 M8 7.6V14",
  folder: "M2.5 4h4l1.5 1.5h5.5v7h-11z",
  page: "M4 2.5h5.5L12.5 5.5v8H4z M9.5 2.5v3h3 M6 8.5h4.5 M6 11h4.5",
  chart: "M2.5 13.5h11 M4.5 11V8 M7.5 11V5 M10.5 11V7.5",
  shield: "M8 2.5 13 4.5v3.5c0 3-2.2 5-5 6-2.8-1-5-3-5-6V4.5z",
  clock: "M8 2.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z M8 5v3.2l2 1.3",
  user: "M8 3a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z M3 13.5c.8-2.4 2.8-3.5 5-3.5s4.2 1.1 5 3.5",
  plus: "M8 3.5v9 M3.5 8h9",
  external: "M9 3h4v4 M13 3 7 9 M11 9.5V13H3V5h3.5",
  copy: "M5.5 5.5h7v7h-7z M3.5 10.5v-7h7",
  mail: "M2.5 4h11v8h-11z M2.5 4 8 8.5 13.5 4",
  image: "M2.5 3.5h11v9h-11z M2.5 10.5l3-3 2.5 2.5 2-2 3 3",
  close: "m4 4 8 8 M12 4l-8 8",
  send: "M2.5 8 13.5 3 10 13.5 7.5 9z M7.5 9 13.5 3",
  search: "M7 2.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z m3.5 8 3 3",
  bell: "M4 11V7a4 4 0 0 1 8 0v4l1 1.5H3L4 11Z M6.5 14h3",
  menu: "M2 4h12 M2 8h12 M2 12h12",
  up: "m5 10 3-3 3 3", down: "m5 6 3 3 3-3", back: "M10 3.5 5.5 8l4.5 4.5", left: "M10 3.5 5.5 8l4.5 4.5", right: "m6 3.5 4.5 4.5L6 12.5", star: "m8 2.5 1.7 3.6 3.8.5-2.8 2.6.7 3.8L8 11.2 4.6 13l.7-3.8L2.5 6.6l3.8-.5z", trash: "M3 4.5h10 M6.5 4.5V3h3v1.5 M4.5 4.5l.7 9h5.6l.7-9",
  cart: "M2 3h2l1.6 7.5h7L14 5H5 M6.5 13.2a.8.8 0 1 0 0-.1z M11.5 13.2a.8.8 0 1 0 0-.1z",
  check: "m3.5 8.5 3 3 6-7", print: "M4.5 6V2.5h7V6 M4.5 11h-2V6h11v5h-2 M4.5 9h7v4.5h-7z", more: "M3.5 8h.01 M8 8h.01 M12.5 8h.01",
  logout: "M6.5 3H3v10h3.5 M10 5.5 12.5 8 10 10.5 M12.5 8H6",
} as const;
export type IconName = keyof typeof ICONS;
export const Icon = ({ name, className = "" }: { name: IconName; className?: string }) =>
  <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>;

export const ProductPill = ({ status }: { status: ProductStatus }) => <span className={`pill ${status}`}>{productStatusLabel[status]}</span>;
export const OrderPill = ({ status }: { status: OrderStatusValue }) => <span className={`pill ${status}`}>{orderLabels.bg.status[status]}</span>;
export const QuotePill = ({ status }: { status: QuoteStatusValue }) => <span className={`pill ${status}`}>{quoteStatusLabel[status]}</span>;

// The page's own title, with the number of things waiting in front of it, as mail clients do.
export function useTitle(name: string) {
  const { counts } = useAdmin();
  useEffect(() => { const waiting = counts.quotes + counts.chats; document.title = `${waiting ? `(${waiting}) ` : ""}${name} · Админ · Конкурент Пак`; }, [name, counts.quotes, counts.chats]);
}

// A box drawn to scale in the logo's isometric style; `scale` (px per mm) keeps several boxes comparable, `a4` adds a sheet for size.
export function BoxFigure({ l, w, h, box = [76, 56], scale, a4 = false }: { l: number; w: number; h: number; box?: [number, number]; scale?: number; a4?: boolean }) {
  const c = Math.cos(Math.PI / 6), P = (x: number, y: number, z: number) => [(x - y) * c, (x + y) * 0.5 - z] as const;
  const t = Math.min(l, w) * 0.07, polys: { pts: (readonly [number, number])[]; fill: string; kind?: "a4" | "tape" }[] = [];
  if (a4) { const x0 = -(210 + 60); polys.push({ pts: [P(x0, w, 0), P(x0 + 210, w, 0), P(x0 + 210, w, 297), P(x0, w, 297)], fill: "#fff", kind: "a4" }); }
  polys.push({ pts: [P(l, 0, 0), P(l, w, 0), P(l, w, h), P(l, 0, h)], fill: "#1d4445" });
  polys.push({ pts: [P(0, w, 0), P(l, w, 0), P(l, w, h), P(0, w, h)], fill: "#245253" });
  polys.push({ pts: [P(0, 0, h), P(l, 0, h), P(l, w, h), P(0, w, h)], fill: "#2f6b6c" });
  polys.push({ pts: [P(0, w / 2 - t, h), P(l, w / 2 - t, h), P(l, w / 2 + t, h), P(0, w / 2 + t, h)], fill: "#4a8584", kind: "tape" });
  polys.push({ pts: [P(l, w / 2 - t, h), P(l, w / 2 + t, h), P(l, w / 2 + t, h * 0.72), P(l, w / 2 - t, h * 0.72)], fill: "#3a7473", kind: "tape" });
  const all = polys.flatMap(p => p.pts), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys), spanX = Math.max(...xs) - minX, spanY = Math.max(...ys) - minY, pad = 2;
  const s = scale ?? Math.min((box[0] - pad * 2) / spanX, (box[1] - pad * 2) / spanY);
  const W = spanX * s + pad * 2, H = spanY * s + pad * 2, at = ([x, y]: readonly [number, number]) => `${((x - minX) * s + pad).toFixed(1)},${((y - minY) * s + pad).toFixed(1)}`;
  const label = P(-(210 + 60) + 105, w, 140);
  return <svg width={Math.round(W)} height={Math.round(H)} viewBox={`0 0 ${W.toFixed(1)} ${H.toFixed(1)}`} role="img" aria-label={`Кутия ${int(l)} × ${int(w)} × ${int(h)} мм${a4 ? ", до лист A4" : ""}`}>
    {polys.map((p, i) => p.kind === "a4"
      ? <g key={i}><polygon points={p.pts.map(at).join(" ")} fill="#fff" stroke="#9aa6a4" strokeDasharray="3 3" /><text x={((label[0] - minX) * s + pad).toFixed(1)} y={((label[1] - minY) * s + pad).toFixed(1)} fontSize="11" fill="#66716f" textAnchor="middle">A4</text></g>
      : <polygon key={i} points={p.pts.map(at).join(" ")} fill={p.fill} stroke="#fff" strokeWidth={p.kind === "tape" ? 0 : 1.2} strokeLinejoin="round" />)}
  </svg>;
}
// px-per-mm that fits every box of a list into the same slot, so their sizes compare honestly
export const commonScale = (boxes: [number, number, number][], slot: [number, number]) =>
  Math.min(...boxes.map(([l, w, h]) => { const c = Math.cos(Math.PI / 6); return Math.min((slot[0] - 4) / ((l + w) * c), (slot[1] - 4) / ((l + w) * 0.5 + h)); }));

// One series over time: 2px line, 3–5 faint gridlines, round ticks above the maximum, no markers.
export function LineChart({ points, height = 220 }: { points: { label: string; value: number }[]; height?: number }) {
  const ref = useRef<HTMLDivElement>(null), [width, setWidth] = useState(640), [hover, setHover] = useState<number | null>(null);
  useEffect(() => { const el = ref.current; if (!el) return; const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width)); ro.observe(el); return () => ro.disconnect(); }, []);
  if (!points.length) return <div ref={ref} className="empty-chart" style={{ height }}>Все още няма посещения със съгласие за анализ в този период.</div>;
  const max = Math.max(1, ...points.map(p => p.value)), raw = max / 4, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(v => v >= raw) ?? 10 * mag;
  let top = Math.ceil(max / step) * step; if (top <= max) top += step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => +(i * step).toFixed(6));
  const left = 32, bottom = 22, plotW = Math.max(10, width - left - 8), plotH = height - bottom - 8;
  const x = (i: number) => left + (points.length === 1 ? plotW / 2 : (i * plotW) / (points.length - 1)), y = (v: number) => 8 + plotH - (v / top) * plotH;
  const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(plotW / 90))));
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join("");
  return <div ref={ref} className="line-chart" style={{ height, position: "relative" }}>
    <svg width={width} height={height} role="img" aria-label={`Посещения по дни: от ${points[0].label} до ${points.at(-1)!.label}, най-много ${int(max)} за ден`}
      onMouseMove={e => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.round(((e.clientX - r.left - left) / plotW) * (points.length - 1)); setHover(i >= 0 && i < points.length ? i : null); }} onMouseLeave={() => setHover(null)}>
      {ticks.map(t => <g key={t}><line x1={left} x2={left + plotW} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={t ? 1 : 1.5} /><text x={left - 8} y={y(t) + 4} textAnchor="end" className="tick">{int(t)}</text></g>)}
      {points.map((p, i) => i % every === 0 && <text key={i} x={x(i)} y={height - 4} textAnchor={i === 0 ? "start" : "middle"} className="tick">{p.label}</text>)}
      <path d={d} fill="none" stroke="var(--chart-1)" strokeWidth={2} strokeLinejoin="round" />
      {hover !== null && <g><line x1={x(hover)} x2={x(hover)} y1={8} y2={8 + plotH} stroke="var(--control)" strokeDasharray="3 3" /><circle cx={x(hover)} cy={y(points[hover].value)} r={4} fill="var(--chart-1)" /></g>}
    </svg>
    {hover !== null && <div className="chart-tip" style={{ left: Math.min(x(hover) + 10, width - 130), top: Math.max(0, y(points[hover].value) - 36) }}>{points[hover].label}: <b>{int(points[hover].value)}</b></div>}
  </div>;
}

// A ranked list: label and value, with a thin proportional bar under each label.
export const BarList = ({ rows }: { rows: { label: string; value: number }[] }) => {
  const max = Math.max(1, ...rows.map(r => r.value));
  return <ol className="bar-list">{rows.map((r, i) => <li key={r.label}><span className="label">{r.label}</span><span className="num">{int(r.value)}</span><span className="bar" style={{ width: `${(r.value / max) * 88}%`, background: i ? "var(--chart-muted)" : "var(--text)" }} /></li>)}</ol>;
};

// Product photos are private until a product is active, so the admin fetches them with the staff token.
const photoCache = new Map<string, string>();
export function AuthedImage({ src, version, className = "thumb", alt = "", eager = false }: { src: string; version?: string | null; className?: string; alt?: string; eager?: boolean }) {
  const { token } = useAdmin(), ref = useRef<HTMLSpanElement>(null), cacheKey = `${src}:${version}`;
  const [url, setUrl] = useState(photoCache.get(cacheKey) ?? "");
  useEffect(() => {
    setUrl(photoCache.get(cacheKey) ?? "");
    if (!version || photoCache.has(cacheKey) || !token) return;
    const el = ref.current, controller = new AbortController();
    const load = () => fetch(src, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: controller.signal })
      .then(r => r.ok ? r.blob() : null).then(b => { if (b) { const u = URL.createObjectURL(b); photoCache.set(cacheKey, u); setUrl(u); } }).catch(() => {});
    if (eager) { void load(); return () => controller.abort(); }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); void load(); } }, { rootMargin: "200px" });
    if (el) io.observe(el);
    return () => { io.disconnect(); controller.abort(); };
  }, [src, version, token, cacheKey, eager]);
  if (!version) return <span className={`${className} empty`} title="Няма снимка"><Icon name="image" /></span>;
  return <span ref={ref} className={className}>{url && <img src={url} alt={alt} />}</span>;
}
export const CoverImage = ({ id, version, className, alt }: { id: string; version?: string | null; className?: string; alt?: string }) =>
  <AuthedImage src={`/api/admin/catalog/${id}/image`} version={version} className={className} alt={alt} />;

export const Loading = ({ rows = 4 }: { rows?: number }) => <div className="loading" aria-busy="true" aria-label="Зареждане">{Array.from({ length: rows }, (_, i) => <span key={i} />)}</div>;
export const Failed = ({ text, retry }: { text: string; retry?: () => void }) => <div className="failed" role="alert"><span>{text}</span>{retry && <button className="link" onClick={retry}>Опитай пак</button>}</div>;
export const Empty = ({ children }: { children: React.ReactNode }) => <div className="empty">{children}</div>;
