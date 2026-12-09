import { weekday, type IsoDate } from "./dates";
import type { CompletionLite, HabitLite } from "./types";

/** O hábito está programado para esta data? */
export function isDue(habit: HabitLite, date: IsoDate): boolean {
  if (date < habit.startDate) return false;
  if (habit.archivedOn && date >= habit.archivedOn) return false;
  return habit.weekdays.includes(weekday(date));
}

/** Pontuação de um registo: concluído = 1, parcial = valor/meta (máx. 0,99), resto = 0. */
export function completionScore(c: CompletionLite | undefined, targetValue: number): number {
  if (!c) return 0;
  if (c.status === "concluido") return 1;
  if (c.status === "parcial") return Math.min(0.99, Math.max(0, targetValue > 0 ? c.value / targetValue : 0));
  return 0;
}

export type CompletionIndex = Map<string, CompletionLite>;

export function indexCompletions(completions: CompletionLite[]): CompletionIndex {
  const map: CompletionIndex = new Map();
  for (const c of completions) map.set(`${c.habitId}|${c.date}`, c);
  return map;
}

export function getCompletion(index: CompletionIndex, habitId: string, date: IsoDate): CompletionLite | undefined {
  return index.get(`${habitId}|${date}`);
}
