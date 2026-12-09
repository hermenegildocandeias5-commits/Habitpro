import type { Metadata } from "next";
import { HabitForm } from "@/components/habit-form";
import { PageHeader } from "@/components/ui";
import { getContext } from "@/lib/data/queries";

export const metadata: Metadata = { title: "Novo hábito" };

export default async function NewHabitPage() {
  const { today } = await getContext();
  return (
    <>
      <PageHeader title="Novo hábito" description="Começa pequeno: um hábito fácil de cumprir é um hábito que fica." />
      <HabitForm values={{ name: "", description: "", category: "saude", frequency: "diaria", weekdays: [1, 2, 3, 4, 5], timeOfDay: "", targetValue: 1, unit: "", startDate: today }} />
    </>
  );
}
