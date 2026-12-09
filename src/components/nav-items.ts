import {
  CalendarDays, ChartColumn, ClipboardList, LayoutDashboard, ListChecks, NotebookPen, Settings, Target, Timer, Trophy,
} from "lucide-react";

export const NAV = [
  { href: "/painel", label: "Painel", icon: LayoutDashboard },
  { href: "/habitos", label: "Hábitos", icon: ListChecks },
  { href: "/calendario", label: "Calendário", icon: CalendarDays },
  { href: "/estatisticas", label: "Estatísticas", icon: ChartColumn },
  { href: "/objectivos", label: "Objectivos", icon: Target },
  { href: "/diario", label: "Diário", icon: NotebookPen },
  { href: "/foco", label: "Modo foco", icon: Timer },
  { href: "/revisao", label: "Revisão semanal", icon: ClipboardList },
  { href: "/conquistas", label: "Conquistas", icon: Trophy },
  { href: "/definicoes", label: "Definições", icon: Settings },
] as const;
