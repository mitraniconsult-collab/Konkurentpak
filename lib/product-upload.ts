import sharp from "sharp";
import { coverMaxBytes, coverStoredMaxBytes, sniffCover } from "./product-media";

type Upload = { ok: true; data: Uint8Array<ArrayBuffer> } | { ok: false; error: string; status: number };
// Reads one product photo from a request body, bounded while streaming, and re-encodes it as WebP without metadata.
export async function readProductPhoto(request: Request): Promise<Upload> {
  if (!request.body || Number(request.headers.get("content-length") || 0) > coverMaxBytes) return { ok: false, error: "Снимката трябва да е до 2 MB.", status: 413 };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > coverMaxBytes) { await reader.cancel(); return { ok: false, error: "Снимката трябва да е до 2 MB.", status: 413 }; }
      chunks.push(value);
    }
  } catch { return { ok: false, error: "Файлът не беше получен изцяло.", status: 400 }; }
  const bytes = Buffer.concat(chunks, length), type = sniffCover(bytes);
  if (!type || type !== request.headers.get("content-type")) return { ok: false, error: "Използвайте JPG, PNG или WebP.", status: 415 };
  try {
    const data = Uint8Array.from(await sharp(bytes, { failOn: "error", limitInputPixels: 20_000_000 })
      .autoOrient().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 }).toBuffer());
    if (data.length > coverStoredMaxBytes) return { ok: false, error: "Обработената снимка е твърде голяма.", status: 413 };
    return { ok: true, data };
  } catch { return { ok: false, error: "Файлът не е четима снимка или има прекалено големи размери.", status: 415 }; }
}
