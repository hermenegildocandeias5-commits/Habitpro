"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Square } from "lucide-react";
import { saveFocusSession } from "@/app/actions/focus";

type Phase = "config" | "running" | "paused" | "finished";

/** Temporizador de foco. O tempo é calculado a partir de marcas temporais (resiste a separadores em segundo plano). */
export function FocusTimer({ habits, initialHabit }: { habits: { id: string; name: string }[]; initialHabit?: string }) {
  const [habitId, setHabitId] = useState(initialHabit ?? "");
  const [minutes, setMinutes] = useState(25);
  const [phase, setPhase] = useState<Phase>("config");
  const [elapsed, setElapsed] = useState(0); // ms acumulados antes da última retoma
  const [resumedAt, setResumedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [notes, setNotes] = useState("");
  const [markDone, setMarkDone] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const session = useRef<{ id: string; startedAt: string } | null>(null);

  const total = minutes * 60_000;
  const spent = elapsed + (resumedAt ? now - resumedAt : 0);
  const left = Math.max(0, total - spent);

  useEffect(() => {
    if (phase !== "running" || resumedAt === null) return;
    const t = window.setInterval(() => {
      const current = Date.now();
      if (elapsed + (current - resumedAt) >= total) {
        setElapsed(total);
        setResumedAt(null);
        setPhase("finished");
        if ("Notification" in window && Notification.permission === "granted") {
          navigator.serviceWorker?.getRegistration().then((r) => r?.showNotification("Sessão de foco concluída", { body: "Bom trabalho! Regista o resultado.", icon: "/icons/icon-192.png" }));
        }
      } else {
        setNow(current);
      }
    }, 250);
    return () => window.clearInterval(t);
  }, [phase, resumedAt, elapsed, total]);

  function start() {
    session.current = { id: crypto.randomUUID(), startedAt: new Date().toISOString() };
    setElapsed(0);
    setResumedAt(Date.now());
    setNow(Date.now());
    setMessage(null);
    setPhase("running");
  }
  function pause() {
    setElapsed(spent);
    setResumedAt(null);
    setPhase("paused");
  }
  function resume() {
    setResumedAt(Date.now());
    setNow(Date.now());
    setPhase("running");
  }
  function stop() {
    setElapsed(spent);
    setResumedAt(null);
    setPhase("finished");
  }
  async function save() {
    if (!session.current) return;
    setSaving(true);
    const completed = spent >= total;
    const r = await saveFocusSession({
      id: session.current.id, habitId, plannedMinutes: minutes, actualSeconds: Math.round(Math.min(spent, 86_400_000) / 1000),
      startedAt: session.current.startedAt, endedAt: new Date().toISOString(), status: completed ? "concluida" : "interrompida",
      notes, markHabitDone: completed && markDone && !!habitId,
    }).catch(() => ({ ok: false, message: "Sem ligação: a sessão não foi registada." }));
    setSaving(false);
    setMessage(r.message);
    if (r.ok) {
      session.current = null;
      setPhase("config");
      setNotes("");
    }
  }

  const mm = String(Math.floor(left / 60000)).padStart(2, "0");
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, "0");
  const progress = 1 - left / total;

  return (
    <div className="card mx-auto max-w-lg text-center">
      {message && <p role="status" className="mb-4 rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800 dark:bg-brand-900/40 dark:text-brand-200">{message}</p>}
      {phase === "config" ? (
        <div className="grid gap-4 text-left">
          <label><span className="label">Hábito (opcional)</span>
            <select className="input" value={habitId} onChange={(e) => setHabitId(e.target.value)}>
              <option value="">Sem hábito associado</option>
              {habits.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          </label>
          <label><span className="label">Duração (minutos)</span>
            <input type="number" className="input" min={1} max={240} value={minutes} onChange={(e) => setMinutes(Math.max(1, Math.min(240, Number(e.target.value) || 1)))} />
          </label>
          <div className="flex flex-wrap gap-2">{[15, 25, 45, 60].map((m) => <button key={m} type="button" className={m === minutes ? "btn-primary" : "btn-secondary"} onClick={() => setMinutes(m)}>{m} min</button>)}</div>
          <button type="button" className="btn-primary" onClick={start}><Play className="h-4 w-4" aria-hidden />Iniciar sessão</button>
        </div>
      ) : (
        <>
          <div className="relative mx-auto my-4 h-56 w-56">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
              <circle cx="50" cy="50" r="45" fill="none" strokeWidth="6" className="stroke-gray-100 dark:stroke-graphite-700" />
              <circle cx="50" cy="50" r="45" fill="none" strokeWidth="6" strokeLinecap="round" className="stroke-brand-600 dark:stroke-brand-400"
                strokeDasharray={2 * Math.PI * 45} strokeDashoffset={2 * Math.PI * 45 * (1 - progress)} />
            </svg>
            <p className="absolute inset-0 flex items-center justify-center text-5xl font-semibold tabular-nums" role="timer" aria-live="off">{mm}:{ss}</p>
          </div>
          <p className="muted mb-4">{habits.find((h) => h.id === habitId)?.name ?? "Sessão livre"} · {minutes} min</p>
          {phase !== "finished" ? (
            <div className="flex justify-center gap-2">
              {phase === "running"
                ? <button type="button" className="btn-secondary" onClick={pause}><Pause className="h-4 w-4" aria-hidden />Pausar</button>
                : <button type="button" className="btn-primary" onClick={resume}><Play className="h-4 w-4" aria-hidden />Retomar</button>}
              <button type="button" className="btn-secondary" onClick={stop}><Square className="h-4 w-4" aria-hidden />Terminar</button>
            </div>
          ) : (
            <div className="grid gap-3 text-left">
              <p className="text-center font-medium">{spent >= total ? "Sessão concluída!" : `Sessão interrompida após ${Math.round(spent / 60000)} min.`}</p>
              <label><span className="label">Resultado / notas</span><textarea className="input" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
              {habitId && spent >= total && (
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={markDone} onChange={(e) => setMarkDone(e.target.checked)} className="accent-brand-700" />Marcar o hábito como concluído hoje</label>
              )}
              <div className="flex gap-2">
                <button type="button" className="btn-primary" disabled={saving} onClick={save}>{saving ? "A registar…" : "Registar resultado"}</button>
                <button type="button" className="btn-ghost" onClick={() => { session.current = null; setPhase("config"); }}>Descartar</button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
