import type { Metadata } from "next";
import { deleteGoal } from "@/app/actions/goals";
import { GoalForm } from "@/components/goal-form";
import { EmptyState, PageHeader, ProgressBar } from "@/components/ui";
import { getContext, listHabits } from "@/lib/data/queries";
import { formatShortDate } from "@/lib/domain/dates";

export const metadata: Metadata = { title: "Objectivos" };

const HORIZON = { curto: "Curto prazo", medio: "Médio prazo", longo: "Longo prazo" } as const;
const STATUS = { activo: "Activo", concluido: "Concluído", pausado: "Pausado", cancelado: "Cancelado" } as const;

export default async function GoalsPage() {
  const { supabase, today, profile } = await getContext();
  const habits = (await listHabits()).filter((h) => !h.archivedAt);
  const { data: goals } = await supabase
    .from("goals")
    .select("id, title, description, horizon, start_date, target_date, progress, status, completed_at, goal_habits(habit_id)")
    .order("status").order("target_date", { nullsFirst: false });
  const habitName = new Map(habits.map((h) => [h.id, h.name]));
  const opts = habits.map((h) => ({ id: h.id, name: h.name }));

  return (
    <>
      <PageHeader title="Objectivos" description="Define metas de curto, médio e longo prazo e liga-as aos hábitos que te levam lá." />
      <details className="card mb-6">
        <summary className="cursor-pointer font-medium">Novo objectivo</summary>
        <div className="mt-4"><GoalForm habits={opts} values={{ title: "", description: "", horizon: "curto", startDate: today, targetDate: "", progress: 0, status: "activo", habitIds: [] }} /></div>
      </details>
      {!goals?.length ? (
        <EmptyState title="Ainda sem objectivos" text="Um objectivo dá direcção aos teus hábitos. Cria o primeiro acima." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {goals.map((g) => {
            const linked = (g.goal_habits as { habit_id: string }[]).map((x) => x.habit_id);
            const overdue = g.status === "activo" && g.target_date && g.target_date < today;
            return (
              <article key={g.id} className="card">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold">{g.title}</h2>
                  <span className="chip">{STATUS[g.status as keyof typeof STATUS]}</span>
                </div>
                <p className="muted mt-1">
                  {HORIZON[g.horizon as keyof typeof HORIZON]} · início {formatShortDate(g.start_date, profile.locale)}
                  {g.target_date && ` · previsto ${formatShortDate(g.target_date, profile.locale)}`}
                  {overdue && <span className="text-amber-700 dark:text-amber-400"> · prazo ultrapassado</span>}
                </p>
                {g.description && <p className="mt-2 text-sm">{g.description}</p>}
                <div className="mt-3 flex items-center gap-3"><ProgressBar value={g.progress / 100} label={`Progresso de ${g.title}`} /><span className="text-sm tabular-nums">{g.progress}%</span></div>
                {linked.length > 0 && <p className="muted mt-2">Hábitos: {linked.map((id) => habitName.get(id) ?? "arquivado").join(", ")}</p>}
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm font-medium text-brand-700 dark:text-brand-300">Editar</summary>
                  <div className="mt-3">
                    <GoalForm habits={opts} values={{ id: g.id, title: g.title, description: g.description, horizon: g.horizon, startDate: g.start_date, targetDate: g.target_date ?? "", progress: g.progress, status: g.status, habitIds: linked }} />
                    <form action={deleteGoal} className="mt-3"><input type="hidden" name="id" value={g.id} /><button className="btn-ghost text-red-700 dark:text-red-400">Eliminar objectivo</button></form>
                  </div>
                </details>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
