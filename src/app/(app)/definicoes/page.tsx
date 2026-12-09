import type { Metadata } from "next";
import { Download } from "lucide-react";
import { deleteReminder, toggleReminder } from "@/app/actions/settings";
import { signOut } from "@/app/actions/auth";
import { DeleteAccountForm, FailedSyncList, NotificationForm, ProfileForm, ReminderForm } from "@/components/settings-forms";
import { PageHeader } from "@/components/ui";
import { getContext, listHabits } from "@/lib/data/queries";
import { WEEKDAY_SHORT } from "@/lib/domain/dates";
import { EXPORT_DATASETS } from "@/lib/export";

export const metadata: Metadata = { title: "Definições" };

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return <section className="card" aria-labelledby={id}><h2 id={id} className="mb-3 font-semibold">{title}</h2>{children}</section>;
}

export default async function SettingsPage() {
  const { profile, user, supabase } = await getContext();
  const habits = (await listHabits()).filter((h) => !h.archivedAt).map((h) => ({ id: h.id, name: h.name }));
  const { data: reminders } = await supabase.from("reminders").select("id, label, time_of_day, weekdays, enabled, habits(name)").order("time_of_day");
  return (
    <>
      <PageHeader title="Perfil e definições" />
      <div className="grid gap-6">
        <Section id="perfil" title="Perfil">
          <ProfileForm values={{ displayName: profile.display_name, email: user.email, timezone: profile.timezone, locale: profile.locale, theme: profile.theme }} />
        </Section>
        <Section id="notif" title="Notificações">
          <NotificationForm values={{ notificationsEnabled: profile.notifications_enabled, notifyDailySummary: profile.notify_daily_summary, notifyWeeklySummary: profile.notify_weekly_summary }} />
        </Section>
        <Section id="lembretes" title="Lembretes">
          {reminders?.length ? (
            <ul className="mb-4 divide-y divide-gray-100 dark:divide-graphite-700">
              {reminders.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span><strong className="tabular-nums">{String(r.time_of_day).slice(0, 5)}</strong> · {r.label || (r.habits as unknown as { name: string } | null)?.name || "Geral"} · {(r.weekdays as number[]).map((d) => WEEKDAY_SHORT[d]).join(", ")}{!r.enabled && " (desactivado)"}</span>
                  <span className="flex gap-1">
                    <form action={toggleReminder}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="enabled" value={r.enabled ? "0" : "1"} /><button className="btn-ghost text-xs">{r.enabled ? "Desactivar" : "Activar"}</button></form>
                    <form action={deleteReminder}><input type="hidden" name="id" value={r.id} /><button className="btn-ghost text-xs text-red-700 dark:text-red-400">Remover</button></form>
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="muted mb-4">Sem lembretes.</p>}
          <ReminderForm habits={habits} />
        </Section>
        <Section id="sync" title="Sincronização deste dispositivo"><FailedSyncList /></Section>
        <Section id="export" title="Exportar os meus dados">
          <p className="muted mb-3">A exportação é uma cópia de segurança pessoal — guarda-a num local seguro. A sincronização entre dispositivos não substitui uma cópia independente.</p>
          <div className="flex flex-wrap gap-2">
            <a href="/api/export?formato=json" className="btn-primary" download><Download className="h-4 w-4" aria-hidden />Tudo (JSON)</a>
            {Object.keys(EXPORT_DATASETS).map((k) => <a key={k} href={`/api/export?formato=csv&dados=${k}`} className="btn-secondary" download>{k.replace("_", " ")} (CSV)</a>)}
          </div>
        </Section>
        <Section id="sessoes" title="Sessões">
          <p className="muted mb-3">Se usaste o HABITPRO num dispositivo que já não controlas, termina todas as sessões.</p>
          <form action={signOut}><input type="hidden" name="todas" value="1" /><button className="btn-secondary">Terminar sessão em todos os dispositivos</button></form>
        </Section>
        <Section id="eliminar" title="Eliminar conta"><DeleteAccountForm /></Section>
      </div>
    </>
  );
}
