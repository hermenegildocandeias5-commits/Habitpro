"use client";

import { LogOut } from "lucide-react";
import { signOut } from "@/app/actions/auth";
import { clearSnapshots } from "@/lib/offline/snapshot";
import { useSync } from "./sync-provider";

/** Termina a sessão e apaga a cópia local. Registos pendentes são mantidos (só saem após confirmação do servidor). */
export function SignOutButton({ className = "btn-ghost w-full justify-start" }: { className?: string }) {
  const { pending } = useSync();
  return (
    <form
      action={signOut}
      onSubmit={async (e) => {
        if (pending > 0 && !confirm(`Tens ${pending} registo(s) por sincronizar. Ficam guardados neste dispositivo e serão enviados quando voltares a entrar. Terminar sessão?`)) {
          e.preventDefault();
          return;
        }
        await clearSnapshots().catch(() => undefined);
      }}
    >
      <button className={className}><LogOut className="h-5 w-5" aria-hidden />Terminar sessão</button>
    </form>
  );
}
