import Link from "next/link";

export default function NotFound() {
  return (
    <main id="conteudo" className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-4 text-center">
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <p className="muted mt-2">O endereço não existe ou não tens acesso a este conteúdo.</p>
      <Link href="/painel" className="btn-primary mt-6">Voltar ao painel</Link>
    </main>
  );
}
