"use client";
// The homepage's moving parts: product filters, the quote form, the flute animation and the scroll effects.
import { useEffect, useRef, useState } from "react";
import { homeCopy } from "./copy";
import { homeCats, type HomeCat, type HomeRange } from "./ranges";
type Locale = "bg" | "en";
type QuoteProduct = { sku: string; name: string } | null;
const openQuote = (product: QuoteProduct) => dispatchEvent(new CustomEvent("kp-quote", { detail: product }));

// Category and sort live in the address (?cat=slotted&sort=name), so a filtered view can be shared; the server renders the same view.
export function ProductGrid({ locale, ranges, initialCats, initialSort }: { locale: Locale; ranges: HomeRange[]; initialCats: HomeCat[]; initialSort: "pop" | "name" }) {
  const t = homeCopy[locale];
  const [cats, setCats] = useState<HomeCat[]>(initialCats), [sort, setSort] = useState(initialSort), [open, setOpen] = useState(false), first = useRef(true);
  const list = ranges.filter(r => !cats.length || cats.includes(r.cat)).sort((a, b) => sort === "name" ? a.name.localeCompare(b.name, locale) : 0);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const u = new URLSearchParams(location.search); u.delete("cat"); cats.forEach(c => u.append("cat", c));
    if (sort === "name") u.set("sort", "name"); else u.delete("sort");
    const query = u.toString();
    history.replaceState(null, "", `${location.pathname}${query ? `?${query}` : ""}${location.hash}`);
  }, [cats, sort]);
  const toggle = (c: HomeCat) => setCats(list => list.includes(c) ? list.filter(x => x !== c) : [...list, c]);
  const only = (c: HomeCat) => (e: React.MouseEvent) => { e.preventDefault(); setCats([c]); document.getElementById("grid")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  const photos: Record<HomeCat, string> = { slotted: "/img/CRW_1192.jpg", diecut: "/img/CRW_1233.jpg", laminated: "/img/CRW_1376.jpg", custom: "/img/CRW_1398.jpg" };
  return <>
    <nav className="t-label pb-4" aria-label="Breadcrumb" style={{ color: "var(--mid)" }}><a href="#hero">{t.crumbHome}</a> / <span>{t.shopTitle}</span>{cats.length === 1 && <span> / {t.cats[cats[0]]}</span>}</nav>
    <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
      <h2 className="h-sec">{t.shopTitle}</h2>
      <div className="flex items-center gap-3 flex-wrap">
        <button className="btn btn--ghost filters__toggle" type="button" aria-controls="filters" aria-expanded={open} onClick={() => setOpen(o => !o)}>{t.filters}</button>
        <label className="flex items-center gap-3"><span className="t-label">{t.sort}</span>
          <select className="sel" style={{ width: "auto" }} value={sort} onChange={e => setSort(e.target.value === "name" ? "name" : "pop")}><option value="pop">{t.sortPop}</option><option value="name">{t.sortName}</option></select>
        </label>
      </div>
    </div>
    <div className="grid gap-5 grid-cols-2 lg:grid-cols-4 mb-12">
      {homeCats.map(c => <a key={c} href={`?cat=${c}#grid`} className="cat rv block" aria-current={cats.length === 1 && cats[0] === c ? "true" : undefined} onClick={only(c)}>
        <div className="ph"><img src={photos[c]} alt="" loading="lazy" /></div>
        <div className="flex justify-between items-center pt-3"><h2 className="t-name">{t.cats[c]}</h2><span className="arrow" aria-hidden="true">→</span></div>
      </a>)}
    </div>
    <div className="shop">
      <form className={`filters ${open ? "open" : ""}`} id="filters" aria-label={t.filters} onSubmit={e => e.preventDefault()}>
        <fieldset><legend className="t-label">{t.fCat}</legend>
          {homeCats.map(c => <label className="chk" key={c}><input type="checkbox" checked={cats.includes(c)} onChange={() => toggle(c)} /><span>{t.cats[c]}</span><small className="num">{ranges.filter(r => r.cat === c).length}</small></label>)}
        </fieldset>
        <button className="btn btn--ghost" type="button" onClick={() => setCats([])}>{t.reset}</button>
      </form>
      <div>
        <p className="t-label pb-5" style={{ color: "var(--mid)" }} aria-live="polite">{t.count(list.length)}</p>
        <div className="grid-products" id="grid">{list.map(r => <article className="card" key={r.slug}>
          <div className="ph">
            <img src={r.image} alt={r.name} loading="lazy" />
            <a className="ph-link" href={`/${locale}/products/${r.slug}`} tabIndex={-1} aria-hidden="true" />
            <div className="card__badges"><span className="t-label">{t.made}</span></div>
            <button className="card__add" type="button" data-quote={r.sku} onClick={() => openQuote({ sku: r.sku, name: r.name })}>{t.quote}</button>
          </div>
          <h3 className="t-name pt-3"><a className="card__open" href={`/${locale}/products/${r.slug}`}>{r.name}</a></h3>
          <p className="t-label pt-1" style={{ color: "var(--mid)" }}>{t.cats[r.cat]}</p>
          <p className="t-name num pt-2" style={{ color: "var(--ink)" }}>{t.onRequest}</p>
        </article>)}</div>
        {!list.length && <div className="empty"><p className="t-name">{t.noResults}</p></div>}
      </div>
    </div>
  </>;
}

export function QuoteButton({ children, className = "btn" }: { children: React.ReactNode; className?: string }) {
  return <button className={className} type="button" data-quote="" onClick={() => openQuote(null)}>{children}</button>;
}

// The enquiry form. Opened by any quote button, or by ?quote=<product slug> from a product page.
export function QuoteDialog({ locale }: { locale: Locale }) {
  const t = homeCopy[locale], dialog = useRef<HTMLDialogElement>(null), form = useRef<HTMLFormElement>(null), pending = useRef(false);
  const [product, setProduct] = useState<QuoteProduct>(null), [result, setResult] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => {
    const open = (e: Event) => {
      // Keep an enquiry that is on its way tied to the same form and product.
      if (!pending.current) { setProduct((e as CustomEvent<QuoteProduct>).detail ?? null); setResult(""); form.current?.reset(); }
      dialog.current?.showModal();
    };
    addEventListener("kp-quote", open); return () => removeEventListener("kp-quote", open);
  }, []);
  useEffect(() => {
    // Product pages link here with an active product's slug, never an arbitrary fragment.
    const slug = new URLSearchParams(location.search).get("quote");
    if (!slug || !/^[a-z0-9][a-z0-9-]{0,119}$/.test(slug)) return;
    fetch(`/api/products/${encodeURIComponent(slug)}`).then(r => r.ok ? r.json() : null).then(data => {
      const p = data?.product; if (!p || dialog.current?.open) return;
      setProduct({ sku: p.sku, name: locale === "en" ? p.nameEn || p.nameBg : p.nameBg }); dialog.current?.showModal();
    }).catch(() => { /* the general enquiry form stays available from the page */ });
  }, [locale]);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget;
    if (pending.current || !f.reportValidity()) return;
    pending.current = true; setBusy(true); setResult("");
    const d = new FormData(f), controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch("/api/quotes", { method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal, body: JSON.stringify({
        customerName: d.get("customerName"), email: d.get("email"), website: d.get("website"),
        lengthMm: Number(d.get("lengthMm")), widthMm: Number(d.get("widthMm")), heightMm: Number(d.get("heightMm")), quantity: Number(d.get("quantity")),
        notes: [product ? `Product: ${product.sku}` : "", String(d.get("notes") ?? "")].filter(Boolean).join("\n"),
      }) });
      const data = await response.json();
      if (response.status !== 201 || data.ok !== true || typeof data.reference !== "string" || !data.reference) throw Error("not-saved");
      dispatchEvent(new CustomEvent("kp-quote-success"));
      setResult(`${t.qSent} ${data.reference}`); f.reset(); // keep the visitor's input on every failure, clear it only after a confirmed save
    } catch { setResult(t.qFailed); }
    finally { clearTimeout(timeout); pending.current = false; setBusy(false); }
  }
  return <dialog ref={dialog} className="dlg" aria-labelledby="qH" onClick={e => { if (e.target === dialog.current) dialog.current?.close(); }}>
    <div className="dlg__head"><h2 className="h-dlg" id="qH">{t.quoteTitle}</h2><button className="x" type="button" aria-label={t.close} onClick={() => dialog.current?.close()}>✕</button></div>
    <form ref={form} method="post" className="grid gap-4 p-6" onSubmit={submit} aria-busy={busy || undefined}>
      <p className="t-body">{t.quoteFor(product ? product.name : t.quoteGeneric)}</p>
      <label className="field"><span className="t-label">{t.name}</span><input className="inp" name="customerName" required minLength={2} maxLength={120} autoComplete="name" /></label>
      <label hidden aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <div className="quote-dimensions grid grid-cols-3 gap-3">
        <label className="field"><span className="t-label">{t.len}</span><input className="inp" type="number" name="lengthMm" min={1} max={10000} step={1} required placeholder="mm" /></label>
        <label className="field"><span className="t-label">{t.wid}</span><input className="inp" type="number" name="widthMm" min={1} max={10000} step={1} required placeholder="mm" /></label>
        <label className="field"><span className="t-label">{t.hei}</span><input className="inp" type="number" name="heightMm" min={1} max={10000} step={1} required placeholder="mm" /></label>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="field"><span className="t-label">{t.qtyL}</span><input className="inp" type="number" name="quantity" min={1} max={1000000} step={1} required /></label>
        <label className="field"><span className="t-label">{t.email}</span><input className="inp" type="email" name="email" maxLength={254} required autoComplete="email" /></label>
      </div>
      <label className="field"><span className="t-label">{t.notes}</span><textarea className="inp" name="notes" maxLength={2000} rows={3} /></label>
      <button className="btn" type="submit" disabled={busy}>{busy ? t.sending : t.send}</button>
      {result && <p className="note" role="status">{result}</p>}
    </form>
  </dialog>;
}

// The corrugated flute in profile, drawn only while it is on screen.
export function FluteCanvas({ label }: { label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = canvas.current, cx = cv?.getContext("2d"); if (!cv || !cx) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let running = false, t0 = 0;
    const frame = (tm: number) => {
      if (!running) return;
      const r = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
      if (cv.width !== W * r) { cv.width = W * r; cv.height = H * r; }
      cx.setTransform(r, 0, 0, r, 0, 0); cx.clearRect(0, 0, W, H);
      const shift = reduce ? 0 : (tm - t0) * 0.04, len = W / 3.2, amp = H * .16, mid = H * .5;
      cx.fillStyle = "#c99a5b"; cx.fillRect(0, mid - amp - 10, W, 9); cx.fillRect(0, mid + amp + 1, W, 9);
      cx.strokeStyle = "#b07e48"; cx.lineWidth = Math.max(5, H * .03); cx.beginPath();
      for (let x = -10; x <= W + 10; x += 3) { const y = mid + Math.sin((x + shift) / len * Math.PI * 2) * amp; if (x < -9) cx.moveTo(x, y); else cx.lineTo(x, y); }
      cx.stroke(); requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !running) { running = true; t0 = performance.now(); requestAnimationFrame(frame); } else if (!e.isIntersecting) running = false; });
    io.observe(cv); return () => { running = false; io.disconnect(); };
  }, []);
  return <canvas ref={canvas} role="img" aria-label={label} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
}

// Reveal on scroll (70 ms apart), the counters, the scroll progress line, hero depth and the promo photo's drift.
export function HomeMotion() {
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, $ = (s: string) => document.querySelector<HTMLElement>(s);
    const observers: IntersectionObserver[] = [];
    if (!reduce) {
      const rvs = [...document.querySelectorAll<HTMLElement>(".rv")];
      rvs.forEach(el => { if (el.getBoundingClientRect().top > innerHeight) el.classList.add("wait"); }); // only below the fold, so the first frame is complete
      const io = new IntersectionObserver(es => es.filter(e => e.isIntersecting).forEach((e, i) => { (e.target as HTMLElement).style.transitionDelay = `${i * 70}ms`; e.target.classList.remove("wait"); io.unobserve(e.target); }), { rootMargin: "0px 0px -8% 0px" });
      rvs.forEach(el => io.observe(el)); observers.push(io);
    }
    const counters = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("go"); counters.unobserve(e.target); } }), { threshold: .6 });
    document.querySelectorAll(".count").forEach(c => counters.observe(c)); observers.push(counters);
    const prog = $("#progress"), word = $("#heroWord"), box = $("#heroBox"), season = $("#seasonImg > img");
    let ticking = false;
    const onScroll = () => {
      ticking = false;
      const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
      prog?.style.setProperty("--sp", max > 0 ? (y / max).toFixed(4) : "0");
      if (reduce) return;
      if (y < innerHeight * 1.5) { if (word) word.style.transform = `translate3d(0,${y * .1}px,0)`; if (box) box.style.transform = `translate3d(0,${y * .45}px,0)`; }
      const r = season?.parentElement?.getBoundingClientRect();
      if (season && r && r.bottom > 0 && r.top < innerHeight) season.style.setProperty("--dy", `${((r.top + r.height / 2 - innerHeight / 2) * -0.12).toFixed(1)}px`);
    };
    const scroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
    addEventListener("scroll", scroll, { passive: true }); addEventListener("resize", onScroll); onScroll();
    return () => { removeEventListener("scroll", scroll); removeEventListener("resize", onScroll); observers.forEach(o => o.disconnect()); };
  }, []);
  return null;
}
