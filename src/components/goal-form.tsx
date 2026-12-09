"use client";

import { useActionState, useState } from "react";
import { saveGoal } from "@/app/actions/goals";
import { initialState } from "@/app/actions/types";
import { FieldError, FormMessage } from "./ui";

export interface GoalValues {
  id?: string; title: string; description: string; horizon: string; startDate: string; targetDate: string;
  progress: number; status: string; habitIds: string[];
}

export function GoalForm({ values, habits, onDone }: { values: GoalValues; habits: { id: string; name: string }[]; onDone?: () => void }) {
  const [state, action, pending] = useActionState(async (prev: typeof initialState, fd: FormData) => {
    const r = await saveGoal(prev, fd);
    if (r.ok) onDone?.();
    return r;
  }, initialState);
  const [progress, setProgress] = useState(values.progress);
  const e = state.errors ?? {};
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2" noValidate>
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <div className="sm:col-span-2"><FormMessage ok={state.ok} message={state.message} /></div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor={`t-${values.id ?? "novo"}`}>Título</label>
        <input id={`t-${values.id ?? "novo"}`} name="title" className="input" maxLength={120} defaultValue={values.title} required />
        <FieldError message={e.title} />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor={`d-${values.id ?? "novo"}`}>Descrição</label>
        <textarea id={`d-${values.id ?? "novo"}`} name="description" className="input" rows={2} maxLength={1000} defaultValue={values.description} />
      </div>
      <label><span className="label">Prazo</span>
        <select name="horizon" className="input" defaultValue={values.horizon}>
          <option value="curto">Curto prazo</option><option value="medio">Médio prazo</option><option value="longo">Longo prazo</option>
        </select>
      </label>
      <label><span className="label">Estado</span>
        <select name="status" className="input" defaultValue={values.status}>
          <option value="activo">Activo</option><option value="pausado">Pausado</option><option value="concluido">Concluído</option><option value="cancelado">Cancelado</option>
        </select>
      </label>
      <label><span className="label">Data de início</span><input type="date" name="startDate" className="input" defaultValue={values.startDate} required /><FieldError message={e.startDate} /></label>
      <label><span className="label">Data prevista de conclusão</span><input type="date" name="targetDate" className="input" defaultValue={values.targetDate} /><FieldError message={e.targetDate} /></label>
      <label className="sm:col-span-2"><span className="label">Progresso: {progress}%</span>
        <input type="range" name="progress" min={0} max={100} step={5} value={progress} onChange={(ev) => setProgress(Number(ev.target.value))} className="w-full accent-brand-700" />
      </label>
      {habits.length > 0 && (
        <fieldset className="sm:col-span-2">
          <legend className="label">Hábitos associados</legend>
          <div className="flex flex-wrap gap-2">
            {habits.map((h) => (
              <label key={h.id} className="flex items-center gap-2 rounded-xl border border-gray-300 px-3 py-1.5 text-sm dark:border-graphite-700">
                <input type="checkbox" name="habitIds" value={h.id} defaultChecked={values.habitIds.includes(h.id)} className="accent-brand-700" />{h.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="sm:col-span-2"><button className="btn-primary" disabled={pending}>{pending ? "A guardar…" : "Guardar objectivo"}</button></div>
    </form>
  );
}
