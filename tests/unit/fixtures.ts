import { indexCompletions } from "@/lib/domain/schedule";
import type { CompletionLite, CompletionStatus, HabitLite } from "@/lib/domain/types";

export function habit(p: Partial<HabitLite> = {}): HabitLite {
  return { id: "h1", name: "Ler", category: "leitura", startDate: "2026-11-01", archivedOn: null, weekdays: [0, 1, 2, 3, 4, 5, 6], targetValue: 10, unit: "páginas", ...p };
}
export function done(habitId: string, dates: string[], status: CompletionStatus = "concluido", value = 10): CompletionLite[] {
  return dates.map((date) => ({ habitId, date, status, value }));
}
export const idx = (c: CompletionLite[]) => indexCompletions(c);
