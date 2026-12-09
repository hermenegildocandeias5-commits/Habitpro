import type { Metadata } from "next";
import { FocusTimer } from "@/components/focus-timer";
import { PageHeader, StatCard } from "@/components/ui";
import { getContext, listHabits } from "@/lib/data/queries";
import { uuid } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Modo foco" };

export default async function FocusPage({ searchParams }: { searchParams: Promise<{ habito?: string }> }) {
  const { supabase } = await getContext();
  const habits = (await listHabits()).filter((h) => !h.archivedAt).map((h) => ({ id: h.id, name: h.name }));
  const { habito } = await searchParams;
  const { data: sessions } = await supabase.from("focus_sessions").select("id, actual_seconds, status, started_at, habit_id").order("started_at", { ascending: false }).limit(200);
  const all = sessions ?? [];
  const completed = all.filter((s) => s.status === "concluida").length;
  const minutes = Math.round(all.reduce((a, s) => a + s.actual_seconds, 0) / 60);
  return (
    <>
      <PageHeader title="Modo foco" description="Um espaço simples para te concentrares numa única tarefa." />
      <FocusTimer habits={habits} initialHabit={habito && uuid.safeParse(habito).success ? habito : undefined} />
      <section className="mx-auto mt-6 grid max-w-lg grid-cols-2 gap-3">
        <StatCard label="Sessões concluídas" value={completed} hint="últimas 200 sessões" />
        <StatCard label="Minutos de foco" value={minutes} hint="últimas 200 sessões" />
      </section>
    </>
  );
}
