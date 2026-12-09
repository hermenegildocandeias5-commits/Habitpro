import { describe, expect, it } from "vitest";
import { habitStreak, overallStreak } from "@/lib/domain/streaks";
import { eachDay } from "@/lib/domain/dates";
import { done, habit, idx } from "./fixtures";

describe("sequências", () => {
  it("conta dias consecutivos concluídos", () => {
    const h = habit({ startDate: "2026-12-01" });
    const s = habitStreak(h, idx(done("h1", eachDay("2026-12-03", "2026-12-08"))), "2026-12-08");
    expect(s).toEqual({ current: 6, best: 6 });
  });
  it("hoje por cumprir não quebra a sequência", () => {
    const h = habit({ startDate: "2026-12-01" });
    expect(habitStreak(h, idx(done("h1", eachDay("2026-12-01", "2026-12-08"))), "2026-12-09").current).toBe(8);
  });
  it("um dia falhado reinicia a actual mas preserva a melhor", () => {
    const h = habit({ startDate: "2026-12-01" });
    const c = done("h1", [...eachDay("2026-12-01", "2026-12-05"), "2026-12-07", "2026-12-08"]);
    expect(habitStreak(h, idx(c), "2026-12-08")).toEqual({ current: 2, best: 5 });
  });
  it("dias não programados são neutros", () => {
    const h = habit({ startDate: "2026-11-30", weekdays: [1, 3, 5] }); // seg, qua, sex
    const c = done("h1", ["2026-11-30", "2026-12-02", "2026-12-04", "2026-12-07"]);
    expect(habitStreak(h, idx(c), "2026-12-08").current).toBe(4);
  });
  it("parcial não conta como concluído", () => {
    const h = habit({ startDate: "2026-12-07" });
    const c = [...done("h1", ["2026-12-07"]), ...done("h1", ["2026-12-08"], "parcial", 5)];
    expect(habitStreak(h, idx(c), "2026-12-09")).toEqual({ current: 0, best: 1 });
  });
  it("sequência global exige todos os hábitos do dia", () => {
    const a = habit({ id: "a", startDate: "2026-12-01" });
    const b = habit({ id: "b", startDate: "2026-12-01", weekdays: [1] });
    // "a" cumprido todos os dias; "b" (só às segundas) falhou segunda 07/12 → a sequência global quebra nesse dia.
    const c = done("a", eachDay("2026-12-01", "2026-12-08"));
    const s = overallStreak([a, b], idx(c), "2026-12-08");
    expect(s).toEqual({ current: 1, best: 6 });
  });
  it("sem hábitos, sem sequência", () => {
    expect(overallStreak([], idx([]), "2026-12-08")).toEqual({ current: 0, best: 0 });
  });
});
