"use server";

import { revalidatePath } from "next/cache";
import { getContext } from "@/lib/data/queries";
import { diarySchema, fieldErrors, isoDate } from "@/lib/validation/schemas";
import type { FormState } from "./types";

export async function saveDiaryEntry(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user, today } = await getContext();
  const parsed = diarySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const d = parsed.data;
  if (d.entryDate > today) return { ok: false, errors: { entryDate: "Não é possível escrever em datas futuras." } };
  const { error } = await supabase.from("diary_entries").upsert(
    {
      user_id: user.id,
      entry_date: d.entryDate,
      reflection: d.reflection,
      learnings: d.learnings,
      wins: d.wins,
      difficulties: d.difficulties,
      missed_reasons: d.missedReasons,
      tomorrow_plan: d.tomorrowPlan,
      mood: d.mood === "" ? null : d.mood,
    },
    { onConflict: "user_id,entry_date" },
  );
  if (error) return { ok: false, message: "Não foi possível guardar a entrada." };
  await supabase.rpc("evaluate_my_achievements");
  revalidatePath("/diario");
  return { ok: true, message: "Entrada guardada." };
}

export async function deleteDiaryEntry(formData: FormData) {
  const { supabase } = await getContext();
  const date = isoDate.parse(formData.get("entryDate"));
  await supabase.from("diary_entries").delete().eq("entry_date", date);
  revalidatePath("/diario");
}
