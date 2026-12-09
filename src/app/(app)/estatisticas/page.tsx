import type { Metadata } from "next";
import { ArrowDown, ArrowUp } from "lucide-react";
import { CategoryBars, RateTrend } from "@/components/charts";
import { EmptyState, PageHeader, StatCard } from "@/components/ui";
import { loadHabitData } from "@/lib/data/habit-data";
import { getContext } from "@/lib/data/queries";
import { addDays, addMonths, endOfMonth, formatMonth, formatShortDate, startOfMonth, startOfWeek } from "@/lib/domain/dates";
import { habitStreak, overallStreak } from "@/lib/domain/streaks";
import { categoryPerformance, comparePeriods, habitPerformance, pct, periodTotals, rankHabits, rateSeries } from "@/lib/domain/stats";
import { categoryLabel } from "@/lib/domain/types";

export const metadata: Metadata = { title: "Estatísticas" };

function Delta({ value }: { value: number | null }) {
  if (value === null) return <span>sem dados para comparar</span>;
  const Icon = value >= 0 ? ArrowUp : ArrowDown;
  return <span className="inline-flex items-center gap-1"><Icon className="h-3 w-3" aria-hidden />{value >= 0 ? "+" : ""}{value} p.p. face ao período anterior</span>;
}

export default async function StatsPage() {
  const { profile } = await getContext();
  const { habits, index, today } = await loadHabitData();
  if (habits.length === 0) return <><PageHeader title="Estatísticas" /><EmptyState title="Sem dados" text="As estatísticas aparecem quando tiveres hábitos e registos." href="/habitos/novo" cta="Criar hábito" /></>;

  const loc = profile.locale;
  const ws = startOfWeek(today);
  const thisWeek = periodTotals(habits, index, ws, addDays(ws, 6), today);
  const prevWeek = periodTotals(habits, index, addDays(ws, -7), addDays(ws, -1), today);
  const ms = startOfMonth(today);
  const thisMonth = periodTotals(habits, index, ms, endOfMonth(ms), today);
  const prevMonth = periodTotals(habits, index, addMonths(ms, -1), addDays(ms, -1), today);
  const ys = `${today.slice(0, 4)}-01-01`;
  const thisYear = periodTotals(habits, index, ys, `${today.slice(0, 4)}-12-31`, today);
  const overall = overallStreak(habits, index, today);
  const from90 = addDays(today, -89);
  const ranking = rankHabits(habitPerformance(habits, index, from90, today, today));
  const categories = categoryPerformance(habits, index, from90, today, today);
  const bestHabitStreak = Math.max(0, ...habits.map((h) => habitStreak(h, index, today).best));

  const daily = rateSeries(habits, index, today, "dia", 30, (d) => formatShortDate(d, loc));
  const weekly = rateSeries(habits, index, today, "semana", 12, (d) => formatShortDate(d, loc));
  const monthly = rateSeries(habits, index, today, "mes", 12, (d) => formatMonth(d, loc));

  return (
    <>
      <PageHeader title="Estatísticas" description="Todos os valores são calculados a partir dos teus registos. Concluído conta 1; parcial conta a fracção da meta." />
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Esta semana" value={pct(thisWeek.rate)} hint={<Delta value={comparePeriods(thisWeek, prevWeek)} />} />
        <StatCard label="Este mês" value={pct(thisMonth.rate)} hint={<Delta value={comparePeriods(thisMonth, prevMonth)} />} />
        <StatCard label={`Ano ${today.slice(0, 4)}`} value={pct(thisYear.rate)} hint={`${thisYear.done} de ${thisYear.due} concluídos`} />
        <StatCard label="Sequências" value={`${overall.current} / ${overall.best}`} hint={`actual / melhor (global) · melhor num hábito: ${bestHabitStreak}`} />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card"><h2 className="mb-3 font-semibold">Últimos 30 dias</h2><RateTrend data={daily} title="Cumprimento diário nos últimos 30 dias" /></section>
        <section className="card"><h2 className="mb-3 font-semibold">Evolução semanal</h2><RateTrend data={weekly} title="Cumprimento semanal nas últimas 12 semanas" /></section>
        <section className="card"><h2 className="mb-3 font-semibold">Evolução mensal</h2><RateTrend data={monthly} title="Cumprimento mensal nos últimos 12 meses" /></section>
        <section className="card">
          <h2 className="mb-3 font-semibold">Por categoria <span className="muted font-normal">(90 dias)</span></h2>
          {categories.length ? (
            <CategoryBars title="Cumprimento por categoria nos últimos 90 dias" data={categories.map((c) => ({ label: categoryLabel(c.category), rate: c.totals.rate ?? 0, done: c.totals.done, due: c.totals.due }))} />
          ) : <p className="muted">Sem dados.</p>}
        </section>
        <section className="card">
          <h2 className="mb-3 font-semibold">Mais consistentes <span className="muted font-normal">(90 dias)</span></h2>
          <RankList items={ranking.mostConsistent} empty="São necessários pelo menos 3 dias programados por hábito." />
        </section>
        <section className="card">
          <h2 className="mb-3 font-semibold">Com maior dificuldade <span className="muted font-normal">(90 dias)</span></h2>
          <RankList items={ranking.hardest} empty="Ainda não há hábitos suficientes para comparar." />
        </section>
      </div>
    </>
  );
}

function RankList({ items, empty }: { items: ReturnType<typeof rankHabits>["hardest"]; empty: string }) {
  if (!items.length) return <p className="muted">{empty}</p>;
  return (
    <ol className="space-y-2">
      {items.map((p) => (
        <li key={p.habit.id} className="flex items-center justify-between gap-3 text-sm">
          <span>{p.habit.name}</span>
          <span className="tabular-nums text-gray-600 dark:text-gray-300">{pct(p.totals.rate)} · {p.totals.done}/{p.totals.due}</span>
        </li>
      ))}
    </ol>
  );
}
