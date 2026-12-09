import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { SignInForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Entrar" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ seguinte?: string; saiu?: string; erro?: string; confirmado?: string }> }) {
  const sp = await searchParams;
  const note = sp.saiu ? "Sessão terminada." : sp.confirmado ? "Email confirmado. Já podes entrar." : sp.erro ? "A ligação é inválida ou expirou. Tenta novamente." : null;
  return (
    <AuthCard title="Entrar" subtitle="A tua disciplina constrói o teu futuro.">
      {note && <p role="status" className="mb-4 rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800 dark:bg-brand-900/40 dark:text-brand-200">{note}</p>}
      <SignInForm next={sp.seguinte} />
    </AuthCard>
  );
}
