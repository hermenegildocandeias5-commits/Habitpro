import "server-only";
import { addDays, startOfWeek } from "@/lib/domain/dates";
import type { CompletionIndex } from "@/lib/domain/schedule";
import { pct, periodTotals } from "@/lib/domain/stats";
import type { Habit } from "./queries";
import { getContext } from "./queries";

/**
 * Cria (uma única vez, graças a dedupe_key) os resumos diário e semanal na caixa de notificações da aplicação.
 * Baseados exclusivamente nos registos do utilizador; não são criados quando não há dados.
 */
export async function ensureSummaries(habits: Habit[], index: CompletionIndex) {
  const { supabase, user, profile, today } = await getContext();
  const rows: { user_id: string; kind: string; title: string; body: string; dedupe_key: string }[] = [];
  if (profile.notify_daily_summary) {
    const y = addDays(today, -1);
    const t = periodTotals(habits, index, y, y, today);
    if (t.due > 0) {
      rows.push({ user_id: user.id, kind: "resumo_diario", dedupe_key: `diario:${y}`, title: "Resumo de ontem",
        body: `Concluíste ${t.done} de ${t.due} hábitos programados (${pct(t.rate)}).` });
    }
  }
  if (profile.notify_weekly_summary) {
    const ws = addDays(startOfWeek(today), -7);
    const t = periodTotals(habits, index, ws, addDays(ws, 6), today);
    if (t.due > 0) {
      rows.push({ user_id: user.id, kind: "resumo_semanal", dedupe_key: `semanal:${ws}`, title: "Resumo da semana passada",
        body: `Cumprimento de ${pct(t.rate)} (${t.done} de ${t.due}). Abre a revisão semanal para ver sugestões.` });
    }
  }
  if (rows.length) await supabase.from("notifications").upsert(rows, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true });
}
