/** Conversão para CSV (RFC 4180) com protecção contra injecção de fórmulas em folhas de cálculo. */
export function toCsv(rows: Record<string, unknown>[], columns?: string[]): string {
  const cols = columns ?? [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const cell = (v: unknown): string => {
    if (v === null || v === undefined) return "";
    let s = typeof v === "object" ? JSON.stringify(v) : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))];
  return "﻿" + lines.join("\r\n") + "\r\n"; // BOM para o Excel reconhecer UTF-8
}

export const EXPORT_DATASETS = {
  perfil: { table: "profiles", columns: "display_name, timezone, locale, theme, notifications_enabled, notify_daily_summary, notify_weekly_summary, created_at, updated_at" },
  habitos: { table: "habits", columns: "id, name, description, category, frequency, target_value, unit, start_date, archived_at, created_at, updated_at" },
  horarios: { table: "habit_schedules", columns: "habit_id, weekday, time_of_day" },
  conclusoes: { table: "habit_completions", columns: "id, habit_id, completed_on, status, value, note, created_at, updated_at" },
  objectivos: { table: "goals", columns: "id, title, description, horizon, start_date, target_date, progress, status, completed_at, created_at, updated_at" },
  objectivos_habitos: { table: "goal_habits", columns: "goal_id, habit_id" },
  lembretes: { table: "reminders", columns: "id, habit_id, label, time_of_day, weekdays, enabled" },
  diario: { table: "diary_entries", columns: "entry_date, reflection, learnings, wins, difficulties, missed_reasons, tomorrow_plan, mood, created_at, updated_at" },
  foco: { table: "focus_sessions", columns: "id, habit_id, planned_minutes, actual_seconds, started_at, ended_at, status, notes" },
  conquistas: { table: "user_achievements", columns: "achievement_code, earned_at" },
  notificacoes: { table: "notifications", columns: "kind, title, body, read_at, created_at" },
} as const;
export type ExportDataset = keyof typeof EXPORT_DATASETS;
