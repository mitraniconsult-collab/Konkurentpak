"use client";
import { useEffect, useState } from "react";
import { useAdmin } from "./_lib/admin";
import { Icon } from "./_lib/ui";

type Choice = { id: string; nameBg: string; sku: string; status: string };
// Up to four hand-picked related products, in order. The product page saves them with the rest of the form.
export function ProductRelations({ id, ids, onLoad, onChange }: { id: string; ids: string[] | null; onLoad: (ids: string[]) => void; onChange: (ids: string[]) => void }) {
  const { api } = useAdmin();
  const [choices, setChoices] = useState<Record<string, Choice>>({}), [candidates, setCandidates] = useState<Choice[]>([]), [q, setQ] = useState(""), [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await api<{ ids: string[]; selected: Choice[]; candidates: Choice[] }>(`/api/admin/catalog/${id}/related?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        if (ids === null) onLoad(data.ids);
        setCandidates(data.candidates); setError("");
        setChoices(current => ({ ...current, ...Object.fromEntries([...data.selected, ...data.candidates].map(p => [p.id, p])) }));
      } catch (e) { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Предложенията не се заредиха."); }
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [id, q, api]);
  if (ids === null) return <p className="muted">{error || "Зареждане…"}</p>;
  const move = (i: number, d: number) => { const next = [...ids]; [next[i], next[i + d]] = [next[i + d], next[i]]; onChange(next); };
  const toggle = (value: string) => onChange(ids.includes(value) ? ids.filter(x => x !== value) : ids.length < 4 ? [...ids, value] : ids);
  const open = candidates.filter(c => !ids.includes(c.id));
  return <div className="related">
    {ids.map((value, i) => <div className="rel" key={value}>
      <span className="rel-pos num">{i + 1}</span>
      <div className="min0"><b>{choices[value]?.nameBg ?? value}</b><small>{choices[value]?.sku}{choices[value] && choices[value].status !== "ACTIVE" && <span className="missing"> · неактивен, махнете го</span>}</small></div>
      <button type="button" className="icon-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Нагоре: ${choices[value]?.nameBg ?? value}`}><Icon name="up" /></button>
      <button type="button" className="icon-btn" disabled={i === ids.length - 1} onClick={() => move(i, 1)} aria-label={`Надолу: ${choices[value]?.nameBg ?? value}`}><Icon name="down" /></button>
      <button type="button" className="icon-btn" onClick={() => toggle(value)} aria-label={`Махни ${choices[value]?.nameBg ?? value}`}><Icon name="close" /></button>
    </div>)}
    {ids.length < 4 && <>
      <input className="input small" value={q} maxLength={100} onChange={e => setQ(e.target.value)} placeholder="Добавете продукт по име или SKU" aria-label="Търсене на свързан продукт" />
      {q.trim() !== "" && <div className="pick-list">{open.length ? open.slice(0, 8).map(c => <button type="button" key={c.id} onClick={() => { toggle(c.id); setQ(""); }}><Icon name="plus" />{c.nameBg}<small>{c.sku}</small></button>) : <p className="muted">Няма активни продукти по това търсене.</p>}</div>}
    </>}
    <p className="hint">Показват се първи, в този ред. Свободните места се допълват автоматично от същата категория.</p>
    {error && <p className="form-note" role="status">{error}</p>}
  </div>;
}
