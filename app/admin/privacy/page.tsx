"use client";
// Лични данни: GDPR export of enquiries and orders, and erasure of enquiries, by e-mail (administrators only).
import { useState } from "react";
import { useAdmin } from "../_lib/admin";
import { useTitle } from "../_lib/ui";

export default function Privacy() {
  useTitle("Лични данни");
  const { api, role, toast, confirm } = useAdmin();
  const [email, setEmail] = useState(""), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  async function run(action: "export" | "erase") {
    if (busy || !valid) return;
    setBusy(true); setMessage("");
    try {
      const data = await api<{ quotes?: unknown[]; orders?: unknown[]; erased?: number; ordersKept?: number }>("/api/admin/privacy", { method: "POST", body: JSON.stringify({ email: email.trim(), action, confirm: action === "erase" ? "ERASE" : undefined }) });
      if (action === "export") {
        const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })), link = document.createElement("a");
        link.href = url; link.download = "personal-data-export.json"; link.click(); URL.revokeObjectURL(url);
        setMessage(`Изтеглен е файл с ${data.quotes?.length ?? 0} запитвания и ${data.orders?.length ?? 0} поръчки.`);
      } else { setMessage(`Личните данни са заличени в ${data.erased ?? 0} запитвания.${data.ordersKept ? ` ${data.ordersKept} поръчки с този имейл са запазени: те са документи по продажба.` : ""}`); toast("Данните са заличени"); }
    } catch (e) { setMessage(e instanceof Error ? e.message : "Действието не е изпълнено."); }
    finally { setBusy(false); }
  }
  if (role !== "admin") return <div className="view"><div className="title-row"><div><h1>Лични данни</h1><p>Необходими са администраторски права.</p></div></div></div>;
  return <div className="view">
    <div className="title-row"><div><h1>Лични данни</h1><p>Искания по GDPR. Използвайте ги след проверка на самоличността и основанието на искането.</p></div></div>
    <div className="narrow">
      <div className="field mb"><label htmlFor="pd-email">Имейл на заявителя</label><input id="pd-email" className="input" type="email" maxLength={254} value={email} onChange={e => { setEmail(e.target.value); setMessage(""); }} /><span className="hint">Обхватът е запитванията и поръчките с този имейл. Анонимните настройки за бисквитки не са свързани с имейл.</span></div>
      <div className="grid g-1-1">
        <section className="card"><div className="card-head"><h2>Експорт</h2></div><div className="card-body form-grid">
          <p className="muted m0">Изтегля всички запитвания и поръчки с този имейл като JSON файл, който да изпратите на заявителя.</p>
          <button className="btn" disabled={busy || !valid} onClick={() => void run("export")}>Изтегли данните</button>
        </div></section>
        <section className="card"><div className="card-head"><h2>Заличаване</h2></div><div className="card-body form-grid">
          <p className="muted m0">Премахва име, имейл, телефон, фирма, материал и бележки. Размерите и количествата остават за статистиката. Поръчките не се променят, защото са документи по продажба. Не може да се отмени.</p>
          <button className="btn danger-outline" disabled={busy || !valid} onClick={() => confirm({ title: "Да изтрия ли личните данни?", text: `Всички запитвания от ${email.trim()} ще загубят името, имейла, телефона, фирмата и бележките си. Действието не може да се отмени.`, ok: "Заличи", danger: true, onOk: () => void run("erase") })}>Заличи личните данни…</button>
        </div></section>
      </div>
      {message && <p className="form-note mt" role="status">{message}</p>}
    </div>
  </div>;
}
