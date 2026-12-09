import { describe, expect, it } from "vitest";
import { diarySchema, goalSchema, habitSchema, newPasswordSchema, signUpSchema, syncRequestSchema } from "@/lib/validation/schemas";

const op = (over: object = {}) => ({
  opId: "0b7f1c2e-8f4a-4c1d-9b2e-1a2b3c4d5e6f", type: "completion.upsert",
  payload: { id: "1b7f1c2e-8f4a-4c1d-9b2e-1a2b3c4d5e6f", habitId: "2b7f1c2e-8f4a-4c1d-9b2e-1a2b3c4d5e6f", date: "2026-12-09", status: "concluido", value: 1, note: "", clientUpdatedAt: "2026-12-09T10:00:00.000Z" },
  ...over,
});

describe("validação (Zod)", () => {
  it("hábito diário recebe os 7 dias; dias específicos exigem pelo menos um", () => {
    const base = { name: " Ler ", category: "leitura", frequency: "diaria", targetValue: "10", startDate: "2026-12-09" };
    const r = habitSchema.parse(base);
    expect(r.weekdays).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(r.name).toBe("Ler");
    expect(habitSchema.safeParse({ ...base, frequency: "dias_semana", weekdays: [] }).success).toBe(false);
    expect(habitSchema.parse({ ...base, frequency: "dias_semana", weekdays: ["5", "1", "1"] }).weekdays).toEqual([1, 5]);
  });
  it("rejeita categoria, meta e hora inválidas, e nome só com espaços", () => {
    const base = { name: "Ler", category: "leitura", frequency: "diaria", targetValue: "1", startDate: "2026-12-09" };
    expect(habitSchema.safeParse({ ...base, category: "admin" }).success).toBe(false);
    expect(habitSchema.safeParse({ ...base, targetValue: "0" }).success).toBe(false);
    expect(habitSchema.safeParse({ ...base, timeOfDay: "25:00" }).success).toBe(false);
    expect(habitSchema.safeParse({ ...base, name: "   " }).success).toBe(false);
    expect(habitSchema.safeParse({ ...base, name: "x".repeat(81) }).success).toBe(false);
  });
  it("remove caracteres de controlo mas mantém o texto (o React escapa o HTML)", () => {
    const r = diarySchema.parse({ entryDate: "2026-12-09", reflection: "ola\u0000<script>x</script>" });
    expect(r.reflection).toBe("ola<script>x</script>");
  });
  it("palavra-passe forte, confirmação e aceitação dos termos", () => {
    expect(signUpSchema.safeParse({ displayName: "Ana", email: "a@b.ao", password: "curta1", acceptTerms: "on" }).success).toBe(false);
    expect(signUpSchema.safeParse({ displayName: "Ana", email: "a@b.ao", password: "semnumerosaqui", acceptTerms: "on" }).success).toBe(false);
    expect(signUpSchema.safeParse({ displayName: "Ana", email: "a@b.ao", password: "boa-palavra-1", acceptTerms: undefined }).success).toBe(false);
    expect(signUpSchema.parse({ displayName: "Ana", email: " A@B.AO ", password: "boa-palavra-1", acceptTerms: "on" }).email).toBe("a@b.ao");
    expect(newPasswordSchema.safeParse({ password: "boa-palavra-1", confirm: "outra" }).success).toBe(false);
  });
  it("objectivo não termina antes de começar", () => {
    const g = { title: "X", horizon: "curto", startDate: "2026-12-09", progress: "10", status: "activo" };
    expect(goalSchema.safeParse({ ...g, targetDate: "2026-12-01" }).success).toBe(false);
    expect(goalSchema.safeParse({ ...g, targetDate: "" }).success).toBe(true);
    expect(goalSchema.safeParse({ ...g, progress: "101" }).success).toBe(false);
  });
  it("pedido de sincronização: tipos, UUIDs, datas e limite de 50 operações", () => {
    expect(syncRequestSchema.safeParse({ ops: [op()] }).success).toBe(true);
    expect(syncRequestSchema.safeParse({ ops: [] }).success).toBe(false);
    expect(syncRequestSchema.safeParse({ ops: Array(51).fill(op()) }).success).toBe(false);
    expect(syncRequestSchema.safeParse({ ops: [op({ type: "habit.delete" })] }).success).toBe(false);
    expect(syncRequestSchema.safeParse({ ops: [{ ...op(), payload: { ...op().payload, date: "2026-13-01" } }] }).success).toBe(false);
    expect(syncRequestSchema.safeParse({ ops: [{ ...op(), payload: { ...op().payload, habitId: "'; drop table habits;--" } }] }).success).toBe(false);
    expect(syncRequestSchema.safeParse({ ops: [{ ...op(), payload: { ...op().payload, userId: "outro" } }] }).data?.ops[0].payload).not.toHaveProperty("userId");
  });
});
