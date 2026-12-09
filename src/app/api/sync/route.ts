import { createClient } from "@/lib/supabase/server";
import { guardApi, json } from "@/lib/security/api";
import { syncRequestSchema, type SyncResult } from "@/lib/validation/schemas";

const MAX_BODY = 100_000;

/** Recebe operações criadas offline. Cada operação é idempotente (ver sync_upsert_completion na BD). */
export async function POST(request: Request) {
  const guard = await guardApi(request, { mutating: true });
  if (guard instanceof Response) return guard;

  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return json({ error: "Tipo de conteúdo inválido" }, 415);
  }
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ error: "Pedido demasiado grande" }, 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "JSON inválido" }, 400);
  }
  const parsed = syncRequestSchema.safeParse(body);
  if (!parsed.success) return json({ error: "Dados inválidos" }, 400);

  const supabase = await createClient();
  const results: SyncResult[] = [];
  for (const op of parsed.data.ops) {
    const { data, error } =
      op.type === "completion.upsert"
        ? await supabase.rpc("sync_upsert_completion", {
            p_id: op.payload.id,
            p_habit_id: op.payload.habitId,
            p_date: op.payload.date,
            p_value: op.payload.value,
            p_status: op.payload.status,
            p_note: op.payload.note,
            p_client_updated_at: op.payload.clientUpdatedAt,
          })
        : await supabase.rpc("sync_delete_completion", {
            p_habit_id: op.payload.habitId,
            p_date: op.payload.date,
            p_client_updated_at: op.payload.clientUpdatedAt,
          });
    if (error) {
      // Mensagens genéricas: não expor detalhes internos da base de dados.
      const message = error.message.includes("futuras")
        ? "Data futura"
        : error.code === "23503"
          ? "Hábito inexistente ou sem permissão"
          : "Operação rejeitada";
      results.push({ opId: op.opId, status: "rejeitado", error: message });
    } else {
      results.push({ opId: op.opId, status: data === "aplicado" ? "aplicado" : "ignorado" });
    }
  }
  if (results.some((r) => r.status === "aplicado")) {
    await supabase.rpc("evaluate_my_achievements");
  }
  return json({ results });
}
