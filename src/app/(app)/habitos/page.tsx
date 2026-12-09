import Link from "next/link";
import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui";
import { loadHabitData } from "@/lib/data/habit-data";
import { habitStreak } from "@/lib/domain/streaks";
import { pct, periodTotals } from "@/lib/domain/stats";
import { addDays, WEEKDAY_SHORT } from "@/lib/domain/dates";
import { categoryLabel } from "@/lib/domain/types";
import type { Habit } from "@/lib/data/queries";

export const metadata: Metadata = { title: "Hábitos" };

function schedule(h: Habit) {
  return h.frequency === "diaria" ? "Todos os dias" : h.weekdays.map((d) => WEEKDAY_SHORT[d]).join(", ");
}

export default async function HabitsPage({ searchParams }: { searchParams: Promise<{ eliminado?: string }> }) {
  const { habits, index, today } = await loadHabitData();
  const { eliminado } = await searchParams;
  const active = habits.filter((h) => !h.archivedAt);
  const archived = habits.filter((h) => h.archivedAt);

  const row = (h: Habit) => {
    const s = habitStreak(h, index, today);
    const t = periodTotals([h], index, addDays(today, -29), today, today);
    return (
      <li key={h.id}>
        <Link href={`/habitos/${h.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-2 py-3 hover:bg-gray-50 dark:hover:bg-graphite-800">
          <div className="min-w-0">
            <p className="font-medium">{h.name}</p>
            <p className="muted">{categoryLabel(h.category)} · {schedule(h)}{h.timeOfDay ? ` · ${h.timeOfDay}` : ""}</p>
          </div>
          <div className="flex gap-4 text-right text-sm tabular-nums">
            <div><p className="font-semibold">{s.current}</p><p className="muted text-xs">sequência</p></div>
            <div><p className="font-semibold">{pct(t.rate)}</p><p className="muted text-xs">30 dias</p></div>
          </div>
        </Link>
      </li>
    );
  };

  return (
    <>
      <PageHeader title="Hábitos" description="Cria, organiza e acompanha os teus hábitos." action={<Link href="/habitos/novo" className="btn-primary"><Plus className="h-4 w-4" aria-hidden />Novo hábito</Link>} />
      {eliminado && <p role="status" className="mb-4 rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800 dark:bg-brand-900/40 dark:text-brand-200">Hábito eliminado.</p>}
      {active.length === 0 ? (
        <EmptyState title="Sem hábitos activos" text="Cria um hábito para começares a acompanhar a tua evolução." href="/habitos/novo" cta="Criar hábito" />
      ) : (
        <section className="card"><ul className="divide-y divide-gray-100 dark:divide-graphite-700">{active.map(row)}</ul></section>
      )}
      {archived.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 font-semibold text-gray-700 dark:text-gray-300">Arquivados</h2>
          <div className="card opacity-80"><ul className="divide-y divide-gray-100 dark:divide-graphite-700">{archived.map(row)}</ul></div>
        </section>
      )}
    </>
  );
}
