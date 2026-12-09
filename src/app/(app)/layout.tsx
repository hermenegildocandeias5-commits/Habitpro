import Link from "next/link";
import { Bell } from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";
import { BottomNav, SideNav } from "@/components/nav";
import { Logo } from "@/components/logo";
import { ReminderScheduler } from "@/components/reminder-scheduler";
import { SyncProvider, SyncStatus } from "@/components/sync-provider";
import { getContext } from "@/lib/data/queries";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, profile, supabase } = await getContext();
  const [{ count: unread }, { data: reminders }] = await Promise.all([
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    supabase.from("reminders").select("id, label, time_of_day, weekdays, habit_id, habits(name)").eq("enabled", true),
  ]);

  return (
    <SyncProvider userId={user.id}>
      <div className="lg:grid lg:min-h-dvh lg:grid-cols-[260px_1fr]">
        <aside className="hidden border-r border-gray-200 bg-white p-4 lg:flex lg:flex-col lg:gap-6 dark:border-graphite-700 dark:bg-graphite-900">
          <Link href="/painel"><Logo withSlogan /></Link>
          <SideNav />
          <div className="mt-auto"><SignOutButton /></div>
        </aside>
        <div className="min-w-0">
          <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-gray-200 bg-white/90 px-4 py-3 backdrop-blur lg:px-8 dark:border-graphite-700 dark:bg-graphite-900/90">
            <Link href="/painel" className="lg:hidden"><Logo /></Link>
            <div className="hidden text-sm text-gray-500 lg:block dark:text-gray-400">{profile.display_name || user.email}</div>
            <div className="flex items-center gap-2">
              <SyncStatus />
              <Link href="/notificacoes" className="btn-ghost relative h-10 w-10 p-0" aria-label={`Notificações${unread ? `, ${unread} por ler` : ""}`}>
                <Bell className="h-5 w-5" aria-hidden />
                {!!unread && <span className="absolute top-1 right-1 min-w-4 rounded-full bg-brand-600 px-1 text-[10px] leading-4 text-white">{unread > 9 ? "9+" : unread}</span>}
              </Link>
            </div>
          </header>
          <main id="conteudo" className="mx-auto max-w-6xl px-4 pt-6 pb-28 lg:px-8 lg:pb-10">{children}</main>
        </div>
      </div>
      <BottomNav />
      <ReminderScheduler
        enabled={profile.notifications_enabled}
        timeZone={profile.timezone}
        reminders={(reminders ?? []).map((r) => ({
          id: r.id,
          label: r.label || (r.habits as unknown as { name: string } | null)?.name || "Lembrete",
          time: String(r.time_of_day).slice(0, 5),
          weekdays: r.weekdays as number[],
        }))}
      />
    </SyncProvider>
  );
}
