"use client";

import { useActionState } from "react";
import { saveDiaryEntry } from "@/app/actions/diary";
import { initialState } from "@/app/actions/types";
import { FieldError, FormMessage } from "./ui";

export interface DiaryValues {
  entryDate: string; reflection: string; learnings: string; wins: string; difficulties: string; missedReasons: string; tomorrowPlan: string; mood: number | null;
}

const FIELDS: [keyof DiaryValues, string, number, string][] = [
  ["reflection", "Reflexão do dia", 5000, "Como correu o dia?"],
  ["learnings", "Aprendizagens", 2000, "O que aprendi hoje?"],
  ["wins", "Vitórias pessoais", 2000, "Do que me orgulho hoje?"],
  ["difficulties", "Dificuldades", 2000, "O que foi difícil?"],
  ["missedReasons", "Motivos para não cumprir hábitos", 2000, "Porque não cumpri algum hábito?"],
  ["tomorrowPlan", "Plano para amanhã", 2000, "O que vou fazer amanhã?"],
];

export function DiaryForm({ values, maxDate }: { values: DiaryValues; maxDate: string }) {
  const [state, action, pending] = useActionState(saveDiaryEntry, initialState);
  const e = state.errors ?? {};
  return (
    <form action={action} className="card grid gap-4" key={values.entryDate}>
      <FormMessage ok={state.ok} message={state.message} />
      <div className="flex flex-wrap gap-4">
        <label><span className="label">Data</span><input type="date" name="entryDate" className="input" max={maxDate} defaultValue={values.entryDate} required /><FieldError message={e.entryDate} /></label>
        <fieldset>
          <legend className="label">Como te sentes? (opcional)</legend>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((m) => (
              <label key={m} className="has-checked:bg-brand-700 has-checked:text-white flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-gray-300 text-sm dark:border-graphite-700">
                <input type="radio" name="mood" value={m} defaultChecked={values.mood === m} className="sr-only" />
                <span aria-label={`Humor ${m} de 5`}>{m}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      {FIELDS.map(([name, label, max, ph]) => (
        <div key={name}>
          <label className="label" htmlFor={name}>{label}</label>
          <textarea id={name} name={name} className="input" rows={name === "reflection" ? 4 : 2} maxLength={max} placeholder={ph} defaultValue={String(values[name] ?? "")} />
          <FieldError message={e[name]} />
        </div>
      ))}
      <div><button className="btn-primary" disabled={pending}>{pending ? "A guardar…" : "Guardar entrada"}</button></div>
    </form>
  );
}
