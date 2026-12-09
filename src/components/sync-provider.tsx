"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { CompletionStatus } from "@/lib/domain/types";
import { enqueue, failedOps, flush, pendingOps, subscribe, discardFailed, type FailedOp } from "@/lib/offline/queue";
import type { SyncOp } from "@/lib/validation/schemas";

export type LocalState = { status: CompletionStatus; value: number; note: string } | null;

interface SyncContextValue {
  userId: string;
  online: boolean;
  syncing: boolean;
  pending: number;
  failed: FailedOp[];
  lastSyncedAt: Date | null;
  error: string | null;
  /** Alterações locais ainda não reflectidas nos dados do servidor (habitId|data → estado; null = removido). */
  overrides: Map<string, LocalState>;
  record: (habitId: string, date: string, state: LocalState) => Promise<void>;
  syncNow: () => Promise<void>;
  discard: (opId: string) => Promise<void>;
}

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

const SyncContext = createContext<SyncContextValue | null>(null);

export function useSync() {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error("useSync fora de SyncProvider");
  return ctx;
}

function opToState(op: SyncOp): LocalState {
  return op.type === "completion.upsert" ? { status: op.payload.status, value: op.payload.value, note: op.payload.note } : null;
}

export function SyncProvider({ userId, children }: { userId: string; children: React.ReactNode }) {
  const router = useRouter();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [syncing, setSyncing] = useState(false);
  const [pending, setPending] = useState(0);
  const [failed, setFailed] = useState<FailedOp[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Map<string, LocalState>>(new Map());
  const flushing = useRef(false);

  const refreshCounts = useCallback(async () => {
    try {
      const ops = await pendingOps(userId);
      setPending(ops.length);
      setFailed(await failedOps(userId));
      // Mostrar sempre as alterações pendentes (por exemplo, depois de recarregar a página sem rede).
      setOverrides((prev) => {
        const next = new Map(prev);
        for (const o of ops) next.set(`${o.op.payload.habitId}|${o.op.payload.date}`, opToState(o.op));
        return next;
      });
    } catch {
      setError("O armazenamento local não está disponível neste navegador.");
    }
  }, [userId]);

  const syncNow = useCallback(async () => {
    if (flushing.current || !navigator.onLine) return;
    flushing.current = true;
    setSyncing(true);
    try {
      const outcome = await flush(userId);
      if (outcome.kind === "ok") {
        setLastSyncedAt(new Date());
        setError(outcome.rejected > 0 ? `${outcome.rejected} registo(s) foram rejeitados pelo servidor.` : null);
        router.refresh();
      } else if (outcome.kind === "vazio") {
        setError(null);
      } else if (outcome.kind === "offline") {
        setError(null);
      } else if (outcome.kind === "nao_autenticado") {
        setError("A sessão expirou. Entra novamente para sincronizar os registos pendentes.");
      } else {
        setError("Não foi possível sincronizar. Os registos continuam guardados neste dispositivo.");
      }
    } finally {
      flushing.current = false;
      setSyncing(false);
      await refreshCounts();
    }
  }, [userId, router, refreshCounts]);

  useEffect(() => {
    // Leitura inicial da fila local (IndexedDB) e primeira sincronização.
    const initial = window.setTimeout(() => refreshCounts().then(syncNow), 0);
    const unsub = subscribe(refreshCounts);
    const goOnline = () => syncNow();
    const onVisible = () => document.visibilityState === "visible" && syncNow();
    window.addEventListener("online", goOnline);
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(syncNow, 60_000);
    return () => {
      window.clearTimeout(initial);
      unsub();
      window.removeEventListener("online", goOnline);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, [refreshCounts, syncNow]);

  const record = useCallback(
    async (habitId: string, date: string, state: LocalState) => {
      const clientUpdatedAt = new Date().toISOString();
      const op: SyncOp = state
        ? {
            opId: crypto.randomUUID(),
            type: "completion.upsert",
            payload: { id: crypto.randomUUID(), habitId, date, status: state.status, value: state.value, note: state.note, clientUpdatedAt },
          }
        : { opId: crypto.randomUUID(), type: "completion.delete", payload: { habitId, date, clientUpdatedAt } };
      setOverrides((prev) => new Map(prev).set(`${habitId}|${date}`, state));
      await enqueue(userId, op); // guardado localmente ANTES de qualquer envio
      await syncNow();
    },
    [userId, syncNow],
  );

  const discard = useCallback(async (opId: string) => {
    await discardFailed(opId);
    await refreshCounts();
  }, [refreshCounts]);

  const value = useMemo(
    () => ({ userId, online, syncing, pending, failed, lastSyncedAt, error, overrides, record, syncNow, discard }),
    [userId, online, syncing, pending, failed, lastSyncedAt, error, overrides, record, syncNow, discard],
  );
  return <SyncContext value={value}>{children}</SyncContext>;
}

/** Indicador do estado de sincronização (cabeçalho). */
export function SyncStatus() {
  const { online, syncing, pending, failed, error, syncNow } = useSync();
  let label = "Sincronizado";
  let tone = "bg-brand-500";
  if (!online) {
    label = pending > 0 ? `Offline · ${pending} por enviar` : "Offline";
    tone = "bg-amber-500";
  } else if (syncing) {
    label = "A sincronizar…";
    tone = "bg-sky-500";
  } else if (pending > 0) {
    label = `${pending} por enviar`;
    tone = "bg-amber-500";
  }
  if (failed.length > 0 || error) tone = "bg-red-500";
  return (
    <button
      type="button"
      onClick={() => syncNow()}
      className="inline-flex items-center gap-2 rounded-full border border-gray-200 px-3 py-1 text-xs text-gray-700 dark:border-graphite-700 dark:text-gray-300"
      title={error ?? (failed.length ? `${failed.length} registo(s) rejeitado(s) — ver Definições` : "Sincronizar agora")}
      aria-live="polite"
    >
      <span className={`h-2 w-2 rounded-full ${tone}`} aria-hidden />
      {label}
      {failed.length > 0 && <span className="text-red-600 dark:text-red-400">· {failed.length} com erro</span>}
    </button>
  );
}
