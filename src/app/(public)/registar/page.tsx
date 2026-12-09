import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { SignUpForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Criar conta" };

export default function SignUpPage() {
  return <AuthCard title="Criar conta" subtitle="Gratuito. Sem publicidade. Os teus dados são só teus."><SignUpForm /></AuthCard>;
}
