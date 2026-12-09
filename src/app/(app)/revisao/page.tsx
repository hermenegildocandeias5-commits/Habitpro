import Link from "next/link";
import type { Metadata } from "next";
import { ChevronLeft, ChevronRight, Lightbulb } from "lucide-react";
import { PageHeader, StatCard } from "@/components/ui";
import { loadHabitData } from "@/lib/data/habit-data";
import { getContext } from "@/lib/data/queries";
import { addDays, formatShortDate, isIsoDate, startOfWeek } from "@/lib/domain/dates";
import { buildWeeklyReview } from "@/lib/domain/review";
import { comparePeriods, pct } from "@/lib/domain/stats";

export const metadata: Metadata = { title: "Revisão semanal" };

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ semana?: string }> }) {
  const { supabase, profile } = await getContext();
  const { habits, index, today } = await loadHabitData();
  const sp = await searchParams;
  const weekStart = startOfWeek(sp.semana && isIsoDate(sp.semana) && sp.semana <= today ? sp.semana : today);
  const weekEnd = addDays(weekStart, 6);
  const [{ data: goals }, { data: diary }] = await Promise.all([
    supabase.from("goals").select("title, completed_at").eq("status", "concluido").not("completed_at", "is", null),
    supabase.from("diary_entries").select("entry_date, difficulties, missed_reasons").gte("entry_date", weekStart).lte("entry_date", weekEnd),
  ]);
  const review = buildWeeklyReview({
    habits, index, weekStart, today,
    goalsCompleted: (goals ?? []).map((g) => ({ title: g.title, completedOn: String(g.completed_at).slice(0, 10) })).filter((g) => g.completedOn >= weekStart && g.completedOn <= weekEnd),
    diary: (diary ?? []).map((d) => ({ date: d.entry_date, difficulties: d.difficulties, missedReasons: d.missed_reasons })),
  });
  const loc = profile.locale;
  const delta = comparePeriods(review.totals, review.previous);

  return (
    <>
      <PageHeader title="Revisão semanal" description="Gerada automaticamente a partir dos teus registos." />
      <div className="mb-4 flex items-center gap-1">
        <Link href={`/revisao?semana=${addDays(weekStart, -7)}`} className="btn-ghost h-10 w-10 p-0" aria-label="Semana anterior"><ChevronLeft className="h-5 w-5" /></Link>
        <h2 className="font-semibold">{formatShortDate(weekStart, loc)} – {formatShortDate(weekEnd, loc)}</h2>
        {weekEnd < today && <Link href={`/revisao?semana=${addDays(weekStart, 7)}`} className="btn-ghost h-10 w-10 p-0" aria-label="Semana seguinte"><ChevronRight className="h-5 w-5" /></Link>}
      </div>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Cumprimento semanal" value={pct(review.totals.rate)} hint={delta === null ? undefined : `${delta >= 0 ? "+" : ""}${delta} p.p. vs semana anterior`} />
        <StatCard label="Concluídos" value={`${review.totals.done}/${review.totals.due}`} />
        <StatCard label="Parciais" value={review.totals.partial} />
        <StatCard label="Objectivos alcançados" value={review.goalsCompleted.length} />
      </section>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card lg:col-span-2" aria-labelledby="sug">
          <h2 id="sug" className="mb-3 flex items-center gap-2 font-semibold"><Lightbulb className="h-5 w-5 text-brand-600" aria-hidden />Sugestões para a próxima semana</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm">{review.suggestions.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
        <List title="Hábitos mais cumpridos" items={review.best.map((p) => [p.habit.name, `${pct(p.totals.rate)} · ${p.totals.done}/${p.totals.due}`])} />
        <List title="Hábitos menos cumpridos" items={review.worst.map((p) => [p.habit.name, `${pct(p.totals.rate)} · ${p.totals.done}/${p.totals.due}`])} />
        <List title="Objectivos alcançados" items={review.goalsCompleted.map((g) => [g.title, formatShortDate(g.completedOn, loc)])} />
        <section className="card">
          <h2 className="mb-2 font-semibold">Dificuldades registadas no diário</h2>
          {review.difficulties.length ? (
            <ul className="space-y-3 text-sm">
              {review.difficulties.map((d) => (
                <li key={d.date}><p className="font-medium">{formatShortDate(d.date, loc)}</p>
                  {d.difficulties && <p>{d.difficulties}</p>}{d.missedReasons && <p className="muted">Motivos: {d.missedReasons}</p>}</li>
              ))}
            </ul>
          ) : <p className="muted">Sem dificuldades registadas nesta semana.</p>}
        </section>
      </div>
    </>
  );
}

function List({ title, items }: { title: string; items: [string, string][] }) {
  return (
    <section className="card">
      <h2 className="mb-2 font-semibold">{title}</h2>
      {items.length ? <ul className="space-y-1 text-sm">{items.map(([a, b]) => <li key={a} className="flex justify-between gap-3"><span>{a}</span><span className="tabular-nums text-gray-600 dark:text-gray-300">{b}</span></li>)}</ul> : <p className="muted">Sem dados nesta semana.</p>}
    </section>
  );
}
