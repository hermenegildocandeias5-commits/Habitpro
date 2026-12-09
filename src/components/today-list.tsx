"use client";

import { useEffect } from "react";
import { saveSnapshot } from "@/lib/offline/snapshot";
import type { CompletionStatus } from "@/lib/domain/types";
import { CompletionControl } from "./completion-control";
import { useSync } from "./sync-provider";

export interface TodayHabit {
  id: string; name: string; category: string; categoryLabel: string; targetValue: number; unit: string;
  timeOfDay: string | null; weekdays: number[]; startDate: string;
  completion: { status: CompletionStatus; value: number; note: string } | null;
}

export function TodayList({ habits, today, displayName, recent }: {
  habits: TodayHabit[]; today: string; displayName: string;
  recent: { habitId: string; date: string; status: CompletionStatus; value: number }[];
}) {
  const { userId } = useSync();

  // Cópia mínima para consulta offline (nomes, metas e últimos 7 dias — sem notas nem diário).
  useEffect(() => {
    saveSnapshot({
      userId,
      displayName,
      savedAt: new Date().toISOString(),
      today,
      habits: habits.map((h) => ({ id: h.id, name: h.name, targetValue: h.targetValue, unit: h.unit, weekdays: h.weekdays, startDate: h.startDate })),
      completions: recent,
    }).catch(() => undefined);
  }, [userId, displayName, today, habits, recent]);

  return (
    <ul className="divide-y divide-gray-100 dark:divide-graphite-700">
      {habits.map((h) => (
        <li key={h.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-gray-900 dark:text-white">{h.name}</p>
            <p className="muted">
              {h.categoryLabel} · meta {h.targetValue}{h.unit ? ` ${h.unit}` : ""}{h.timeOfDay ? ` · ${h.timeOfDay}` : ""}
            </p>
          </div>
          <CompletionControl habitId={h.id} habitName={h.name} date={today} targetValue={h.targetValue} unit={h.unit} server={h.completion} />
        </li>
      ))}
    </ul>
  );
}
