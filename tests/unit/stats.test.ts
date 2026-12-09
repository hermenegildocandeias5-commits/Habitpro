import { describe, expect, it } from "vitest";
import { categoryPerformance, comparePeriods, habitPerformance, periodTotals, rankHabits, rateSeries } from "@/lib/domain/stats";
import { completionScore } from "@/lib/domain/schedule";
import { eachDay } from "@/lib/domain/dates";
import { done, habit, idx } from "./fixtures";

describe("estatísticas", () => {
  it("taxa = pontuação / ocorrências programadas", () => {
    const h = habit({ startDate: "2026-12-01" });
    const c = [...done("h1", ["2026-12-01", "2026-12-02"]), ...done("h1", ["2026-12-03"], "parcial", 5)];
    const t = periodTotals([h], idx(c), "2026-12-01", "2026-12-04", "2026-12-04");
    expect(t).toMatchObject({ due: 4, done: 2, partial: 1 });
    expect(t.rate).toBeCloseTo(2.5 / 4);
  });
  it("ignora dias futuros e anteriores ao início", () => {
    const h = habit({ startDate: "2026-12-05" });
    const t = periodTotals([h], idx([]), "2026-12-01", "2026-12-31", "2026-12-08");
    expect(t.due).toBe(4);
  });
  it("hábitos arquivados deixam de contar a partir da data de arquivo", () => {
    const h = habit({ startDate: "2026-12-01", archivedOn: "2026-12-04" });
    expect(periodTotals([h], idx([]), "2026-12-01", "2026-12-08", "2026-12-08").due).toBe(3);
  });
  it("sem dias programados → taxa nula (não 0%)", () => {
    const h = habit({ weekdays: [1] });
    expect(periodTotals([h], idx([]), "2026-12-08", "2026-12-08", "2026-12-08").rate).toBeNull();
  });
  it("parcial nunca vale 1, mesmo acima da meta; não cumprido vale 0", () => {
    expect(completionScore({ habitId: "x", date: "2026-01-01", status: "parcial", value: 50 }, 10)).toBe(0.99);
    expect(completionScore({ habitId: "x", date: "2026-01-01", status: "nao_cumprido", value: 10 }, 10)).toBe(0);
  });
  it("comparação entre períodos em pontos percentuais", () => {
    const a = { due: 10, done: 8, partial: 0, score: 8, rate: 0.8 };
    const b = { due: 10, done: 5, partial: 0, score: 5, rate: 0.5 };
    expect(comparePeriods(a, b)).toBe(30);
    expect(comparePeriods(a, { ...b, rate: null })).toBeNull();
  });
  it("ranking separa consistentes e difíceis sem repetir", () => {
    const hs = ["a", "b", "c", "d", "e", "f"].map((id) => habit({ id, startDate: "2026-12-01" }));
    const days = eachDay("2026-12-01", "2026-12-10");
    const c = hs.flatMap((h, i) => done(h.id, days.slice(0, 10 - i)));
    const r = rankHabits(habitPerformance(hs, idx(c), "2026-12-01", "2026-12-10", "2026-12-10"));
    expect(r.mostConsistent.map((p) => p.habit.id)).toEqual(["a", "b", "c"]);
    expect(r.hardest.map((p) => p.habit.id)).toEqual(["f", "e", "d"]);
  });
  it("desempenho por categoria", () => {
    const a = habit({ id: "a", category: "saude", startDate: "2026-12-01" });
    const b = habit({ id: "b", category: "leitura", startDate: "2026-12-01" });
    const r = categoryPerformance([a, b], idx(done("a", ["2026-12-01"])), "2026-12-01", "2026-12-01", "2026-12-01");
    expect(r.map((x) => [x.category, x.totals.rate])).toEqual([["saude", 1], ["leitura", 0]]);
  });
  it("séries semanais e mensais terminam no período actual", () => {
    const h = habit({ startDate: "2026-11-01" });
    const s = rateSeries([h], idx([]), "2026-12-09", "semana", 3, (d) => d);
    expect(s.map((p) => p.key)).toEqual(["2026-11-23", "2026-11-30", "2026-12-07"]);
    const m = rateSeries([h], idx([]), "2026-12-09", "mes", 2, (d) => d);
    expect(m.map((p) => [p.key, p.due])).toEqual([["2026-11-01", 30], ["2026-12-01", 9]]);
  });
});
