"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { loadSnapshot, type Snapshot } from "@/lib/offline/snapshot";
import { isDue } from "@/lib/domain/schedule";
import { todayInTz } from "@/lib/domain/dates";
import { CompletionControl } from "./completion-control";
import { SyncProvider, SyncStatus } from "./sync-provider";

export function OfflineToday() {
  const [snap, setSnap] = useState<Snapshot | null | undefined>(undefined);
  useEffect(() => {
    loadSnapshot().then((s) => setSnap(s ?? null)).catch(() => setSnap(null));
  }, []);

  if (snap === undefined) return <p className="muted">A carregar…</p>;
  if (snap === null) {
    return (
      <div className="card text-center">
        <WifiOff className="mx-auto h-8 w-8 text-gray-400" aria-hidden />
        <h1 className="mt-3 text-lg font-semibold">Sem ligação à internet</h1>
        <p className="muted mt-1">Ainda não há hábitos guardados neste dispositivo. Abre o painel com ligação pelo menos uma vez para poderes usar o modo offline.</p>
      </div>
    );
  }
  // A data é a do dispositivo; se o fuso do perfil for diferente, a BD aceita até +1 dia de diferença.
  const today = todayInTz(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const habits = snap.habits.filter((h) => isDue({ ...h, category: "outros", archivedOn: null }, today));
  return (
    <SyncProvider userId={snap.userId}>
      <div className="card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-semibold">Hoje (modo offline)</h1>
            <p className="muted">Dados guardados a {new Date(snap.savedAt).toLocaleString("pt-AO")}. Os registos ficam neste dispositivo até serem sincronizados.</p>
          </div>
          <SyncStatus />
        </div>
        {habits.length === 0 ? <p className="muted">Nenhum hábito programado para hoje.</p> : (
          <ul className="divide-y divide-gray-100 dark:divide-graphite-700">
            {habits.map((h) => {
              const c = snap.completions.find((x) => x.habitId === h.id && x.date === today);
              return (
                <li key={h.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div><p className="font-medium">{h.name}</p><p className="muted">meta {h.targetValue}{h.unit ? ` ${h.unit}` : ""}</p></div>
                  <CompletionControl habitId={h.id} habitName={h.name} date={today} targetValue={h.targetValue} unit={h.unit} server={c ? { status: c.status, value: c.value, note: "" } : null} />
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </SyncProvider>
  );
}
