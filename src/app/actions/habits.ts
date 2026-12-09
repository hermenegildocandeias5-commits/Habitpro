"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getContext } from "@/lib/data/queries";
import { fieldErrors, habitSchema, uuid } from "@/lib/validation/schemas";
import type { FormState } from "./types";

function readHabitForm(formData: FormData) {
  return {
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    category: formData.get("category"),
    frequency: formData.get("frequency"),
    weekdays: formData.getAll("weekdays"),
    timeOfDay: formData.get("timeOfDay") ?? "",
    targetValue: formData.get("targetValue"),
    unit: formData.get("unit") ?? "",
    startDate: formData.get("startDate"),
  };
}

export async function saveHabit(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await getContext();
  const idRaw = formData.get("id");
  const id = idRaw ? uuid.safeParse(idRaw) : null;
  if (id && !id.success) return { ok: false, message: "Hábito inválido." };
  const parsed = habitSchema.safeParse(readHabitForm(formData));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const h = parsed.data;
  const { data, error } = await supabase.rpc("save_habit", {
    p_id: id?.data ?? null,
    p_name: h.name,
    p_description: h.description,
    p_category: h.category,
    p_frequency: h.frequency,
    p_target: h.targetValue,
    p_unit: h.unit,
    p_start: h.startDate,
    p_weekdays: h.weekdays,
    p_time: h.timeOfDay || null,
  });
  if (error) return { ok: false, message: "Não foi possível guardar o hábito." };
  await supabase.rpc("evaluate_my_achievements");
  revalidatePath("/", "layout");
  redirect(`/habitos/${data as string}?guardado=1`);
}

async function habitIdFrom(formData: FormData) {
  const parsed = uuid.safeParse(formData.get("id"));
  if (!parsed.success) throw new Error("Hábito inválido");
  return parsed.data;
}

export async function setHabitArchived(formData: FormData) {
  const { supabase } = await getContext();
  const id = await habitIdFrom(formData);
  const archive = formData.get("arquivar") === "1";
  await supabase.from("habits").update({ archived_at: archive ? new Date().toISOString() : null }).eq("id", id);
  revalidatePath("/", "layout");
}

export async function deleteHabit(formData: FormData) {
  const { supabase } = await getContext();
  const id = await habitIdFrom(formData);
  if (formData.get("confirmar") !== "ELIMINAR") throw new Error("Confirmação em falta");
  const { error } = await supabase.from("habits").delete().eq("id", id);
  if (error) throw new Error("Não foi possível eliminar o hábito.");
  revalidatePath("/", "layout");
  redirect("/habitos?eliminado=1");
}
