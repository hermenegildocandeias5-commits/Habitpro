"use server";

import { revalidatePath } from "next/cache";
import { getContext } from "@/lib/data/queries";
import { focusSchema } from "@/lib/validation/schemas";

export interface FocusResult { ok: boolean; message: string }

export async function saveFocusSession(input: unknown): Promise<FocusResult> {
  const { supabase, user, today } = await getContext();
  const parsed = focusSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Dados da sessão inválidos." };
  const f = parsed.data;
  const { error } = await supabase.from("focus_sessions").upsert(
    {
      id: f.id,
      user_id: user.id,
      habit_id: f.habitId || null,
      planned_minutes: f.plannedMinutes,
      actual_seconds: f.actualSeconds,
      started_at: f.startedAt,
      ended_at: f.endedAt,
      status: f.status,
      notes: f.notes,
    },
    { onConflict: "id", ignoreDuplicates: true }, // reenvio da mesma sessão não duplica
  );
  if (error) return { ok: false, message: "Não foi possível guardar a sessão." };
  if (f.markHabitDone && f.habitId) {
    // Conclusão idempotente do hábito associado (mesmo mecanismo da sincronização offline).
    await supabase.rpc("sync_upsert_completion", {
      p_id: crypto.randomUUID(),
      p_habit_id: f.habitId,
      p_date: today,
      p_value: f.plannedMinutes,
      p_status: "concluido",
      p_note: "Sessão de foco",
      p_client_updated_at: f.endedAt,
    });
  }
  await supabase.rpc("evaluate_my_achievements");
  revalidatePath("/foco");
  revalidatePath("/painel");
  return { ok: true, message: "Sessão registada." };
}
