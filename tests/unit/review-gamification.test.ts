import { describe, expect, it } from "vitest";
import { buildWeeklyReview } from "@/lib/domain/review";
import { computePoints, levelInfo, pointsForLevel } from "@/lib/domain/gamification";
import { eachDay } from "@/lib/domain/dates";
import { done, habit, idx } from "./fixtures";

const base = { completions: 0, partials: 0, focus_sessions: 0, focus_minutes: 0, diary_entries: 0, goals_completed: 0, habits_created: 0, best_streak: 0, achievement_points: 0 };

describe("revisão semanal", () => {
  const week = eachDay("2026-11-30", "2026-12-06");
  const good = habit({ id: "g", name: "Beber água", startDate: "2026-11-01" });
  const bad = habit({ id: "b", name: "Correr", startDate: "2026-11-01", targetValue: 5, unit: "km" });
  const c = [...done("g", week), ...done("b", week.slice(0, 1))];

  it("usa apenas os registos e identifica melhor/pior", () => {
    const r = buildWeeklyReview({ habits: [good, bad], index: idx(c), weekStart: "2026-11-30", today: "2026-12-09", goalsCompleted: [], diary: [] });
    expect(r.totals).toMatchObject({ due: 14, done: 8 });
    expect(r.best[0].habit.id).toBe("g");
    expect(r.worst[0].habit.id).toBe("b");
    expect(r.suggestions.some((s) => s.includes("«Correr» foi cumprido em 1 de 7") && s.includes("5 km"))).toBe(true);
    expect(r.suggestions.some((s) => s.includes("«Beber água» está consolidado"))).toBe(true);
  });
  it("inclui dificuldades do diário apenas da semana", () => {
    const r = buildWeeklyReview({ habits: [good], index: idx(c), weekStart: "2026-11-30", today: "2026-12-09", goalsCompleted: [],
      diary: [{ date: "2026-12-01", difficulties: "Cansaço", missedReasons: "" }, { date: "2026-12-08", difficulties: "Fora", missedReasons: "" }] });
    expect(r.difficulties.map((d) => d.date)).toEqual(["2026-12-01"]);
  });
  it("sem hábitos programados não inventa conclusões", () => {
    const r = buildWeeklyReview({ habits: [], index: idx([]), weekStart: "2026-11-30", today: "2026-12-09", goalsCompleted: [], diary: [] });
    expect(r.totals.rate).toBeNull();
    expect(r.suggestions).toHaveLength(1);
  });
});

describe("gamificação", () => {
  it("pontos derivados de registos reais", () => {
    expect(computePoints({ ...base, completions: 3, partials: 1, focus_sessions: 2, achievement_points: 10 })).toBe(30 + 4 + 10 + 10);
  });
  it("níveis crescem e progresso fica entre 0 e 1", () => {
    expect(pointsForLevel(1)).toBe(0);
    expect(pointsForLevel(2)).toBe(100);
    expect(levelInfo(0).level).toBe(1);
    expect(levelInfo(99).level).toBe(1);
    expect(levelInfo(100).level).toBe(2);
    expect(levelInfo(350)).toMatchObject({ level: 3, floor: 300, next: 600 });
    expect(levelInfo(450).progress).toBeCloseTo(0.5);
  });
  it("falhar dias não retira pontos (pontos só dependem de contagens não negativas)", () => {
    expect(computePoints(base)).toBe(0);
  });
});
