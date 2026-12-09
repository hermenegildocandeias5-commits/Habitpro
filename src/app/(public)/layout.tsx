import Link from "next/link";
import { Logo } from "@/components/logo";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4">
        <Link href="/"><Logo /></Link>
        <nav className="flex gap-2 text-sm"><Link href="/entrar" className="btn-ghost">Entrar</Link><Link href="/registar" className="btn-primary">Criar conta</Link></nav>
      </header>
      <main id="conteudo" className="mx-auto w-full max-w-5xl flex-1 px-4 pb-12">{children}</main>
      <footer className="mx-auto w-full max-w-5xl px-4 py-6 text-sm text-gray-500 dark:text-gray-400">
        <p>HABITPRO — gratuito, sem publicidade, sem venda de dados. · <Link href="/privacidade" className="underline">Privacidade</Link> · <Link href="/termos" className="underline">Termos</Link></p>
      </footer>
    </div>
  );
}
