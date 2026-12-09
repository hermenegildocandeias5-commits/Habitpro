import type { SyncOp, SyncResult } from "@/lib/validation/schemas";
import { req, tx } from "./db";

export interface QueuedOp {
  key: string; // userId|habitId|date — operações sobre o mesmo dia substituem-se
  userId: string;
  op: SyncOp;
  queuedAt: string;
}
export interface FailedOp extends QueuedOp {
  opId: string;
  error: string;
}

function keyFor(userId: string, op: SyncOp) {
  return `${userId}|${op.payload.habitId}|${op.payload.date}`;
}

export async function enqueue(userId: string, op: SyncOp): Promise<void> {
  const item: QueuedOp = { key: keyFor(userId, op), userId, op, queuedAt: new Date().toISOString() };
  await tx(["ops"], "readwrite", (t) => {
    t.objectStore("ops").put(item);
  });
  notify();
}

export async function pendingOps(userId: string): Promise<QueuedOp[]> {
  return tx(["ops"], "readonly", (t) => req(t.objectStore("ops").index("userId").getAll(userId))) as Promise<QueuedOp[]>;
}

export async function failedOps(userId: string): Promise<FailedOp[]> {
  return tx(["failed"], "readonly", (t) => req(t.objectStore("failed").index("userId").getAll(userId))) as Promise<FailedOp[]>;
}

export async function discardFailed(opId: string): Promise<void> {
  await tx(["failed"], "readwrite", (t) => {
    t.objectStore("failed").delete(opId);
  });
  notify();
}

/**
 * Aplica os resultados do servidor. Uma operação só sai da fila quando o servidor responde por ela,
 * e só se não tiver sido substituída entretanto por uma acção mais recente (mesmo key, opId diferente).
 */
export async function applyResults(sent: QueuedOp[], results: SyncResult[]): Promise<void> {
  const byOp = new Map(results.map((r) => [r.opId, r]));
  await tx(["ops", "failed"], "readwrite", async (t) => {
    const ops = t.objectStore("ops");
    for (const item of sent) {
      const r = byOp.get(item.op.opId);
      if (!r) continue; // sem resposta → fica pendente
      const current = (await req(ops.get(item.key))) as QueuedOp | undefined;
      if (current && current.op.opId === item.op.opId) ops.delete(item.key);
      if (r.status === "rejeitado") {
        const failed: FailedOp = { ...item, opId: item.op.opId, error: r.error ?? "Rejeitado pelo servidor" };
        t.objectStore("failed").put(failed);
      }
    }
  });
  notify();
}

export type FlushOutcome =
  | { kind: "vazio" }
  | { kind: "ok"; applied: number; rejected: number }
  | { kind: "offline" }
  | { kind: "nao_autenticado" }
  | { kind: "erro"; message: string };

/** Envia as operações pendentes em lotes de 50. Erros de rede ou do servidor mantêm tudo na fila. */
export async function flush(userId: string, fetchImpl: typeof fetch = fetch): Promise<FlushOutcome> {
  const pending = await pendingOps(userId);
  if (pending.length === 0) return { kind: "vazio" };
  pending.sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
  let applied = 0;
  let rejected = 0;
  for (let i = 0; i < pending.length; i += 50) {
    const batch = pending.slice(i, i + 50);
    let res: Response;
    try {
      res = await fetchImpl("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ ops: batch.map((b) => b.op) }),
      });
    } catch {
      return { kind: "offline" };
    }
    if (res.status === 401) return { kind: "nao_autenticado" };
    if (!res.ok) return { kind: "erro", message: `Servidor respondeu ${res.status}` };
    const body = (await res.json()) as { results: SyncResult[] };
    await applyResults(batch, body.results);
    applied += body.results.filter((r) => r.status !== "rejeitado").length;
    rejected += body.results.filter((r) => r.status === "rejeitado").length;
  }
  return { kind: "ok", applied, rejected };
}

// ------------------------------------------------------------------ notificação de alterações (UI)
type Listener = () => void;
const listeners = new Set<Listener>();
export function subscribe(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}
function notify() {
  for (const l of listeners) l();
}
