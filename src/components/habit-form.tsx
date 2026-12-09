"use client";

import { useActionState, useState } from "react";
import { saveHabit } from "@/app/actions/habits";
import { initialState } from "@/app/actions/types";
import { CATEGORIES } from "@/lib/domain/types";
import { WEEKDAY_SHORT } from "@/lib/domain/dates";
import { FieldError, FormMessage } from "./ui";

export interface HabitFormValues {
  id?: string; name: string; description: string; category: string; frequency: "diaria" | "dias_semana";
  weekdays: number[]; timeOfDay: string; targetValue: number; unit: string; startDate: string;
}

export function HabitForm({ values }: { values: HabitFormValues }) {
  const [state, action, pending] = useActionState(saveHabit, initialState);
  const [frequency, setFrequency] = useState(values.frequency);
  const e = state.errors ?? {};
  const err = (k: string) => (e[k] ? { "aria-invalid": true, "aria-describedby": `${k}-erro` } : {});

  return (
    <form action={action} className="card grid gap-4 sm:grid-cols-2" noValidate>
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <div className="sm:col-span-2"><FormMessage ok={state.ok} message={state.message} /></div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="name">Nome do hábito</label>
        <input id="name" name="name" className="input" required maxLength={80} defaultValue={values.name} placeholder="Ex.: Ler 20 páginas" {...err("name")} />
        <FieldError id="name-erro" message={e.name} />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="description">Descrição (opcional)</label>
        <textarea id="description" name="description" className="input" rows={2} maxLength={500} defaultValue={values.description} />
        <FieldError message={e.description} />
      </div>
      <div>
        <label className="label" htmlFor="category">Categoria</label>
        <select id="category" name="category" className="input" defaultValue={values.category}>
          {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="frequency">Frequência</label>
        <select id="frequency" name="frequency" className="input" value={frequency} onChange={(ev) => setFrequency(ev.target.value as HabitFormValues["frequency"])}>
          <option value="diaria">Todos os dias</option>
          <option value="dias_semana">Dias específicos da semana</option>
        </select>
      </div>
      {frequency === "dias_semana" && (
        <fieldset className="sm:col-span-2">
          <legend className="label">Dias da semana</legend>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <label key={d} className="has-checked:border-brand-600 has-checked:bg-brand-50 has-checked:text-brand-800 dark:has-checked:bg-brand-900/40 dark:has-checked:text-brand-100 flex min-h-10 cursor-pointer items-center rounded-xl border border-gray-300 px-3 text-sm dark:border-graphite-700">
                <input type="checkbox" name="weekdays" value={d} defaultChecked={values.weekdays.includes(d)} className="sr-only" />
                {WEEKDAY_SHORT[d]}
              </label>
            ))}
          </div>
          <FieldError message={e.weekdays} />
        </fieldset>
      )}
      <div>
        <label className="label" htmlFor="targetValue">Meta diária</label>
        <input id="targetValue" name="targetValue" type="number" inputMode="decimal" min="0.01" step="any" className="input" defaultValue={values.targetValue} {...err("targetValue")} />
        <FieldError id="targetValue-erro" message={e.targetValue} />
      </div>
      <div>
        <label className="label" htmlFor="unit">Unidade (opcional)</label>
        <input id="unit" name="unit" className="input" maxLength={20} defaultValue={values.unit} placeholder="páginas, minutos, copos…" />
      </div>
      <div>
        <label className="label" htmlFor="timeOfDay">Horário (opcional)</label>
        <input id="timeOfDay" name="timeOfDay" type="time" className="input" defaultValue={values.timeOfDay} />
        <FieldError message={e.timeOfDay} />
      </div>
      <div>
        <label className="label" htmlFor="startDate">Data de início</label>
        <input id="startDate" name="startDate" type="date" className="input" defaultValue={values.startDate} required />
        <FieldError message={e.startDate} />
      </div>
      <div className="sm:col-span-2">
        <button className="btn-primary" disabled={pending}>{pending ? "A guardar…" : values.id ? "Guardar alterações" : "Criar hábito"}</button>
      </div>
    </form>
  );
}
