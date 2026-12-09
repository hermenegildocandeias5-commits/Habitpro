"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface RatePoint { label: string; rate: number | null; done: number; due: number }

const axis = { stroke: "var(--chart-grid)", tick: { fill: "var(--chart-ink)", fontSize: 12 }, tickLine: false };

function TooltipBox({ active, payload }: { active?: boolean; payload?: { payload: RatePoint }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs shadow-md dark:border-graphite-700 dark:bg-graphite-800">
      <p className="font-medium text-gray-900 dark:text-white">{p.label}</p>
      <p className="text-gray-600 dark:text-gray-300">{p.rate === null ? "Sem hábitos programados" : `${Math.round(p.rate * 100)}% · ${p.done} de ${p.due}`}</p>
    </div>
  );
}

/** Evolução da taxa de cumprimento (uma série, sem legenda; tabela acessível em <details>). */
export function RateTrend({ data, title }: { data: RatePoint[]; title: string }) {
  const rows = data.map((d) => ({ ...d, pct: d.rate === null ? null : Math.round(d.rate * 100) }));
  return (
    <figure>
      <div className="h-56" role="img" aria-label={`${title}. Ver tabela abaixo.`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={16} />
            <YAxis domain={[0, 100]} ticks={[0, 50, 100]} unit="%" {...axis} axisLine={false} />
            <Tooltip content={<TooltipBox />} cursor={{ stroke: "var(--chart-ink)", strokeDasharray: "3 3" }} />
            <Line type="monotone" dataKey="pct" stroke="var(--chart-color)" strokeWidth={2} connectNulls={false}
              dot={{ r: 4, fill: "var(--chart-color)", stroke: "var(--chart-surface)", strokeWidth: 2 }} activeDot={{ r: 6 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <DataTable rows={data} caption={title} />
    </figure>
  );
}

export interface CategoryPoint { label: string; rate: number; done: number; due: number }

export function CategoryBars({ data, title }: { data: CategoryPoint[]; title: string }) {
  const rows = data.map((d) => ({ ...d, pct: Math.round(d.rate * 100) }));
  return (
    <figure>
      <div style={{ height: Math.max(120, rows.length * 40) }} role="img" aria-label={`${title}. Ver tabela abaixo.`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 40, bottom: 0, left: 8 }} barCategoryGap={8}>
            <XAxis type="number" domain={[0, 100]} hide />
            <YAxis type="category" dataKey="label" width={150} {...axis} axisLine={false} />
            <Tooltip content={<TooltipBox />} cursor={{ fill: "var(--chart-grid)", opacity: 0.4 }} />
            <Bar dataKey="pct" fill="var(--chart-color)" radius={[0, 4, 4, 0]} maxBarSize={20} isAnimationActive={false}
              label={{ position: "right", fill: "var(--chart-ink)", fontSize: 12, formatter: (v: unknown) => `${v}%` }} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataTable rows={data} caption={title} />
    </figure>
  );
}

function DataTable({ rows, caption }: { rows: { label: string; rate: number | null; done: number; due: number }[]; caption: string }) {
  return (
    <details className="mt-2 text-sm">
      <summary className="muted cursor-pointer">Ver dados em tabela</summary>
      <table className="mt-2 w-full text-left">
        <caption className="sr-only">{caption}</caption>
        <thead><tr className="text-gray-500"><th className="py-1 font-medium">Período</th><th className="font-medium">Cumprimento</th><th className="font-medium">Concluídos</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-t border-gray-100 dark:border-graphite-700">
              <td className="py-1">{r.label}</td><td className="tabular-nums">{r.rate === null ? "—" : `${Math.round(r.rate * 100)}%`}</td><td className="tabular-nums">{r.done}/{r.due}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
