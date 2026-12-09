import "server-only";
import { indexCompletions } from "@/lib/domain/schedule";
import { getContext, listCompletions, listHabits } from "./queries";
import type { IsoDate } from "@/lib/domain/dates";

/** Hábitos + histórico completo de conclusões (necessário para sequências e estatísticas). */
export async function loadHabitData(from?: IsoDate) {
  const { today } = await getContext();
  const habits = await listHabits();
  const earliest = habits.reduce<IsoDate>((m, h) => (h.startDate < m ? h.startDate : m), today);
  const completions = habits.length ? await listCompletions(from ?? earliest, today) : [];
  return { habits, completions, index: indexCompletions(completions), today };
}
