import type { Metadata } from "next";
import { markNotificationsRead } from "@/app/actions/settings";
import { EmptyState, PageHeader } from "@/components/ui";
import { getContext } from "@/lib/data/queries";

export const metadata: Metadata = { title: "Notificações" };

export default async function NotificationsPage() {
  const { supabase, profile } = await getContext();
  const { data } = await supabase.from("notifications").select("id, title, body, read_at, created_at").order("created_at", { ascending: false }).limit(50);
  const fmt = new Intl.DateTimeFormat(profile.locale, { dateStyle: "medium", timeStyle: "short", timeZone: profile.timezone });
  return (
    <>
      <PageHeader title="Notificações" description="Resumos e avisos dentro da aplicação."
        action={data?.some((n) => !n.read_at) ? <form action={markNotificationsRead}><button className="btn-secondary">Marcar todas como lidas</button></form> : undefined} />
      {!data?.length ? <EmptyState title="Sem notificações" text="Os resumos diário e semanal aparecem aqui quando houver registos." /> : (
        <ul className="card divide-y divide-gray-100 dark:divide-graphite-700">
          {data.map((n) => (
            <li key={n.id} className="flex items-start justify-between gap-3 py-3">
              <div>
                <p className={`font-medium ${n.read_at ? "text-gray-600 dark:text-gray-400" : ""}`}>{!n.read_at && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-brand-600" aria-label="Por ler" />}{n.title}</p>
                {n.body && <p className="muted">{n.body}</p>}
                <p className="mt-1 text-xs text-gray-400">{fmt.format(new Date(n.created_at))}</p>
              </div>
              {!n.read_at && <form action={markNotificationsRead}><input type="hidden" name="id" value={n.id} /><button className="btn-ghost text-xs">Marcar como lida</button></form>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
