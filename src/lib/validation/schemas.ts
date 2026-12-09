import { z } from "zod";
import { isIsoDate, isValidTimeZone } from "@/lib/domain/dates";
import { CATEGORY_VALUES } from "@/lib/domain/types";

/** Remove caracteres de controlo (excepto quebras de linha e tabulação) e espaços nas pontas. */
const clean = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
const text = (max: number) => z.string().transform(clean).pipe(z.string().max(max, `Máximo de ${max} caracteres`));
const requiredText = (max: number, label: string) =>
  z.string().transform(clean).pipe(z.string().min(1, `${label} é obrigatório`).max(max, `Máximo de ${max} caracteres`));

export const isoDate = z.string().refine(isIsoDate, "Data inválida");
export const uuid = z.uuid("Identificador inválido");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida (HH:MM)");
const weekdays = z.array(z.coerce.number().int().min(0).max(6)).min(1, "Escolhe pelo menos um dia").max(7)
  .transform((d) => [...new Set(d)].sort());

// ------------------------------------------------------------------ autenticação
export const email = z.string().trim().toLowerCase().pipe(z.email("Email inválido").max(254));
/** Política mínima: 10 caracteres, com letras e números. O Supabase Auth aplica também a sua política. */
export const password = z.string().min(10, "A palavra-passe deve ter pelo menos 10 caracteres").max(72, "Máximo de 72 caracteres")
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Usa letras e números");

export const signInSchema = z.object({ email, password: z.string().min(1, "Indica a palavra-passe").max(72) });
export const signUpSchema = z.object({
  displayName: requiredText(60, "O nome"),
  email,
  password,
  acceptTerms: z.literal("on", { error: "É necessário aceitar os termos e a política de privacidade" }),
});
export const resetRequestSchema = z.object({ email });
export const newPasswordSchema = z.object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "As palavras-passe não coincidem", path: ["confirm"] });

// ------------------------------------------------------------------ hábitos
export const habitSchema = z.object({
  name: requiredText(80, "O nome"),
  description: text(500).default(""),
  category: z.enum(CATEGORY_VALUES),
  frequency: z.enum(["diaria", "dias_semana"]),
  weekdays: weekdays.optional(),
  timeOfDay: z.union([z.literal(""), time]).optional().default(""),
  targetValue: z.coerce.number().positive("A meta deve ser maior que zero").max(100000),
  unit: text(20).default(""),
  startDate: isoDate,
}).transform((h) => ({ ...h, weekdays: h.frequency === "diaria" ? [0, 1, 2, 3, 4, 5, 6] : h.weekdays ?? [] }))
  .refine((h) => h.weekdays.length > 0, { message: "Escolhe pelo menos um dia", path: ["weekdays"] });
export type HabitInput = z.infer<typeof habitSchema>;

// ------------------------------------------------------------------ sincronização (offline)
const completionUpsert = z.object({
  opId: uuid,
  type: z.literal("completion.upsert"),
  payload: z.object({
    id: uuid,
    habitId: uuid,
    date: isoDate,
    status: z.enum(["concluido", "parcial", "nao_cumprido"]),
    value: z.number().min(0).max(100000),
    note: text(500).default(""),
    clientUpdatedAt: z.iso.datetime({ offset: true }),
  }),
});
const completionDelete = z.object({
  opId: uuid,
  type: z.literal("completion.delete"),
  payload: z.object({ habitId: uuid, date: isoDate, clientUpdatedAt: z.iso.datetime({ offset: true }) }),
});
export const syncOpSchema = z.discriminatedUnion("type", [completionUpsert, completionDelete]);
export const syncRequestSchema = z.object({ ops: z.array(syncOpSchema).min(1).max(50) });
export type SyncOp = z.infer<typeof syncOpSchema>;
export type SyncResultStatus = "aplicado" | "ignorado" | "rejeitado";
export interface SyncResult { opId: string; status: SyncResultStatus; error?: string }

// ------------------------------------------------------------------ objectivos
export const goalSchema = z.object({
  title: requiredText(120, "O título"),
  description: text(1000).default(""),
  horizon: z.enum(["curto", "medio", "longo"]),
  startDate: isoDate,
  targetDate: z.union([z.literal(""), isoDate]).default(""),
  progress: z.coerce.number().int().min(0).max(100),
  status: z.enum(["activo", "concluido", "pausado", "cancelado"]),
  habitIds: z.array(uuid).max(50).default([]),
}).refine((g) => !g.targetDate || g.targetDate >= g.startDate, { message: "A data prevista não pode ser anterior ao início", path: ["targetDate"] });

// ------------------------------------------------------------------ diário
export const diarySchema = z.object({
  entryDate: isoDate,
  reflection: text(5000).default(""),
  learnings: text(2000).default(""),
  wins: text(2000).default(""),
  difficulties: text(2000).default(""),
  missedReasons: text(2000).default(""),
  tomorrowPlan: text(2000).default(""),
  mood: z.union([z.literal(""), z.coerce.number().int().min(1).max(5)]).default(""),
});

// ------------------------------------------------------------------ foco
export const focusSchema = z.object({
  id: uuid,
  habitId: z.union([z.literal(""), uuid]).default(""),
  plannedMinutes: z.coerce.number().int().min(1).max(240),
  actualSeconds: z.coerce.number().int().min(0).max(86400),
  startedAt: z.iso.datetime({ offset: true }),
  endedAt: z.iso.datetime({ offset: true }),
  status: z.enum(["concluida", "interrompida"]),
  notes: text(500).default(""),
  markHabitDone: z.boolean().default(false),
}).refine((f) => f.endedAt >= f.startedAt, { message: "Fim anterior ao início", path: ["endedAt"] });

// ------------------------------------------------------------------ perfil e lembretes
export const profileSchema = z.object({
  displayName: requiredText(60, "O nome"),
  timezone: z.string().max(64).refine(isValidTimeZone, "Fuso horário inválido"),
  locale: z.enum(["pt-AO", "pt-PT", "pt-BR"]),
  theme: z.enum(["sistema", "claro", "escuro"]),
});
export const notificationPrefsSchema = z.object({
  notificationsEnabled: z.boolean(),
  notifyDailySummary: z.boolean(),
  notifyWeeklySummary: z.boolean(),
});
export const reminderSchema = z.object({
  habitId: z.union([z.literal(""), uuid]).default(""),
  label: text(80).default(""),
  timeOfDay: time,
  weekdays,
});

/** Primeira mensagem de erro por campo, para mostrar nos formulários. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    out[key] ??= issue.message;
  }
  return out;
}
