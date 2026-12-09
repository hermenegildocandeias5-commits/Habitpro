"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getContext } from "@/lib/data/queries";
import { createClient } from "@/lib/supabase/server";
import { authLimiter } from "@/lib/security/rate-limit";
import { fieldErrors, notificationPrefsSchema, profileSchema, reminderSchema, uuid } from "@/lib/validation/schemas";
import { THEME_COOKIE } from "@/lib/theme";
import type { FormState } from "./types";


async function setThemeCookie(theme: string) {
  (await cookies()).set(THEME_COOKIE, theme, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
}

export async function updateProfile(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user } = await getContext();
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const p = parsed.data;
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: p.displayName, timezone: p.timezone, locale: p.locale, theme: p.theme })
    .eq("id", user.id);
  if (error) return { ok: false, message: "Não foi possível guardar o perfil." };
  await setThemeCookie(p.theme);
  revalidatePath("/", "layout");
  return { ok: true, message: "Perfil actualizado." };
}

export async function updateNotificationPrefs(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user } = await getContext();
  const parsed = notificationPrefsSchema.safeParse({
    notificationsEnabled: formData.get("notificationsEnabled") === "on",
    notifyDailySummary: formData.get("notifyDailySummary") === "on",
    notifyWeeklySummary: formData.get("notifyWeeklySummary") === "on",
  });
  if (!parsed.success) return { ok: false, message: "Preferências inválidas." };
  const n = parsed.data;
  const { error } = await supabase
    .from("profiles")
    .update({ notifications_enabled: n.notificationsEnabled, notify_daily_summary: n.notifyDailySummary, notify_weekly_summary: n.notifyWeeklySummary })
    .eq("id", user.id);
  if (error) return { ok: false, message: "Não foi possível guardar as preferências." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Preferências guardadas." };
}

export async function createReminder(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user } = await getContext();
  const parsed = reminderSchema.safeParse({
    habitId: formData.get("habitId") ?? "",
    label: formData.get("label") ?? "",
    timeOfDay: formData.get("timeOfDay"),
    weekdays: formData.getAll("weekdays"),
  });
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const r = parsed.data;
  const { error } = await supabase.from("reminders").insert({
    user_id: user.id, habit_id: r.habitId || null, label: r.label, time_of_day: r.timeOfDay, weekdays: r.weekdays,
  });
  if (error) return { ok: false, message: "Não foi possível criar o lembrete." };
  revalidatePath("/definicoes");
  return { ok: true, message: "Lembrete criado." };
}

export async function toggleReminder(formData: FormData) {
  const { supabase } = await getContext();
  const id = uuid.parse(formData.get("id"));
  await supabase.from("reminders").update({ enabled: formData.get("enabled") === "1" }).eq("id", id);
  revalidatePath("/definicoes");
}

export async function deleteReminder(formData: FormData) {
  const { supabase } = await getContext();
  await supabase.from("reminders").delete().eq("id", uuid.parse(formData.get("id")));
  revalidatePath("/definicoes");
}

export async function markNotificationsRead(formData: FormData) {
  const { supabase } = await getContext();
  const id = formData.get("id");
  const q = supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  await (id ? q.eq("id", uuid.parse(id)) : q);
  revalidatePath("/", "layout");
}

/**
 * Eliminação definitiva da conta: exige escrever ELIMINAR e confirmar a palavra-passe.
 * A função delete_my_account (SECURITY DEFINER, restrita a auth.uid()) remove o utilizador; os dados caem em cascata.
 */
export async function deleteAccount(_: FormState, formData: FormData): Promise<FormState> {
  const { user } = await getContext();
  if (formData.get("confirmar") !== "ELIMINAR") return { ok: false, errors: { confirmar: "Escreve ELIMINAR para confirmar." } };
  const password = String(formData.get("password") ?? "");
  const rl = authLimiter(`eliminar:${user.id}`);
  if (!rl.ok) return { ok: false, message: "Demasiadas tentativas. Aguarda um minuto." };
  const supabase = await createClient();
  const { error: authError } = await supabase.auth.signInWithPassword({ email: user.email, password });
  if (authError) return { ok: false, errors: { password: "Palavra-passe incorrecta." } };
  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { ok: false, message: "Não foi possível eliminar a conta. Nenhum dado foi removido." };
  await supabase.auth.signOut({ scope: "local" });
  (await cookies()).delete(THEME_COOKIE);
  redirect("/?conta-eliminada=1");
}
