"use client";
// Профил: who is signed in, and setting a password (after an invitation or a recovery link).
import { useState } from "react";
import { useAdmin } from "../_lib/admin";
import { roleLabel } from "../_lib/model";
import { useTitle } from "../_lib/ui";

export default function Profile() {
  useTitle("Профил");
  const { client, email, role, recovering, setRecovering, toast, sound, setSound } = useAdmin();
  const [next, setNext] = useState(""), [again, setAgain] = useState(""), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!client || busy) return;
    if (next.length < 12 || next !== again) { setMessage("Използвайте поне 12 символа и повторете същата парола."); return; }
    setBusy(true); setMessage("");
    try {
      const { error } = await client.auth.updateUser({ password: next });
      if (error) setMessage("Паролата не е запазена. Влезте отново чрез актуалната покана или линк и опитайте пак.");
      else { setNext(""); setAgain(""); setRecovering(false); toast("Паролата е запазена"); setMessage("Паролата е запазена. Влизайте с имейла и новата парола."); }
    } catch { setMessage("Няма потвърждение за промяната. Проверете връзката си."); }
    finally { setBusy(false); }
  }
  return <div className="view">
    <div className="title-row"><div><h1>Профил</h1><p>{email} · {roleLabel(role)}</p></div></div>
    <div className="grid g-1-1 narrow-wide">
      <section className="card"><div className="card-head"><h2>{recovering ? "Задайте нова парола" : "Смяна на паролата"}</h2></div><div className="card-body">
        {recovering && <p className="notice mb">Отворихте линк за нова парола. Задайте я сега, за да влизате с нея занапред.</p>}
        <form className="form-grid" onSubmit={save}>
          <div className="field"><label htmlFor="pw1">Нова парола</label><input id="pw1" className="input" type="password" autoComplete="new-password" required minLength={12} value={next} onChange={e => setNext(e.target.value)} /><span className="hint">Поне 12 символа. Паролата отива само към системата за вход.</span></div>
          <div className="field"><label htmlFor="pw2">Повторете паролата</label><input id="pw2" className="input" type="password" autoComplete="new-password" required minLength={12} value={again} onChange={e => setAgain(e.target.value)} /></div>
          <button className="btn primary" disabled={busy}>{busy ? "Запазване…" : "Запази паролата"}</button>
          {message && <p className="form-note" role="status">{message}</p>}
        </form>
      </div></section>
      <section className="card"><div className="card-head"><h2>Известия</h2></div><div className="card-body form-grid">
        <label className="check"><input type="checkbox" checked={sound} onChange={e => setSound(e.target.checked)} />Звук при ново съобщение в чата</label>
        <p className="muted m0">Броят на чакащите запитвания и разговори се вижда в менюто и в заглавието на раздела в браузъра. Звукът работи, докато администрацията е отворена; браузърите заглушават скритите раздели.</p>
      </div></section>
    </div>
  </div>;
}
