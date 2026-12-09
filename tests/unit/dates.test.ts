import { describe, expect, it } from "vitest";
import { addDays, addMonths, diffDays, eachDay, endOfMonth, isIsoDate, isValidTimeZone, startOfWeek, todayInTz, weekday } from "@/lib/domain/dates";

describe("datas", () => {
  it("valida datas ISO reais", () => {
    expect(isIsoDate("2026-02-28")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("2026-2-3")).toBe(false);
    expect(isIsoDate("2024-02-29")).toBe(true);
  });
  it("aritmética de dias atravessa meses e anos", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(diffDays("2026-01-01", "2026-12-31")).toBe(364);
    expect(eachDay("2026-12-30", "2027-01-02")).toHaveLength(4);
  });
  it("semana começa à segunda e dow segue o PostgreSQL", () => {
    expect(weekday("2026-12-06")).toBe(0); // domingo
    expect(startOfWeek("2026-12-09")).toBe("2026-12-07");
    expect(startOfWeek("2026-12-13")).toBe("2026-12-07");
  });
  it("meses", () => {
    expect(endOfMonth("2026-02-10")).toBe("2026-02-28");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-01");
  });
  it("data de hoje depende do fuso (Luanda UTC+1)", () => {
    const instant = new Date("2026-12-09T23:30:00Z");
    expect(todayInTz("Africa/Luanda", instant)).toBe("2026-12-10");
    expect(todayInTz("UTC", instant)).toBe("2026-12-09");
    expect(isValidTimeZone("Africa/Luanda")).toBe(true);
    expect(isValidTimeZone("Lua/Base")).toBe(false);
  });
});
