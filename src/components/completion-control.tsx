"use client";

import { useState } from "react";
import { Check, MoreHorizontal } from "lucide-react";
import type { CompletionStatus } from "@/lib/domain/types";
import { useSync, type LocalState } from "./sync-provider";

export interface ServerCompletion { status: CompletionStatus; value: number; note: string }

const STATUS_LABEL: Record<CompletionStatus, string> = { concluido: "Concluído", parcial: "Parcial", nao_cumprido: "Não cumprido" };

/** Registo de conclusão de um hábito numa data. Funciona offline (fila local + sincronização). */
export function CompletionControl({
  habitId, habitName, date, targetValue, unit, server, compact = false,
}: {
  habitId: string; habitName: string; date: string; targetValue: number; unit: string;
  server: ServerCompletion | null; compact?: boolean;
}) {
  const { overrides, record } = useSync();
  const key = `${habitId}|${date}`;
  const current: LocalState = overrides.has(key) ? overrides.get(key)! : server;
  const done = current?.status === "concluido";
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(String(current?.value ?? targetValue));
  const [status, setStatus] = useState<CompletionStatus>(current?.status ?? "parcial");
  const [note, setNote] = useState(current?.note ?? "");
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    try {
      await record(habitId, date, done ? null : { status: "concluido", value: targetValue, note: current?.note ?? "" });
    } finally {
      setBusy(false);
    }
  }

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    const v = Math.max(0, Math.min(100000, Number(value) || 0));
    const finalStatus: CompletionStatus = status === "parcial" && v >= targetValue ? "concluido" : status;
    setBusy(true);
    try {
      await record(habitId, date, { status: finalStatus, value: v, note: note.slice(0, 500) });
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggle}
          disabled={busy}
          aria-pressed={done}
          aria-label={done ? `Desmarcar ${habitName}` : `Marcar ${habitName} como concluído`}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
            done ? "border-brand-600 bg-brand-600 text-white dark:border-brand-400 dark:bg-brand-500" : "border-gray-300 text-transparent hover:border-brand-500 dark:border-graphite-700"
          }`}
        >
          <Check className="h-5 w-5" strokeWidth={3} />
        </button>
        {!compact && current && current.status !== "concluido" && (
          <span className="chip">{STATUS_LABEL[current.status]}{current.status === "parcial" ? ` · ${current.value}/${targetValue} ${unit}` : ""}</span>
        )}
        <button type="button" onClick={() => setOpen((o) => !o)} className="btn-ghost h-10 w-10 p-0" aria-expanded={open} aria-label={`Mais opções para ${habitName}`}>
          <MoreHorizontal className="h-5 w-5" />
        </button>
      </div>
      {open && (
        <form onSubmit={saveDetails} className="grid gap-2 rounded-xl bg-gray-50 p-3 sm:grid-cols-[1fr_1fr] dark:bg-graphite-800">
          <label className="text-sm">
            <span className="label">Estado</span>
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value as CompletionStatus)}>
              <option value="concluido">Concluído</option>
              <option value="parcial">Progresso parcial</option>
              <option value="nao_cumprido">Não cumprido</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="label">Valor {unit && `(${unit})`} · meta {targetValue}</span>
            <input className="input" type="number" inputMode="decimal" min={0} max={100000} step="any" value={value} onChange={(e) => setValue(e.target.value)} />
          </label>
          <label className="text-sm sm:col-span-2">
            <span className="label">Nota (opcional)</span>
            <input className="input" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: motivo, contexto…" />
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <button className="btn-primary" disabled={busy}>Guardar</button>
            {current && (
              <button type="button" className="btn-secondary" disabled={busy} onClick={async () => { await record(habitId, date, null); setOpen(false); }}>
                Limpar registo
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
