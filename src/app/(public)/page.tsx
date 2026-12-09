import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, ChartColumn, NotebookPen, ShieldCheck, Target, Timer, WifiOff } from "lucide-react";
import { getSessionUser } from "@/lib/data/auth";

const FEATURES = [
  { icon: CalendarDays, title: "Hábitos e calendário", text: "Define dias, horários e metas. Consulta e corrige o histórico." },
  { icon: ChartColumn, title: "Estatísticas reais", text: "Taxas de cumprimento, sequências e evolução calculadas a partir dos teus registos." },
  { icon: Target, title: "Objectivos", text: "Metas de curto, médio e longo prazo ligadas aos hábitos." },
  { icon: NotebookPen, title: "Diário privado", text: "Reflexões, vitórias e dificuldades — só tu tens acesso." },
  { icon: Timer, title: "Modo foco", text: "Sessões de concentração associadas a um hábito." },
  { icon: WifiOff, title: "Funciona offline", text: "Regista conclusões sem rede; sincroniza quando a ligação voltar." },
];

export default async function Home({ searchParams }: { searchParams: Promise<{ "conta-eliminada"?: string }> }) {
  const sp = await searchParams;
  if (!sp["conta-eliminada"] && (await getSessionUser().catch(() => null))) redirect("/painel");
  return (
    <>
      {sp["conta-eliminada"] && <p role="status" className="mt-4 rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800 dark:bg-brand-900/40 dark:text-brand-200">A tua conta e todos os dados associados foram eliminados.</p>}
      <section className="py-12 text-center sm:py-20">
        <h1 className="text-4xl font-bold tracking-tight text-brand-900 sm:text-5xl dark:text-brand-100">A tua disciplina constrói o teu futuro.</h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-gray-600 dark:text-gray-300">O HABITPRO ajuda-te a criar bons hábitos, eliminar os prejudiciais e acompanhar a tua evolução pessoal. Gratuito, sem publicidade e privado.</p>
        <div className="mt-8 flex justify-center gap-3"><Link href="/registar" className="btn-primary px-6">Começar agora</Link><Link href="/entrar" className="btn-secondary px-6">Já tenho conta</Link></div>
      </section>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Funcionalidades">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="card"><Icon className="h-6 w-6 text-brand-700 dark:text-brand-300" aria-hidden /><h2 className="mt-3 font-semibold">{title}</h2><p className="muted mt-1">{text}</p></div>
        ))}
      </section>
      <section className="card mt-8 flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-brand-700 dark:text-brand-300" aria-hidden />
        <p className="text-sm">Sem pagamentos, sem assinaturas, sem anúncios e sem venda de dados. Podes exportar ou eliminar todos os teus dados a qualquer momento. No telemóvel, usa “Adicionar ao ecrã principal” para instalar a aplicação.</p>
      </section>
    </>
  );
}
