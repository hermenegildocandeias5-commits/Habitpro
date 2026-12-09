import { addDays, type IsoDate } from "./dates";
import { getCompletion, isDue, type CompletionIndex } from "./schedule";
import type { HabitLite } from "./types";

export interface Streak {
  current: number;
  best: number;
}

/**
 * Sequência de um hábito: dias programados consecutivos com estado "concluído".
 * - Dias não programados são neutros.
 * - Hoje ainda não concluído não quebra a sequência (o dia está em curso).
 * Mesma regra que private.habit_best_streak no PostgreSQL.
 */
export function habitStreak(habit: HabitLite, index: CompletionIndex, today: IsoDate): Streak {
  let best = 0;
  let run = 0;
  for (let d = habit.startDate; d <= today; d = addDays(d, 1)) {
    if (!isDue(habit, d)) continue;
    const done = getCompletion(index, habit.id, d)?.status === "concluido";
    if (done) {
      run += 1;
      best = Math.max(best, run);
    } else if (d < today) {
      run = 0;
    }
  }
  return { current: run, best };
}

/**
 * Sequência global: dias consecutivos em que TODOS os hábitos programados foram concluídos.
 * Dias sem hábitos programados são neutros. Hoje incompleto não quebra a sequência.
 */
export function overallStreak(habits: HabitLite[], index: CompletionIndex, today: IsoDate): Streak {
  if (habits.length === 0) return { current: 0, best: 0 };
  const start = habits.reduce((m, h) => (h.startDate < m ? h.startDate : m), habits[0].startDate);
  let best = 0;
  let run = 0;
  for (let d = start; d <= today; d = addDays(d, 1)) {
    const due = habits.filter((h) => isDue(h, d));
    if (due.length === 0) continue;
    const perfect = due.every((h) => getCompletion(index, h.id, d)?.status === "concluido");
    if (perfect) {
      run += 1;
      best = Math.max(best, run);
    } else if (d < today) {
      run = 0;
    }
  }
  return { current: run, best };
}
