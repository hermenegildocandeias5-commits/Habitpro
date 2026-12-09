"use client";

import { useEffect } from "react";

interface Reminder { id: string; label: string; time: string; weekdays: number[] }

/**
 * Lembretes locais: funcionam enquanto a aplicação está aberta (ou instalada e activa) e com permissão de notificações.
 * NÃO há notificações push em segundo plano nesta versão — limitação documentada em docs/NOTIFICACOES.md.
 */
export function ReminderScheduler({ enabled, timeZone, reminders }: { enabled: boolean; timeZone: string; reminders: Reminder[] }) {
  useEffect(() => {
    if (!enabled || reminders.length === 0 || !("Notification" in window)) return;
    const check = async () => {
      if (Notification.permission !== "granted") return;
      const now = new Date();
      const parts = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false }).formatToParts(now);
      const hhmm = `${parts.find((p) => p.type === "hour")?.value}:${parts.find((p) => p.type === "minute")?.value}`.replace(/^24/, "00");
      const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.find((p) => p.type === "weekday")?.value ?? "");
      const day = new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
      for (const r of reminders) {
        if (r.time !== hhmm || !r.weekdays.includes(wd)) continue;
        const key = `habitpro-lembrete-${r.id}-${day}`;
        if (sessionStorage.getItem(key)) continue; // apenas marca "já mostrado" — sem dados pessoais
        sessionStorage.setItem(key, "1");
        const reg = await navigator.serviceWorker?.getRegistration();
        const options = { body: "Hora do teu hábito. Abre o HABITPRO para registar.", icon: "/icons/icon-192.png", tag: key, data: { url: "/painel" } };
        if (reg) await reg.showNotification(r.label, options);
        else new Notification(r.label, options);
      }
    };
    check();
    const t = window.setInterval(check, 20_000);
    return () => window.clearInterval(t);
  }, [enabled, timeZone, reminders]);
  return null;
}
