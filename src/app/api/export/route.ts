import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { guardApi, json } from "@/lib/security/api";
import { EXPORT_DATASETS, toCsv, type ExportDataset } from "@/lib/export";

/** Exportação dos dados do próprio utilizador (RLS garante que só sai o que lhe pertence). */
export async function GET(request: Request) {
  const guard = await guardApi(request, { mutating: false });
  if (guard instanceof Response) return guard;

  const params = new URL(request.url).searchParams;
  const format = params.get("formato") ?? "json";
  const supabase = await createClient();
  const stamp = new Date().toISOString().slice(0, 10);

  async function fetchAll(dataset: ExportDataset) {
    const { table, columns } = EXPORT_DATASETS[dataset];
    const rows: Record<string, unknown>[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabase.from(table).select(columns).range(offset, offset + 999);
      if (error) throw new Error(dataset);
      rows.push(...(data as unknown as Record<string, unknown>[]));
      if (data.length < 1000) break;
    }
    return rows;
  }

  try {
    if (format === "json") {
      const out: Record<string, unknown> = { exportado_em: new Date().toISOString(), aplicacao: "HABITPRO", conta: guard.email };
      for (const key of Object.keys(EXPORT_DATASETS) as ExportDataset[]) out[key] = await fetchAll(key);
      return new NextResponse(JSON.stringify(out, null, 2), {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="habitpro-${stamp}.json"`,
          "Cache-Control": "no-store",
        },
      });
    }
    if (format === "csv") {
      const dataset = params.get("dados") as ExportDataset | null;
      if (!dataset || !(dataset in EXPORT_DATASETS)) return json({ error: "Conjunto de dados inválido" }, 400);
      const cols = EXPORT_DATASETS[dataset].columns.split(",").map((c) => c.trim());
      return new NextResponse(toCsv(await fetchAll(dataset), cols), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="habitpro-${dataset}-${stamp}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }
    return json({ error: "Formato inválido" }, 400);
  } catch {
    return json({ error: "Não foi possível exportar os dados" }, 500);
  }
}
