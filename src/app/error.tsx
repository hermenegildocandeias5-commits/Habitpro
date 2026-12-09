"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // Não mostrar detalhes técnicos ao utilizador (gestão segura de erros).
  return (
    <main id="conteudo" className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-4 text-center">
      <h1 className="text-2xl font-semibold">Algo correu mal</h1>
      <p className="muted mt-2">Ocorreu um erro inesperado. Se estiveres sem ligação, os registos feitos ficam guardados neste dispositivo.</p>
      <div className="mt-6 flex gap-2"><button onClick={reset} className="btn-primary">Tentar novamente</button><a href="/offline" className="btn-secondary">Modo offline</a></div>
    </main>
  );
}
