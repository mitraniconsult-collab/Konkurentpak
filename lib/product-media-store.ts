import { createClient } from "@supabase/supabase-js";
import { coverTypes } from "./product-media";

export function coverBucket() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_PRODUCT_MEDIA_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  }).storage.from("product-covers");
}

export async function coverResponse(key: string) {
  const bucket = coverBucket();
  if (!bucket) return new Response(null, { status: 503, headers: { "Cache-Control":"no-store" } });
  const {data, error} = await bucket.download(key);
  if (error || !data || !coverTypes.some(type => type === data.type)) {
    return new Response(null, { status: 404, headers: { "Cache-Control":"no-store" } });
  }
  return new Response(data, { headers: {
    "Content-Type":data.type, "X-Content-Type-Options":"nosniff", "Cache-Control":"no-store"
  } });
}
