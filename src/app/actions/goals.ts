"use server";

import { revalidatePath } from "next/cache";
import { getContext } from "@/lib/data/queries";
import { fieldErrors, goalSchema, uuid } from "@/lib/validation/schemas";
import type { FormState } from "./types";

export async function saveGoal(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await getContext();
  const idRaw = formData.get("id");
  const id = idRaw ? uuid.safeParse(idRaw) : null;
  if (id && !id.success) return { ok: false, message: "Objectivo inválido." };
  const parsed = goalSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    horizon: formData.get("horizon"),
    startDate: formData.get("startDate"),
    targetDate: formData.get("targetDate") ?? "",
    progress: formData.get("progress"),
    status: formData.get("status"),
    habitIds: formData.getAll("habitIds"),
  });
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const g = parsed.data;
  const { error } = await supabase.rpc("save_goal", {
    p_id: id?.data ?? null,
    p_title: g.title,
    p_description: g.description,
    p_horizon: g.horizon,
    p_start: g.startDate,
    p_target: g.targetDate || null,
    p_progress: g.progress,
    p_status: g.status,
    p_habit_ids: g.habitIds,
  });
  if (error) return { ok: false, message: "Não foi possível guardar o objectivo." };
  await supabase.rpc("evaluate_my_achievements");
  revalidatePath("/objectivos");
  return { ok: true, message: "Objectivo guardado." };
}

export async function deleteGoal(formData: FormData) {
  const { supabase } = await getContext();
  const id = uuid.parse(formData.get("id"));
  await supabase.from("goals").delete().eq("id", id);
  revalidatePath("/objectivos");
}
