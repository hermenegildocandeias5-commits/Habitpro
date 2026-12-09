import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { todayInTz, type IsoDate } from "@/lib/domain/dates";
import type { Category, CompletionLite, CompletionStatus, HabitLite } from "@/lib/domain/types";
import type { UserMetrics } from "@/lib/domain/gamification";
import { requireUser } from "./auth";

export interface Profile {
  id: string;
  display_name: string;
  timezone: string;
  locale: string;
  theme: "sistema" | "claro" | "escuro";
  notifications_enabled: boolean;
  notify_daily_summary: boolean;
  notify_weekly_summary: boolean;
}

export interface HabitRow {
  id: string;
  name: string;
  description: string;
  category: Category;
  frequency: "diaria" | "dias_semana";
  target_value: number;
  unit: string;
  start_date: IsoDate;
  archived_at: string | null;
  created_at: string;
  habit_schedules: { weekday: number; time_of_day: string | null }[];
}

export interface Habit extends HabitLite {
  description: string;
  frequency: "diaria" | "dias_semana";
  timeOfDay: string | null;
  archivedAt: string | null;
}

/** Contexto comum: utilizador, perfil, cliente e data local de hoje. */
export const getContext = cache(async () => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, timezone, locale, theme, notifications_enabled, notify_daily_summary, notify_weekly_summary")
    .eq("id", user.id)
    .single();
  if (error || !data) throw new Error("Não foi possível carregar o perfil.");
  const profile = data as Profile;
  return { user, profile, supabase, today: todayInTz(profile.timezone) };
});

function toHabit(row: HabitRow, timeZone: string): Habit {
  const weekdays = row.habit_schedules.map((s) => s.weekday).sort();
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    frequency: row.frequency,
    targetValue: Number(row.target_value),
    unit: row.unit,
    startDate: row.start_date,
    archivedAt: row.archived_at,
    archivedOn: row.archived_at ? todayInTz(timeZone, new Date(row.archived_at)) : null,
    weekdays,
    timeOfDay: row.habit_schedules.find((s) => s.time_of_day)?.time_of_day?.slice(0, 5) ?? null,
  };
}

const HABIT_COLUMNS = "id, name, description, category, frequency, target_value, unit, start_date, archived_at, created_at, habit_schedules(weekday, time_of_day)";

/** Todos os hábitos (incluindo arquivados, que contam para o histórico até à data de arquivo). */
export const listHabits = cache(async (): Promise<Habit[]> => {
  const { supabase, profile } = await getContext();
  const { data, error } = await supabase.from("habits").select(HABIT_COLUMNS).order("created_at");
  if (error) throw new Error("Não foi possível carregar os hábitos.");
  return (data as unknown as HabitRow[]).map((r) => toHabit(r, profile.timezone));
});

export async function getHabit(id: string): Promise<Habit | null> {
  const { supabase, profile } = await getContext();
  const { data } = await supabase.from("habits").select(HABIT_COLUMNS).eq("id", id).maybeSingle();
  return data ? toHabit(data as unknown as HabitRow, profile.timezone) : null;
}

export interface CompletionRow extends CompletionLite {
  id: string;
  note: string;
  updatedAt: string;
}

export async function listCompletions(from: IsoDate, to: IsoDate, habitId?: string): Promise<CompletionRow[]> {
  const { supabase } = await getContext();
  const rows: CompletionRow[] = [];
  // Paginação: o PostgREST limita cada resposta (1000 linhas por omissão).
  for (let offset = 0; ; offset += 1000) {
    let q = supabase
      .from("habit_completions")
      .select("id, habit_id, completed_on, status, value, note, updated_at")
      .gte("completed_on", from)
      .lte("completed_on", to)
      .order("completed_on")
      .range(offset, offset + 999);
    if (habitId) q = q.eq("habit_id", habitId);
    const { data, error } = await q;
    if (error) throw new Error("Não foi possível carregar o histórico.");
    for (const r of data) {
      rows.push({
        id: r.id,
        habitId: r.habit_id,
        date: r.completed_on,
        status: r.status as CompletionStatus,
        value: Number(r.value),
        note: r.note,
        updatedAt: r.updated_at,
      });
    }
    if (data.length < 1000) break;
  }
  return rows;
}

export async function getMetrics(): Promise<UserMetrics> {
  const { supabase } = await getContext();
  const { data, error } = await supabase.rpc("get_my_metrics");
  if (error) throw new Error("Não foi possível calcular o progresso.");
  return data as UserMetrics;
}
