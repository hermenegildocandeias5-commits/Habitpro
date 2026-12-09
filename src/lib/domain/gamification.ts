/** Métricas devolvidas por public.get_my_metrics(). */
export interface UserMetrics {
  completions: number;
  partials: number;
  focus_sessions: number;
  focus_minutes: number;
  diary_entries: number;
  goals_completed: number;
  habits_created: number;
  best_streak: number;
  achievement_points: number;
}

export const POINTS = { completion: 10, partial: 4, focusSession: 5, diaryEntry: 2, goalCompleted: 25 } as const;

/**
 * Pontos derivados de registos reais. Como cada conclusão é única por hábito/dia (restrição na BD),
 * não há forma de contar a mesma conclusão duas vezes. Falhar um dia nunca retira pontos.
 */
export function computePoints(m: UserMetrics): number {
  return (
    m.completions * POINTS.completion +
    m.partials * POINTS.partial +
    m.focus_sessions * POINTS.focusSession +
    m.diary_entries * POINTS.diaryEntry +
    m.goals_completed * POINTS.goalCompleted +
    m.achievement_points
  );
}

/** Pontos necessários para atingir o nível n: 50·n·(n−1). Nível 1 = 0, 2 = 100, 3 = 300, 4 = 600… */
export function pointsForLevel(level: number): number {
  return 50 * level * (level - 1);
}

export function levelInfo(points: number) {
  let level = 1;
  while (pointsForLevel(level + 1) <= points) level += 1;
  const floor = pointsForLevel(level);
  const next = pointsForLevel(level + 1);
  return { level, points, floor, next, progress: (points - floor) / (next - floor) };
}

const TITLES = ["Iniciante", "Aprendiz", "Persistente", "Dedicado", "Consistente", "Disciplinado", "Exemplar", "Mestre da rotina"];
export function levelTitle(level: number): string {
  return TITLES[Math.min(level - 1, TITLES.length - 1)];
}
