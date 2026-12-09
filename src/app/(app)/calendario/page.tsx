import Link from "next/link";
import type { Metadata } from "next";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CompletionControl } from "@/components/completion-control";
import { PageHeader } from "@/components/ui";
import { loadHabitData } from "@/lib/data/habit-data";
import { getContext } from "@/lib/data/queries";
import {
  addDays, addMonths, eachDay, endOfMonth, formatLongDate, formatMonth, formatShortDate, isIsoDate, startOfMonth, startOfWeek, WEEKDAY_SHORT, weekday,
} from "@/lib/domain/dates";
import { getCompletion, isDue } from "@/lib/domain/schedule";
import { pct, periodTotals } from "@/lib/domain/stats";

export const metadata: Metadata = { title: "Calendário" };

function tone(rate: number | null) {
  if (rate === null) return "bg-transparent text-gray-400";
  if (rate >= 1) return "bg-brand-600 text-white dark:bg-brand-500";
  if (rate >= 0.5) return "bg-brand-200 text-brand-900 dark:bg-brand-800 dark:text-brand-50";
  if (rate > 0) return "bg-brand-50 text-brand-900 dark:bg-brand-950 dark:text-brand-100";
  return "bg-gray-100 text-gray-600 dark:bg-graphite-800 dark:text-gray-400";
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ vista?: string; data?: string; dia?: string }> }) {
  const sp = await searchParams;
  const { profile } = await getContext();
  const { habits, completions, index, today } = await loadHabitData();
  const view = sp.vista === "semana" ? "semana" : "mes";
  const anchor = sp.data && isIsoDate(sp.data) ? sp.data : today;
  const day = sp.dia && isIsoDate(sp.dia) && sp.dia <= today ? sp.dia : null;
  const link = (p: Record<string, string>) => `/calendario?${new URLSearchParams({ vista: view, data: anchor, ...p })}`;

  let from: string, to: string, prev: string, next: string, title: string;
  if (view === "mes") {
    from = startOfMonth(anchor); to = endOfMonth(anchor);
    prev = addMonths(anchor, -1); next = addMonths(anchor, 1); title = formatMonth(anchor, profile.locale);
  } else {
    from = startOfWeek(anchor); to = addDays(from, 6);
    prev = addDays(from, -7); next = addDays(from, 7); title = `${formatShortDate(from, profile.locale)} – ${formatShortDate(to, profile.locale)}`;
  }
  const period = periodTotals(habits, index, from, to, today);
  const gridStart = startOfWeek(from);
  const gridDays = eachDay(gridStart, addDays(startOfWeek(to), 6));
  const weekDays = eachDay(from, to);
  const dayHabits = day ? habits.filter((h) => isDue(h, day) || getCompletion(index, h.id, day)) : [];
  const weekHabits = habits.filter((h) => weekDays.some((d) => isDue(h, d)));

  return (
    <>
      <PageHeader title="Calendário" description="Histórico de cumprimento. Selecciona um dia para consultar ou corrigir registos." />
      <div className="card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <Link href={link({ data: prev, dia: "" })} className="btn-ghost h-10 w-10 p-0" aria-label="Período anterior"><ChevronLeft className="h-5 w-5" /></Link>
            <h2 className="min-w-44 text-center font-semibold capitalize">{title}</h2>
            <Link href={link({ data: next, dia: "" })} className="btn-ghost h-10 w-10 p-0" aria-label="Período seguinte"><ChevronRight className="h-5 w-5" /></Link>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="muted">{pct(period.rate)} · {period.done}/{period.due}</span>
            <div className="inline-flex rounded-xl border border-gray-200 p-1 dark:border-graphite-700" role="group" aria-label="Vista">
              <Link href={`/calendario?vista=mes&data=${anchor}`} aria-current={view === "mes" ? "page" : undefined} className={`rounded-lg px-3 py-1 ${view === "mes" ? "bg-brand-700 text-white" : ""}`}>Mês</Link>
              <Link href={`/calendario?vista=semana&data=${anchor}`} aria-current={view === "semana" ? "page" : undefined} className={`rounded-lg px-3 py-1 ${view === "semana" ? "bg-brand-700 text-white" : ""}`}>Semana</Link>
            </div>
          </div>
        </div>

        {view === "mes" ? (
          <div role="grid" aria-label={`Calendário de ${title}`}>
            <div role="row" className="grid grid-cols-7 gap-1 text-center text-xs text-gray-500">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => <div role="columnheader" key={d}>{WEEKDAY_SHORT[d]}</div>)}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {gridDays.map((d) => {
                const inMonth = d >= from && d <= to;
                const future = d > today;
                const t = periodTotals(habits, index, d, d, today);
                const label = `${formatLongDate(d, profile.locale)}: ${future ? "futuro" : t.due ? `${t.done} de ${t.due} concluídos` : "sem hábitos"}`;
                const cls = `flex aspect-square flex-col items-center justify-center rounded-xl text-sm tabular-nums ${inMonth ? "" : "opacity-40"} ${future ? "text-gray-300 dark:text-gray-600" : tone(t.rate)} ${d === day ? "ring-2 ring-brand-500" : ""} ${d === today ? "font-bold" : ""}`;
                return future ? (
                  <div key={d} role="gridcell" aria-label={label} className={cls}>{Number(d.slice(8))}</div>
                ) : (
                  <Link key={d} role="gridcell" href={link({ dia: d })} aria-label={label} className={cls}>
                    {Number(d.slice(8))}
                    {t.due > 0 && <span className="text-[10px] opacity-80">{t.done}/{t.due}</span>}
                  </Link>
                );
              })}
            </div>
            <p className="muted mt-3 flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded bg-brand-600" />Todos concluídos</span>
              <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded bg-brand-200" />≥ 50%</span>
              <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded bg-brand-50 ring-1 ring-brand-200" />&lt; 50%</span>
              <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded bg-gray-100" />Nenhum (pendente)</span>
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <caption className="sr-only">Hábitos da semana</caption>
              <thead>
                <tr>
                  <th scope="col" className="py-2 text-left font-medium">Hábito</th>
                  {weekDays.map((d) => <th key={d} scope="col" className={`py-2 text-center font-medium ${d === today ? "text-brand-700 dark:text-brand-300" : ""}`}>{WEEKDAY_SHORT[weekday(d)]} {Number(d.slice(8))}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-graphite-700">
                {weekHabits.map((h) => (
                  <tr key={h.id}>
                    <th scope="row" className="py-2 pr-2 text-left font-normal">{h.name}</th>
                    {weekDays.map((d) => {
                      const c = completions.find((x) => x.habitId === h.id && x.date === d);
                      return (
                        <td key={d} className="py-2 text-center">
                          {isDue(h, d) && d <= today ? (
                            <div className="inline-flex"><CompletionControl compact habitId={h.id} habitName={`${h.name} em ${d}`} date={d} targetValue={h.targetValue} unit={h.unit} server={c ? { status: c.status, value: c.value, note: c.note } : null} /></div>
                          ) : <span className="text-gray-300 dark:text-gray-600" aria-label="Não programado">·</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            {weekHabits.length === 0 && <p className="muted py-4">Sem hábitos programados nesta semana.</p>}
          </div>
        )}
      </div>

      {day && (
        <section className="card mt-6" aria-labelledby="dia">
          <h2 id="dia" className="font-semibold capitalize">{formatLongDate(day, profile.locale)}</h2>
          <ul className="mt-2 divide-y divide-gray-100 dark:divide-graphite-700">
            {dayHabits.map((h) => {
              const c = completions.find((x) => x.habitId === h.id && x.date === day);
              return (
                <li key={h.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div><p className="font-medium">{h.name}</p>{c?.note && <p className="muted">Nota: {c.note}</p>}</div>
                  <CompletionControl habitId={h.id} habitName={`${h.name} em ${day}`} date={day} targetValue={h.targetValue} unit={h.unit} server={c ? { status: c.status, value: c.value, note: c.note } : null} />
                </li>
              );
            })}
            {dayHabits.length === 0 && <li className="muted py-3">Nenhum hábito programado neste dia.</li>}
          </ul>
        </section>
      )}
    </>
  );
}
