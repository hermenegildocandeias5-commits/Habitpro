import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { ResetRequestForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Recuperar palavra-passe" };

export default function ResetPage() {
  return <AuthCard title="Recuperar palavra-passe" subtitle="Enviaremos uma ligação segura para o teu email."><ResetRequestForm /></AuthCard>;
}
