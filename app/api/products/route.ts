import { NextResponse } from "next/server";
import { listCatalog } from "../../../lib/catalog";
import { parseCatalogQuery } from "../../../lib/catalog-query";
import { databaseDiagnostic, databaseConnectionDiagnostic } from "../../../lib/database-diagnostic";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  if (!process.env.DATABASE_URL) return NextResponse.json({ products: [], configured: false }, { status: 503 });
  const query = parseCatalogQuery(new URL(request.url).searchParams);
  if (!query) return NextResponse.json({ error: "Невалидни филтри." }, { status: 400 });
  try {
    const result = await listCatalog(query);
    return NextResponse.json({ ...result, page: query.page, limit: query.limit, configured: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const structure = databaseConnectionDiagnostic(process.env.DATABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_URL);
    const code = structure === "STRUCTURE_OK" ? databaseDiagnostic(error) : structure;
    console.error("catalog_database_failure", { code });
    const headers = process.env.VERCEL_ENV === "preview" ? { "X-Catalog-Diagnostic": code } : undefined;
    return NextResponse.json({ error: "Каталогът временно не е достъпен." }, { status: 503, headers });
  }
}
