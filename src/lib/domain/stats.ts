import { addDays, addMonths, eachDay, endOfMonth, minDate, startOfMonth, startOfWeek, type IsoDate } from "./dates";
import { completionScore, getCompletion, isDue, type CompletionIndex } from "./schedule";
import type { Category, HabitLite } from "./types";

export interface PeriodTotals {
  /** Ocorrências programadas no período. */
  due: number;
  /** Ocorrências com estado "concluído". */
  done: number;
  partial: number;
  /** Soma das pontuações (concluído = 1, parcial = fracção). */
  score: number;
  /** score / due (0–1). null quando não há nada programado. */
  rate: number | null;
}

const empty = (): PeriodTotals => ({ due: 0, done: 0, partial: 0, score: 0, rate: null });

function finish(t: PeriodTotals): PeriodTotals {
  return { ...t, rate: t.due > 0 ? t.score / t.due : null };
}

/** Totais para um intervalo [from, to] (inclusive). Dias depois de "today" são ignorados. */
export function periodTotals(habits: HabitLite[], index: CompletionIndex, from: IsoDate, to: IsoDate, today: IsoDate): PeriodTotals {
  const t = empty();
  const end = minDate(to, today);
  for (const d of from <= end ? eachDay(from, end) : []) {
    for (const h of habits) {
      if (!isDue(h, d)) continue;
      t.due += 1;
      const c = getCompletion(index, h.id, d);
      if (c?.status === "concluido") t.done += 1;
      else if (c?.status === "parcial") t.partial += 1;
      t.score += completionScore(c, h.targetValue);
    }
  }
  return finish(t);
}

export interface SeriesPoint {
  key: IsoDate;
  label: string;
  rate: number | null;
  due: number;
  done: number;
}

export type Granularity = "dia" | "semana" | "mes";

/** Série temporal de taxas de cumprimento, terminando no período que contém "today". */
export function rateSeries(
  habits: HabitLite[],
  index: CompletionIndex,
  today: IsoDate,
  granularity: Granularity,
  count: number,
  labeler: (start: IsoDate) => string,
): SeriesPoint[] {
  const points: SeriesPoint[] = [];
  for (let i = count - 1; i >= 0; i--) {
    let from: IsoDate;
    let to: IsoDate;
    if (granularity === "dia") {
      from = to = addDays(today, -i);
    } else if (granularity === "semana") {
      from = addDays(startOfWeek(today), -7 * i);
      to = addDays(from, 6);
    } else {
      from = addMonths(startOfMonth(today), -i);
      to = endOfMonth(from);
    }
    const t = periodTotals(habits, index, from, to, today);
    points.push({ key: from, label: labeler(from), rate: t.rate, due: t.due, done: t.done });
  }
  return points;
}

export interface HabitPerformance {
  habit: HabitLite;
  totals: PeriodTotals;
}

export function habitPerformance(habits: HabitLite[], index: CompletionIndex, from: IsoDate, to: IsoDate, today: IsoDate): HabitPerformance[] {
  return habits.map((habit) => ({ habit, totals: periodTotals([habit], index, from, to, today) }));
}

/** Mais consistentes (maior taxa) e com maior dificuldade (menor taxa); exige um mínimo de ocorrências. */
export function rankHabits(perf: HabitPerformance[], minDue = 3, limit = 3) {
  const eligible = perf.filter((p) => p.totals.due >= minDue && p.totals.rate !== null);
  const byRate = [...eligible].sort((a, b) => (b.totals.rate! - a.totals.rate!) || b.totals.due - a.totals.due);
  const mostConsistent = byRate.slice(0, limit);
  // Os de maior dificuldade vêm dos restantes, para a mesma lista não aparecer nos dois lados.
  const hardest = byRate.slice(limit).reverse().slice(0, limit);
  return { mostConsistent, hardest };
}

export function categoryPerformance(habits: HabitLite[], index: CompletionIndex, from: IsoDate, to: IsoDate, today: IsoDate) {
  const groups = new Map<Category, HabitLite[]>();
  for (const h of habits) groups.set(h.category, [...(groups.get(h.category) ?? []), h]);
  return [...groups.entries()]
    .map(([category, hs]) => ({ category, totals: periodTotals(hs, index, from, to, today) }))
    .filter((c) => c.totals.due > 0)
    .sort((a, b) => (b.totals.rate ?? 0) - (a.totals.rate ?? 0));
}

/** Comparação entre o período actual e o anterior de igual duração. Diferença em pontos percentuais. */
export function comparePeriods(current: PeriodTotals, previous: PeriodTotals): number | null {
  if (current.rate === null || previous.rate === null) return null;
  return Math.round((current.rate - previous.rate) * 100);
}

export function pct(rate: number | null): string {
  return rate === null ? "—" : `${Math.round(rate * 100)}%`;
}
