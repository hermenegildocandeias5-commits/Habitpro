"use client";

import { useActionState, useState, useSyncExternalStore } from "react";
import { createReminder, deleteAccount, updateNotificationPrefs, updateProfile } from "@/app/actions/settings";
import { initialState } from "@/app/actions/types";
import { WEEKDAY_SHORT } from "@/lib/domain/dates";
import { FieldError, FormMessage } from "./ui";
import { useSync } from "./sync-provider";

const ZONES = ["Africa/Luanda", "Africa/Maputo", "Africa/Lagos", "Africa/Johannesburg", "Atlantic/Cape_Verde", "Africa/Bissau", "Africa/Sao_Tome", "Europe/Lisbon", "America/Sao_Paulo", "Asia/Dili", "UTC"];

export function ProfileForm({ values }: { values: { displayName: string; email: string; timezone: string; locale: string; theme: string } }) {
  const [state, action, pending] = useActionState(updateProfile, initialState);
  const e = state.errors ?? {};
  const zones = ZONES.includes(values.timezone) ? ZONES : [values.timezone, ...ZONES];
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2"><FormMessage ok={state.ok} message={state.message} /></div>
      <label><span className="label">Nome</span><input name="displayName" className="input" maxLength={60} defaultValue={values.displayName} required /><FieldError message={e.displayName} /></label>
      <label><span className="label">Email</span><input className="input" value={values.email} disabled readOnly /></label>
      <label><span className="label">Fuso horário</span>
        <select name="timezone" className="input" defaultValue={values.timezone}>{zones.map((z) => <option key={z} value={z}>{z.replace("_", " ")}</option>)}</select>
        <FieldError message={e.timezone} />
      </label>
      <label><span className="label">Idioma e formato</span>
        <select name="locale" className="input" defaultValue={values.locale}>
          <option value="pt-AO">Português (Angola)</option><option value="pt-PT">Português (Portugal)</option><option value="pt-BR">Português (Brasil)</option>
        </select>
      </label>
      <fieldset className="sm:col-span-2">
        <legend className="label">Tema</legend>
        <div className="flex gap-2">
          {[["sistema", "Automático"], ["claro", "Claro"], ["escuro", "Escuro"]].map(([v, l]) => (
            <label key={v} className="has-checked:border-brand-600 has-checked:bg-brand-50 dark:has-checked:bg-brand-900/40 flex min-h-10 cursor-pointer items-center rounded-xl border border-gray-300 px-3 text-sm dark:border-graphite-700">
              <input type="radio" name="theme" value={v} defaultChecked={values.theme === v} className="sr-only" />{l}
            </label>
          ))}
        </div>
      </fieldset>
      <div><button className="btn-primary" disabled={pending}>Guardar perfil</button></div>
    </form>
  );
}

export function NotificationForm({ values }: { values: { notificationsEnabled: boolean; notifyDailySummary: boolean; notifyWeeklySummary: boolean } }) {
  const [state, action, pending] = useActionState(updateNotificationPrefs, initialState);
  // Permissão lida do navegador; "asked" força nova leitura depois de pedir.
  const [asked, setAsked] = useState(0);
  const permission = useSyncExternalStore(
    () => () => undefined,
    () => ("Notification" in window ? Notification.permission : "indisponível") + "|" + asked,
    () => "indisponível|0",
  ).split("|")[0];
  const ask = async () => {
    await Notification.requestPermission();
    setAsked((n) => n + 1);
  };
  const test = async () => {
    const reg = await navigator.serviceWorker?.getRegistration();
    const opts = { body: "As notificações deste dispositivo estão a funcionar.", icon: "/icons/icon-192.png" };
    if (reg) await reg.showNotification("HABITPRO", opts); else new Notification("HABITPRO", opts);
  };
  const label = { granted: "permitidas", denied: "bloqueadas no navegador", default: "ainda não pedidas", "indisponível": "não suportadas neste navegador" }[permission] ?? permission;
  return (
    <form action={action} className="grid gap-3">
      <FormMessage ok={state.ok} message={state.message} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notificationsEnabled" defaultChecked={values.notificationsEnabled} className="accent-brand-700" />Lembretes no dispositivo</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notifyDailySummary" defaultChecked={values.notifyDailySummary} className="accent-brand-700" />Resumo diário (na caixa de notificações da aplicação)</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notifyWeeklySummary" defaultChecked={values.notifyWeeklySummary} className="accent-brand-700" />Resumo semanal (na caixa de notificações da aplicação)</label>
      <p className="muted">Permissão deste dispositivo: <strong>{label}</strong>.{" "}
        Os lembretes só são mostrados enquanto o HABITPRO estiver aberto (separador ou aplicação instalada). Esta versão não envia notificações push com a aplicação fechada.</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={pending}>Guardar preferências</button>
        {permission === "default" && <button type="button" className="btn-secondary" onClick={ask}>Permitir notificações</button>}
        {permission === "granted" && <button type="button" className="btn-secondary" onClick={test}>Testar notificação</button>}
      </div>
    </form>
  );
}

export function ReminderForm({ habits }: { habits: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createReminder, initialState);
  const e = state.errors ?? {};
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-3">
      <div className="sm:col-span-3"><FormMessage ok={state.ok} message={state.message} /></div>
      <label><span className="label">Hábito</span>
        <select name="habitId" className="input"><option value="">Geral</option>{habits.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select>
      </label>
      <label><span className="label">Texto (opcional)</span><input name="label" className="input" maxLength={80} /></label>
      <label><span className="label">Hora</span><input type="time" name="timeOfDay" className="input" required defaultValue="08:00" /><FieldError message={e.timeOfDay} /></label>
      <fieldset className="sm:col-span-3">
        <legend className="label">Dias</legend>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <label key={d} className="has-checked:border-brand-600 has-checked:bg-brand-50 dark:has-checked:bg-brand-900/40 flex min-h-10 cursor-pointer items-center rounded-xl border border-gray-300 px-3 text-sm dark:border-graphite-700">
              <input type="checkbox" name="weekdays" value={d} defaultChecked className="sr-only" />{WEEKDAY_SHORT[d]}
            </label>
          ))}
        </div>
        <FieldError message={e.weekdays} />
      </fieldset>
      <div><button className="btn-primary" disabled={pending}>Adicionar lembrete</button></div>
    </form>
  );
}

export function FailedSyncList() {
  const { failed, pending, discard, syncNow } = useSync();
  if (!failed.length && !pending) return <p className="muted">Todos os registos deste dispositivo estão sincronizados.</p>;
  return (
    <div className="grid gap-2 text-sm">
      {pending > 0 && <p>{pending} registo(s) aguardam envio. <button type="button" className="font-medium text-brand-700 underline dark:text-brand-300" onClick={syncNow}>Sincronizar agora</button></p>}
      {failed.map((f) => (
        <div key={f.opId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-red-50 px-3 py-2 dark:bg-red-950/40">
          <span>Registo de {f.op.payload.date} rejeitado: {f.error}</span>
          <button type="button" className="btn-ghost text-xs" onClick={() => discard(f.opId)}>Descartar</button>
        </div>
      ))}
    </div>
  );
}

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState(deleteAccount, initialState);
  const e = state.errors ?? {};
  return (
    <form action={action} className="grid gap-3 sm:max-w-md">
      <FormMessage ok={state.ok} message={state.message} />
      <p className="text-sm">Esta acção é <strong>irreversível</strong>. Todos os hábitos, registos, objectivos, diário, sessões e conquistas serão eliminados. Exporta os teus dados antes, se quiseres guardá-los.</p>
      <label><span className="label">Palavra-passe actual</span><input type="password" name="password" className="input" autoComplete="current-password" required /><FieldError message={e.password} /></label>
      <label><span className="label">Escreve ELIMINAR</span><input name="confirmar" className="input" autoComplete="off" required /><FieldError message={e.confirmar} /></label>
      <div><button className="btn-danger" disabled={pending}>{pending ? "A eliminar…" : "Eliminar conta e todos os dados"}</button></div>
    </form>
  );
}
