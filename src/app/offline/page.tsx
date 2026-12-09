import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { OfflineToday } from "@/components/offline-today";

export const metadata: Metadata = { title: "Sem ligação" };

/** Página guardada pelo service worker. Não contém dados pessoais no HTML: lê a cópia local em IndexedDB. */
export default function OfflinePage() {
  return (
    <main id="conteudo" className="mx-auto max-w-2xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between"><Logo /><a href="/painel" className="btn-secondary">Tentar ligar</a></div>
      <OfflineToday />
    </main>
  );
}
