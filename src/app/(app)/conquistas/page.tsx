import type { Metadata } from "next";
import { icons, Lock } from "lucide-react";
import { PageHeader, ProgressBar, StatCard } from "@/components/ui";
import { getContext, getMetrics } from "@/lib/data/queries";
import { computePoints, levelInfo, levelTitle, type UserMetrics } from "@/lib/domain/gamification";
import { formatShortDate } from "@/lib/domain/dates";

export const metadata: Metadata = { title: "Conquistas" };

function iconFor(name: string) {
  const key = name.split("-").map((p) => p[0].toUpperCase() + p.slice(1)).join("") as keyof typeof icons;
  return icons[key] ?? icons.Award;
}

export default async function AchievementsPage() {
  const { supabase, profile } = await getContext();
  await supabase.rpc("evaluate_my_achievements"); // garante que o estado está actualizado
  const [metrics, { data: catalog }, { data: earned }] = await Promise.all([
    getMetrics(),
    supabase.from("achievements").select("*").order("sort_order"),
    supabase.from("user_achievements").select("achievement_code, earned_at"),
  ]);
  const earnedMap = new Map((earned ?? []).map((e) => [e.achievement_code, e.earned_at as string]));
  const points = computePoints(metrics);
  const lvl = levelInfo(points);

  return (
    <>
      <PageHeader title="Conquistas" description="Um sistema pessoal de motivação. Sem rankings nem competição: só tu contra o teu passado." />
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Nível" value={`${lvl.level} · ${levelTitle(lvl.level)}`} />
        <StatCard label="Pontos" value={points} hint={`faltam ${lvl.next - points} para o nível ${lvl.level + 1}`} />
        <StatCard label="Medalhas" value={`${earnedMap.size}/${catalog?.length ?? 0}`} />
        <StatCard label="Melhor sequência" value={metrics.best_streak} hint="dias programados seguidos" />
      </section>
      <div className="card mt-4"><ProgressBar value={lvl.progress} label="Progresso para o próximo nível" /><p className="muted mt-2">Falhar um dia nunca te tira pontos nem níveis. A sequência recomeça, mas o progresso fica.</p></div>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(catalog ?? []).map((a) => {
          const at = earnedMap.get(a.code);
          const Icon = at ? iconFor(a.icon) : Lock;
          const current = Number(metrics[a.metric as keyof UserMetrics] ?? 0);
          return (
            <li key={a.code} className={`card flex gap-3 ${at ? "" : "opacity-70"}`}>
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${at ? "bg-brand-700 text-white" : "bg-gray-100 text-gray-400 dark:bg-graphite-800"}`}><Icon className="h-5 w-5" aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{a.title} <span className="sr-only">{at ? "(obtida)" : "(por obter)"}</span></p>
                <p className="muted">{a.description}</p>
                {at ? <p className="mt-1 text-xs text-brand-700 dark:text-brand-300">Obtida a {formatShortDate(at.slice(0, 10), profile.locale)} · +{a.points} pts</p>
                  : <div className="mt-2"><ProgressBar value={Math.min(1, current / a.threshold)} label={`Progresso em ${a.title}`} /><p className="mt-1 text-xs text-gray-500">{Math.min(current, a.threshold)}/{a.threshold}</p></div>}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
