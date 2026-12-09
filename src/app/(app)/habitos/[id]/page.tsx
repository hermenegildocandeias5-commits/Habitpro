import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Archive, ArchiveRestore } from "lucide-react";
import { deleteHabit, setHabitArchived } from "@/app/actions/habits";
import { CompletionControl } from "@/components/completion-control";
import { HabitForm } from "@/components/habit-form";
import { PageHeader, StatCard } from "@/components/ui";
import { getContext, getHabit, listCompletions } from "@/lib/data/queries";
import { addDays, eachDay, formatShortDate, WEEKDAY_SHORT, weekday } from "@/lib/domain/dates";
import { indexCompletions, isDue } from "@/lib/domain/schedule";
import { habitStreak } from "@/lib/domain/streaks";
import { pct, periodTotals } from "@/lib/domain/stats";
import { uuid } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Hábito" };

export default async function HabitPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ guardado?: string }> }) {
  const { id } = await params;
  const { guardado } = await searchParams;
  if (!uuid.safeParse(id).success) notFound();
  const habit = await getHabit(id);
  if (!habit) notFound(); // inexistente OU pertence a outra conta (RLS) — mesma resposta
  const { today, profile } = await getContext();
  const completions = await listCompletions(habit.startDate < today ? habit.startDate : today, today, habit.id);
  const index = indexCompletions(completions);
  const streak = habitStreak(habit, index, today);
  const total = periodTotals([habit], index, habit.startDate, today, today);
  const last30 = periodTotals([habit], index, addDays(today, -29), today, today);
  const history = eachDay(addDays(today, -20), today).reverse().filter((d) => isDue(habit, d) || index.has(`${habit.id}|${d}`));

  return (
    <>
      <PageHeader title={habit.name} description={habit.archivedAt ? "Arquivado — não aparece no dia-a-dia, mas o histórico é preservado." : habit.description || undefined} />
      {guardado && <p role="status" className="mb-4 rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800 dark:bg-brand-900/40 dark:text-brand-200">Hábito guardado.</p>}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Sequência actual" value={streak.current} />
        <StatCard label="Melhor sequência" value={streak.best} />
        <StatCard label="Últimos 30 dias" value={pct(last30.rate)} />
        <StatCard label="Desde o início" value={pct(total.rate)} hint={`${total.done} concluídos`} />
      </section>

      <section className="card mt-6" aria-labelledby="hist">
        <h2 id="hist" className="mb-2 font-semibold">Histórico recente</h2>
        <p className="muted mb-2">Podes corrigir registos anteriores. Todas as alterações ficam guardadas no registo de auditoria.</p>
        <ul className="divide-y divide-gray-100 dark:divide-graphite-700">
          {history.map((d) => {
            const c = completions.find((x) => x.date === d);
            return (
              <li key={d} className="flex flex-wrap items-start justify-between gap-3 py-2">
                <span className="pt-2 text-sm">{WEEKDAY_SHORT[weekday(d)]}, {formatShortDate(d, profile.locale)}{d === today && " (hoje)"}</span>
                <CompletionControl habitId={habit.id} habitName={`${habit.name} em ${d}`} date={d} targetValue={habit.targetValue} unit={habit.unit}
                  server={c ? { status: c.status, value: c.value, note: c.note } : null} />
              </li>
            );
          })}
          {history.length === 0 && <li className="muted py-2">Sem dias programados nas últimas 3 semanas.</li>}
        </ul>
      </section>

      <section className="mt-6" aria-labelledby="editar">
        <h2 id="editar" className="mb-2 font-semibold">Editar</h2>
        <HabitForm values={{
          id: habit.id, name: habit.name, description: habit.description, category: habit.category, frequency: habit.frequency,
          weekdays: habit.weekdays, timeOfDay: habit.timeOfDay ?? "", targetValue: habit.targetValue, unit: habit.unit, startDate: habit.startDate,
        }} />
      </section>

      <section className="card mt-6 flex flex-col gap-4" aria-label="Arquivar ou eliminar">
        <form action={setHabitArchived}>
          <input type="hidden" name="id" value={habit.id} />
          <input type="hidden" name="arquivar" value={habit.archivedAt ? "0" : "1"} />
          <button className="btn-secondary">
            {habit.archivedAt ? <><ArchiveRestore className="h-4 w-4" aria-hidden />Reactivar hábito</> : <><Archive className="h-4 w-4" aria-hidden />Arquivar hábito</>}
          </button>
          <p className="muted mt-1">Arquivar mantém o histórico e as estatísticas até à data de arquivo.</p>
        </form>
        <details>
          <summary className="cursor-pointer text-sm font-medium text-red-700 dark:text-red-400">Eliminar definitivamente</summary>
          <form action={deleteHabit} className="mt-3 flex flex-wrap items-end gap-2">
            <input type="hidden" name="id" value={habit.id} />
            <label className="text-sm">
              <span className="label">Escreve ELIMINAR para confirmar. Todo o histórico deste hábito será apagado.</span>
              <input name="confirmar" className="input" required pattern="ELIMINAR" autoComplete="off" />
            </label>
            <button className="btn-danger">Eliminar</button>
          </form>
        </details>
      </section>
    </>
  );
}
