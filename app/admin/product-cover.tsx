"use client";
import { useEffect, useState } from "react";
import { coverMaxBytes, coverTypes } from "../../lib/product-media";
import { useAdmin } from "./_lib/admin";
import { Icon } from "./_lib/ui";

// The product photo uploads as soon as it is chosen or dropped; the server converts it to WebP.
export function ProductCover({ id, hasCover, name }: { id: string; hasCover: boolean; name: string }) {
  const { token, toast } = useAdmin();
  const [present, setPresent] = useState(hasCover), [revision, setRevision] = useState(0), [image, setImage] = useState(""), [busy, setBusy] = useState(false), [status, setStatus] = useState(""), [over, setOver] = useState(false);
  const endpoint = `/api/admin/catalog/${id}/image`;
  useEffect(() => {
    if (!present) return;
    const controller = new AbortController(); let objectUrl = "";
    fetch(endpoint, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal, cache: "no-store" })
      .then(async r => { if (!r.ok) return; const blob = await r.blob(); if (controller.signal.aborted) return; objectUrl = URL.createObjectURL(blob); setImage(objectUrl); }).catch(() => {});
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [endpoint, present, revision, token]);
  async function upload(file: File) {
    if (busy) return;
    if (!coverTypes.some(type => type === file.type) || !file.size || file.size > coverMaxBytes) { setStatus("Изберете JPG, PNG или WebP до 2 MB."); return; }
    setBusy(true); setStatus("Качване…");
    try {
      const response = await fetch(endpoint, { method: "PUT", body: file, headers: { Authorization: `Bearer ${token}`, "Content-Type": file.type } });
      const data = await response.json();
      if (!response.ok || !data.saved) throw new Error(data.error || "Снимката не беше качена.");
      setImage(""); setPresent(true); setRevision(n => n + 1); setStatus(""); toast("Снимката е запазена");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Качването е неуспешно."); }
    finally { setBusy(false); }
  }
  const picker = <input type="file" className="sr" accept={coverTypes.join(",")} disabled={busy} onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void upload(file); }} />;
  const drop = { onDragOver: (e: React.DragEvent) => { e.preventDefault(); setOver(true); }, onDragLeave: () => setOver(false), onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); const file = e.dataTransfer.files[0]; if (file) void upload(file); } };
  return <>
    {present
      ? <div className={`cover ${over ? "over" : ""}`} {...drop}>{image ? <img src={image} alt={name} /> : <span className="cover-wait">Зареждане…</span>}<label className="btn small replace">{busy ? "Качване…" : "Смени"}{picker}</label></div>
      : <label className={`drop ${over ? "over" : ""}`} {...drop}><Icon name="image" /><b>{busy ? "Качване…" : "Пуснете снимка тук"}</b><span>или изберете файл</span>{picker}</label>}
    <p className="hint">Вижда се публично само докато продуктът е активен.</p>
    {status && <p className="form-note" role="status">{status}</p>}
  </>;
}
