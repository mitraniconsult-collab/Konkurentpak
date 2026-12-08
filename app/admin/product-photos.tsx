"use client";
import { useCallback, useEffect, useState } from "react";
import { coverMaxBytes, coverTypes, galleryMax } from "../../lib/product-media";
import { useAdmin } from "./_lib/admin";
import { AuthedImage, Icon } from "./_lib/ui";

type Photo = { id: string; v: string };
const fresh = () => Math.random().toString(36).slice(2);

// The cover first, then up to eight more. Uploads, reordering and removal save immediately; the server re-encodes every photo.
export function ProductPhotos({ id, name, coverKey }: { id: string; name: string; coverKey: string | null | undefined }) {
  const { api, token, toast, confirm } = useAdmin();
  const [cover, setCover] = useState(coverKey ? coverKey : ""), [images, setImages] = useState<Photo[] | null>(null);
  const [galleryOff, setGalleryOff] = useState(""), [busy, setBusy] = useState(""), [message, setMessage] = useState(""), [over, setOver] = useState(false);
  const load = useCallback(async () => {
    try { const d = await api<{ images: { id: string }[] }>(`/api/admin/catalog/${id}/images`); setImages(d.images.map(i => ({ id: i.id, v: i.id }))); setGalleryOff(""); }
    catch (e) { setImages([]); setGalleryOff(e instanceof Error ? e.message : "Допълнителните снимки не се заредиха."); }
  }, [api, id]);
  useEffect(() => { void load(); }, [load]);
  const total = (cover ? 1 : 0) + (images?.length ?? 0), room = (cover ? 0 : 1) + (galleryOff ? 0 : galleryMax - (images?.length ?? 0));

  async function upload(files: File[]) {
    if (busy || !images) return;
    const usable = files.filter(f => coverTypes.some(t => t === f.type) && f.size > 0 && f.size <= coverMaxBytes);
    const skipped = files.length - usable.length, queue = usable.slice(0, room), failed: string[] = [];
    let hasCover = !!cover;
    for (const [i, file] of queue.entries()) {
      setBusy(`Качване ${i + 1} от ${queue.length}…`);
      try {
        const response = await fetch(hasCover ? `/api/admin/catalog/${id}/images` : `/api/admin/catalog/${id}/image`, { method: hasCover ? "POST" : "PUT", body: file, headers: { Authorization: `Bearer ${token}`, "Content-Type": file.type } });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw Error(data.error || "Снимката не беше качена.");
        if (hasCover) setImages(list => [...(list ?? []), { id: data.id, v: data.id }]); else { setCover(fresh()); hasCover = true; }
      } catch (e) { failed.push(`${file.name}: ${e instanceof Error ? e.message : "грешка"}`); }
    }
    setBusy("");
    const notes = [skipped && `${skipped} ${skipped === 1 ? "файл не е" : "файла не са"} JPG, PNG или WebP до 2 MB`, usable.length > room && `${usable.length - room} не се побраха (най-много ${galleryMax + 1} снимки)`, ...failed].filter(Boolean);
    setMessage(notes.join(" · "));
    if (queue.length > failed.length) toast(queue.length - failed.length === 1 ? "Снимката е добавена" : `${queue.length - failed.length} снимки са добавени`);
  }
  async function patch(body: object, done: string) {
    setBusy("Запазване…");
    try { const d = await api<{ images: { id: string }[] }>(`/api/admin/catalog/${id}/images`, { method: "PATCH", body: JSON.stringify(body) }); setImages(d.images.map(i => ({ id: i.id, v: i.id }))); toast(done); return true; }
    catch (e) { setMessage(e instanceof Error ? e.message : "Промяната не е запазена."); return false; }
    finally { setBusy(""); }
  }
  const move = (i: number, d: number) => { if (!images) return; const ids = images.map(x => x.id); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; void patch({ order: ids }, "Подредбата е запазена"); };
  const makeCover = async (photo: Photo) => {
    if (await patch({ cover: photo.id }, "Основната снимка е сменена")) { setCover(fresh()); setImages(list => list?.map(x => x.id === photo.id ? { ...x, v: fresh() } : x) ?? null); }
  };
  const remove = (photo: Photo | "cover") => confirm({ title: "Да изтрия ли снимката?", text: photo === "cover" && images?.length ? "Следващата снимка ще стане основна." : "Снимката се изтрива окончателно.", ok: "Изтрий", danger: true, onOk: async () => {
    setBusy("Изтриване…");
    try {
      await api(photo === "cover" ? `/api/admin/catalog/${id}/image` : `/api/admin/catalog/${id}/images/${photo.id}`, { method: "DELETE" });
      if (photo === "cover") setCover(images?.length ? fresh() : "");
      await load(); toast("Снимката е изтрита");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Снимката не е изтрита."); }
    finally { setBusy(""); }
  } });

  const drop = { onDragOver: (e: React.DragEvent) => { e.preventDefault(); setOver(true); }, onDragLeave: () => setOver(false), onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); void upload([...e.dataTransfer.files]); } };
  return <div className={`photos ${over ? "over" : ""}`} {...drop}>
    <div className="photo-grid">
      {cover && <figure className="photo">
        <AuthedImage src={`/api/admin/catalog/${id}/image`} version={cover} className="photo-img" alt={name} eager />
        <figcaption><span className="tag">Основна</span><span className="push" /><button type="button" className="icon-btn" disabled={!!busy} onClick={() => remove("cover")} aria-label="Изтрий основната снимка" title="Изтрий"><Icon name="trash" /></button></figcaption>
      </figure>}
      {images?.map((photo, i) => <figure className="photo" key={photo.id}>
        <AuthedImage src={`/api/admin/catalog/${id}/images/${photo.id}`} version={photo.v} className="photo-img" alt={`${name}, снимка ${i + 2}`} eager />
        <figcaption>
          <button type="button" className="icon-btn" disabled={!!busy} onClick={() => void makeCover(photo)} aria-label={`Направи снимка ${i + 2} основна`} title="Направи основна"><Icon name="star" /></button>
          <button type="button" className="icon-btn" disabled={!!busy || i === 0} onClick={() => move(i, -1)} aria-label={`Премести снимка ${i + 2} наляво`} title="Наляво"><Icon name="left" /></button>
          <button type="button" className="icon-btn" disabled={!!busy || i === images.length - 1} onClick={() => move(i, 1)} aria-label={`Премести снимка ${i + 2} надясно`} title="Надясно"><Icon name="right" /></button>
          <span className="push" />
          <button type="button" className="icon-btn" disabled={!!busy} onClick={() => remove(photo)} aria-label={`Изтрий снимка ${i + 2}`} title="Изтрий"><Icon name="trash" /></button>
        </figcaption>
      </figure>)}
      {room > 0 && <label className={`photo add ${busy ? "busy" : ""}`}>
        <Icon name="plus" /><b>{busy || (total ? "Добави снимки" : "Качете снимки")}</b><span>{busy ? "" : "или ги пуснете тук"}</span>
        <input type="file" className="sr" multiple accept={coverTypes.join(",")} disabled={!!busy || !images} onChange={e => { const files = [...(e.target.files ?? [])]; e.target.value = ""; void upload(files); }} />
      </label>}
    </div>
    <p className="hint">{total} от {galleryMax + 1} · първата е основна в каталога. Виждат се публично само докато продуктът е активен.</p>
    {galleryOff && <p className="form-note">Допълнителните снимки още не са включени в базата данни ({galleryOff}). Основната снимка работи.</p>}
    {message && <p className="form-note" role="status">{message}</p>}
  </div>;
}
