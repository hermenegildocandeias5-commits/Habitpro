import Link from "next/link";
import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { deleteDiaryEntry } from "@/app/actions/diary";
import { DiaryForm } from "@/components/diary-form";
import { PageHeader } from "@/components/ui";
import { getContext } from "@/lib/data/queries";
import { formatLongDate, formatShortDate, isIsoDate } from "@/lib/domain/dates";

export const metadata: Metadata = { title: "Diário" };

export default async function DiaryPage({ searchParams }: { searchParams: Promise<{ data?: string }> }) {
  const { supabase, today, profile } = await getContext();
  const sp = await searchParams;
  const date = sp.data && isIsoDate(sp.data) && sp.data <= today ? sp.data : today;
  const [{ data: entry }, { data: list }] = await Promise.all([
    supabase.from("diary_entries").select("*").eq("entry_date", date).maybeSingle(),
    supabase.from("diary_entries").select("entry_date, reflection").order("entry_date", { ascending: false }).limit(30),
  ]);

  return (
    <>
      <PageHeader title="Diário pessoal" description={formatLongDate(date, profile.locale)} />
      <p className="mb-4 flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300"><Lock className="h-4 w-4" aria-hidden />Privado: apenas tu tens acesso. Nunca é partilhado nem analisado por serviços externos.</p>
      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <div>
          <DiaryForm maxDate={today} values={{
            entryDate: date, reflection: entry?.reflection ?? "", learnings: entry?.learnings ?? "", wins: entry?.wins ?? "",
            difficulties: entry?.difficulties ?? "", missedReasons: entry?.missed_reasons ?? "", tomorrowPlan: entry?.tomorrow_plan ?? "", mood: entry?.mood ?? null,
          }} />
          {entry && (
            <form action={deleteDiaryEntry} className="mt-3">
              <input type="hidden" name="entryDate" value={date} />
              <button className="btn-ghost text-red-700 dark:text-red-400">Eliminar esta entrada</button>
            </form>
          )}
        </div>
        <aside className="card h-fit" aria-labelledby="entradas">
          <h2 id="entradas" className="mb-2 font-semibold">Entradas recentes</h2>
          {list?.length ? (
            <ul className="space-y-1">
              {list.map((e) => (
                <li key={e.entry_date}>
                  <Link href={`/diario?data=${e.entry_date}`} aria-current={e.entry_date === date ? "page" : undefined} className={`block rounded-lg px-2 py-1.5 text-sm hover:bg-gray-50 dark:hover:bg-graphite-800 ${e.entry_date === date ? "bg-brand-50 dark:bg-brand-900/40" : ""}`}>
                    <span className="font-medium">{formatShortDate(e.entry_date, profile.locale)}</span>
                    <span className="muted block truncate">{e.reflection || "—"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="muted">Ainda não escreveste no diário.</p>}
        </aside>
      </div>
    </>
  );
}
