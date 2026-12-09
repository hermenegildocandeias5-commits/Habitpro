import Link from "next/link";
import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { NewPasswordForm } from "@/components/auth-forms";
import { getSessionUser } from "@/lib/data/auth";

export const metadata: Metadata = { title: "Nova palavra-passe" };

export default async function NewPasswordPage() {
  const user = await getSessionUser();
  return (
    <AuthCard title="Definir nova palavra-passe">
      {user ? <NewPasswordForm /> : <p className="text-sm">A ligação expirou ou é inválida. <Link href="/recuperar" className="text-brand-700 underline">Pede uma nova.</Link></p>}
    </AuthCard>
  );
}
