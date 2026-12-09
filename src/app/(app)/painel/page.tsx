import Link from "next/link";
import type { Metadata } from "next";
import { Flame, Plus, Trophy } from "lucide-react";
import { EmptyState, PageHeader, ProgressBar, StatCard } from "@/components/ui";
import { TodayList } from "@/components/today-list";
import { getContext } from "@/lib/data/queries";
import { loadHabitData } from "@/lib/data/habit-data";
import { addDays, eachDay, formatLongDate, hourInTz, startOfWeek, WEEKDAY_SHORT, weekday } from "@/lib/domain/dates";
import { getCompletion, isDue } from "@/lib/domain/schedule";
import { overallStreak } from "@/lib/domain/streaks";
import { pct, periodTotals } from "@/lib/domain/stats";
import { categoryLabel } from "@/lib/domain/types";
import { ensureSummaries } from "@/lib/data/summaries";

export const metadata: Metadata = { title: "Painel" };

function greeting(hour: number) {
  return hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ mensagem?: string }> }) {
  const { profile, today } = await getContext();
  const { habits, completions, index } = await loadHabitData();
  const { mensagem } = await searchParams;
  const active = habits.filter((h) => !h.archivedAt);
  const dueToday = active.filter((h) => isDue(h, today));
  const doneToday = dueToday.filter((h) => getCompletion(index, h.id, today)?.status === "concluido").length;
  const todayTotals = periodTotals(active, index, today, today, today);
  const streak = overallStreak(habits, index, today);
  const weekStart = startOfWeek(today);
  const week = periodTotals(habits, index, weekStart, addDays(weekStart, 6), today);
  const lastWeek = periodTotals(habits, index, addDays(weekStart, -7), addDays(weekStart, -1), today);
  const days = eachDay(weekStart, addDays(weekStart, 6)).map((d) => ({ d, t: periodTotals(habits, index, d, d, today) }));
  await ensureSummaries(habits, index);

  const name = profile.display_name.split(" ")[0];
  const recentFrom = addDays(today, -7);

  return (
    <>
      {mensagem === "palavra-passe-actualizada" && <p role="status" className="mb-4 rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800 dark:bg-brand-900/40 dark:text-brand-200">Palavra-passe actualizada. As outras sessões foram terminadas.</p>}
      <PageHeader
        title={`${greeting(hourInTz(profile.timezone))}${name ? `, ${name}` : ""}`}
        description={formatLongDate(today, profile.locale)}
        action={<Link href="/habitos/novo" className="btn-primary"><Plus className="h-4 w-4" aria-hidden />Novo hábito</Link>}
      />

      <section aria-label="Resumo do dia" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Hábitos activos" value={active.length} hint={`${dueToday.length} programados hoje`} />
        <StatCard label="Concluídos hoje" value={`${doneToday}/${dueToday.length}`} hint={`${dueToday.length - doneToday} pendentes`} />
        <StatCard label="Sequência actual" value={`${streak.current} dia${streak.current === 1 ? "" : "s"}`} hint="Dias com todos os hábitos cumpridos" icon={<Flame className="h-5 w-5" />} />
        <StatCard label="Melhor sequência" value={`${streak.best} dia${streak.best === 1 ? "" : "s"}`} icon={<Trophy className="h-5 w-5" />} />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="card" aria-labelledby="hoje">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 id="hoje" className="font-semibold">Hoje</h2>
            <span className="text-sm font-medium text-brand-700 tabular-nums dark:text-brand-300">{pct(todayTotals.rate)} cumprido</span>
          </div>
          <ProgressBar value={todayTotals.rate ?? 0} label="Cumprimento de hoje" />
          {active.length === 0 ? (
            <div className="mt-4"><EmptyState title="Ainda não tens hábitos" text="Começa por criar um hábito simples que consigas cumprir todos os dias." href="/habitos/novo" cta="Criar o primeiro hábito" /></div>
          ) : dueToday.length === 0 ? (
            <p className="muted mt-4">Nenhum hábito programado para hoje.</p>
          ) : (
            <TodayList
              today={today}
              displayName={profile.display_name}
              recent={completions.filter((c) => c.date >= recentFrom).map(({ habitId, date, status, value }) => ({ habitId, date, status, value }))}
              habits={dueToday.map((h) => {
                const c = getCompletion(index, h.id, today);
                return {
                  id: h.id, name: h.name, category: h.category, categoryLabel: categoryLabel(h.category), targetValue: h.targetValue, unit: h.unit,
                  timeOfDay: h.timeOfDay, weekdays: h.weekdays, startDate: h.startDate,
                  completion: c ? { status: c.status, value: c.value, note: completions.find((x) => x.habitId === h.id && x.date === today)?.note ?? "" } : null,
                };
              })}
            />
          )}
        </section>

        <section className="card" aria-labelledby="semana">
          <h2 id="semana" className="font-semibold">Esta semana</h2>
          <p className="mt-1 text-3xl font-semibold tabular-nums">{pct(week.rate)}</p>
          <p className="muted">
            {week.done} de {week.due} concluídos
            {lastWeek.rate !== null && week.rate !== null && ` · semana anterior ${pct(lastWeek.rate)}`}
          </p>
          <ul className="mt-4 grid grid-cols-7 gap-1 text-center" aria-label="Cumprimento por dia">
            {days.map(({ d, t }) => (
              <li key={d} className="flex flex-col items-center gap-1">
                <div className="flex h-20 w-full items-end overflow-hidden rounded-lg bg-gray-100 dark:bg-graphite-800">
                  <div className="w-full rounded-lg bg-brand-500" style={{ height: `${Math.round((t.rate ?? 0) * 100)}%` }} title={`${d}: ${pct(t.rate)}`} />
                </div>
                <span className={`text-[11px] ${d === today ? "font-semibold text-brand-700 dark:text-brand-300" : "text-gray-500"}`}>{WEEKDAY_SHORT[weekday(d)]}</span>
                <span className="sr-only">{pct(t.rate)}</span>
              </li>
            ))}
          </ul>
          <Link href="/revisao" className="btn-secondary mt-4 w-full">Ver revisão semanal</Link>
        </section>
      </div>
    </>
  );
}
