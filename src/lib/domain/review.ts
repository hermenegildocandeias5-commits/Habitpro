import { addDays, type IsoDate } from "./dates";
import type { CompletionIndex } from "./schedule";
import { habitPerformance, periodTotals, type HabitPerformance, type PeriodTotals } from "./stats";
import type { HabitLite } from "./types";

export interface DiaryNote {
  date: IsoDate;
  difficulties: string;
  missedReasons: string;
}

export interface WeeklyReviewInput {
  habits: HabitLite[];
  index: CompletionIndex;
  weekStart: IsoDate;
  today: IsoDate;
  goalsCompleted: { title: string; completedOn: IsoDate }[];
  diary: DiaryNote[];
}

export interface WeeklyReview {
  weekStart: IsoDate;
  weekEnd: IsoDate;
  totals: PeriodTotals;
  previous: PeriodTotals;
  best: HabitPerformance[];
  worst: HabitPerformance[];
  goalsCompleted: { title: string; completedOn: IsoDate }[];
  difficulties: DiaryNote[];
  suggestions: string[];
}

const fmt = (p: HabitPerformance) => `${p.totals.done} de ${p.totals.due}`;

/**
 * Revisão semanal calculada apenas a partir dos registos do utilizador.
 * As sugestões são regras simples e explícitas — nada é inventado.
 */
export function buildWeeklyReview(input: WeeklyReviewInput): WeeklyReview {
  const { habits, index, weekStart, today } = input;
  const weekEnd = addDays(weekStart, 6);
  const totals = periodTotals(habits, index, weekStart, weekEnd, today);
  const previous = periodTotals(habits, index, addDays(weekStart, -7), addDays(weekStart, -1), today);
  const perf = habitPerformance(habits, index, weekStart, weekEnd, today).filter((p) => p.totals.due > 0);
  const sorted = [...perf].sort((a, b) => (b.totals.rate ?? 0) - (a.totals.rate ?? 0));
  // Divide a lista ao meio (máx. 3 de cada lado) para o mesmo hábito não aparecer nos dois grupos.
  const best = sorted.slice(0, Math.min(3, Math.ceil(sorted.length / 2))).filter((p) => (p.totals.rate ?? 0) > 0);
  const worst = sorted.slice(best.length).reverse().slice(0, 3);
  const difficulties = input.diary.filter(
    (d) => d.date >= weekStart && d.date <= weekEnd && (d.difficulties.trim() || d.missedReasons.trim()),
  );

  const s: string[] = [];
  if (totals.due === 0) {
    s.push("Não houve hábitos programados nesta semana. Define os dias de cada hábito para poderes acompanhar a evolução.");
  } else {
    const rate = Math.round((totals.rate ?? 0) * 100);
    if (previous.rate !== null) {
      const diff = rate - Math.round(previous.rate * 100);
      if (diff >= 10) s.push(`Subiste ${diff} pontos percentuais face à semana anterior. Mantém a mesma organização.`);
      else if (diff <= -10) s.push(`Desceste ${-diff} pontos percentuais face à semana anterior. Identifica o que mudou na tua rotina.`);
    }
    for (const p of perf) {
      if (p.totals.due >= 3 && (p.totals.rate ?? 0) < 0.5) {
        const meta = `${p.habit.targetValue}${p.habit.unit ? " " + p.habit.unit : ""}`;
        s.push(`«${p.habit.name}» foi cumprido em ${fmt(p)} dias programados. Experimenta reduzir a meta (actual: ${meta}) ou mudar o horário.`);
      }
    }
    const strong = perf.filter((p) => p.totals.due >= 3 && (p.totals.rate ?? 0) >= 0.85);
    for (const p of strong.slice(0, 2)) {
      s.push(`«${p.habit.name}» está consolidado (${fmt(p)}). Podes associá-lo a um novo hábito que queiras criar.`);
    }
    const lowCount = perf.filter((p) => (p.totals.rate ?? 0) < 0.5).length;
    if (habits.length >= 6 && lowCount >= 3) {
      s.push(`Tens ${habits.length} hábitos activos e ${lowCount} abaixo de 50%. Considera arquivar temporariamente alguns e concentrar-te nos essenciais.`);
    }
    if (rate >= 90) s.push("Semana excelente. Avalia se está na altura de aumentar ligeiramente uma meta.");
  }
  if (difficulties.length > 0) {
    s.push(`Registaste dificuldades em ${difficulties.length} dia(s). Relê-as abaixo e planeia uma acção concreta para cada uma.`);
  } else if (totals.due > 0 && (totals.rate ?? 0) < 0.7) {
    s.push("Não registaste dificuldades no diário esta semana. Anotar os motivos ajuda a perceber o que te impede de cumprir.");
  }

  return { weekStart, weekEnd, totals, previous, best, worst, goalsCompleted: input.goalsCompleted, difficulties, suggestions: s };
}
