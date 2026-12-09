import type { IsoDate } from "./dates";

export const CATEGORIES = [
  { value: "saude", label: "Saúde" },
  { value: "exercicio", label: "Exercício físico" },
  { value: "leitura", label: "Leitura" },
  { value: "educacao", label: "Educação" },
  { value: "desenvolvimento_pessoal", label: "Desenvolvimento pessoal" },
  { value: "financas_pessoais", label: "Finanças pessoais" },
  { value: "espiritualidade", label: "Espiritualidade" },
  { value: "familia", label: "Família" },
  { value: "trabalho", label: "Trabalho" },
  { value: "produtividade", label: "Produtividade" },
  { value: "outros", label: "Outros" },
] as const;

export type Category = (typeof CATEGORIES)[number]["value"];
export const CATEGORY_VALUES = CATEGORIES.map((c) => c.value) as [Category, ...Category[]];
export function categoryLabel(value: string): string {
  return CATEGORIES.find((c) => c.value === value)?.label ?? "Outros";
}

export type CompletionStatus = "concluido" | "parcial" | "nao_cumprido";
export type Frequency = "diaria" | "dias_semana";

/** Hábito na forma mínima usada pelos cálculos. */
export interface HabitLite {
  id: string;
  name: string;
  category: Category;
  startDate: IsoDate;
  /** Data (local) em que foi arquivado, ou null. Dias a partir desta data deixam de contar. */
  archivedOn: IsoDate | null;
  weekdays: number[];
  targetValue: number;
  unit: string;
}

export interface CompletionLite {
  habitId: string;
  date: IsoDate;
  status: CompletionStatus;
  value: number;
}
