import type { Metadata } from "next";

export const metadata: Metadata = { title: "Termos de utilização" };

export default function TermsPage() {
  return (
    <article className="mx-auto mt-6 max-w-2xl space-y-4 text-sm leading-relaxed [&_h2]:mt-6 [&_h2]:text-base [&_h2]:font-semibold">
      <h1 className="text-2xl font-semibold">Termos de utilização</h1>
      <p className="muted">Versão 1.0 · em vigor a partir de 9 de Dezembro de 2026</p>
      <h2>1. O serviço</h2>
      <p>O HABITPRO é uma ferramenta gratuita de organização e desenvolvimento pessoal. Não tem funcionalidades pagas, assinaturas nem publicidade.</p>
      <h2>2. Conta</h2>
      <p>És responsável por manter a palavra-passe segura e pelo conteúdo que registas. Cada conta é pessoal e intransmissível.</p>
      <h2>3. Utilização aceitável</h2>
      <p>Não é permitido tentar aceder a dados de outras contas, sobrecarregar o serviço ou contornar as medidas de segurança.</p>
      <h2>4. Disponibilidade</h2>
      <p>O serviço é fornecido “tal como está”, alojado em planos gratuitos de terceiros. Não é garantida disponibilidade permanente nem ilimitada. Recomendamos exportações regulares dos teus dados.</p>
      <h2>5. Saúde</h2>
      <p>O HABITPRO não presta aconselhamento médico ou psicológico. As sugestões baseiam-se apenas nos teus registos.</p>
      <h2>6. Fim da conta</h2>
      <p>Podes eliminar a conta a qualquer momento em Definições.</p>
      <h2>7. Alterações</h2>
      <p>Alterações relevantes a estes termos serão comunicadas na aplicação. Este texto é um modelo e deve ser revisto por um jurista antes de uma disponibilização pública.</p>
    </article>
  );
}
