import type { IsoDate } from "@/lib/domain/dates";
import type { CompletionStatus } from "@/lib/domain/types";
import { req, tx } from "./db";

/** Dados mínimos para consultar e registar os hábitos de hoje sem ligação. */
export interface Snapshot {
  userId: string;
  displayName: string;
  savedAt: string;
  today: IsoDate;
  habits: { id: string; name: string; targetValue: number; unit: string; weekdays: number[]; startDate: IsoDate }[];
  completions: { habitId: string; date: IsoDate; status: CompletionStatus; value: number }[];
}

export async function saveSnapshot(s: Snapshot): Promise<void> {
  await tx(["snapshot"], "readwrite", (t) => {
    t.objectStore("snapshot").put(s);
  });
}

export async function loadSnapshot(userId?: string): Promise<Snapshot | undefined> {
  return tx(["snapshot"], "readonly", async (t) => {
    const store = t.objectStore("snapshot");
    if (userId) return (await req(store.get(userId))) as Snapshot | undefined;
    const all = (await req(store.getAll())) as Snapshot[];
    return all.sort((a, b) => b.savedAt.localeCompare(a.savedAt))[0];
  });
}

/** No fim de sessão: apaga a cópia local. As operações pendentes NÃO são apagadas (só após confirmação). */
export async function clearSnapshots(): Promise<void> {
  await tx(["snapshot"], "readwrite", (t) => {
    t.objectStore("snapshot").clear();
  });
}
