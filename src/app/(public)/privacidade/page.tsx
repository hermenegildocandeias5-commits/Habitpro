import type { Metadata } from "next";

export const metadata: Metadata = { title: "Política de privacidade" };

export default function PrivacyPage() {
  return (
    <article className="prose-sm mx-auto mt-6 max-w-2xl space-y-4 text-sm leading-relaxed [&_h2]:mt-6 [&_h2]:text-base [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5">
      <h1 className="text-2xl font-semibold">Política de privacidade</h1>
      <p className="muted">Versão 1.0 · em vigor a partir de 9 de Dezembro de 2026</p>
      <p>O HABITPRO é uma aplicação gratuita de uso pessoal. Esta política explica que dados são tratados, porquê e quais são os teus direitos.</p>
      <h2>1. Dados que recolhemos</h2>
      <ul>
        <li><strong>Conta:</strong> email, palavra-passe (guardada apenas como hash pelo Supabase Auth) e nome que indicares.</li>
        <li><strong>Conteúdo que crias:</strong> hábitos, horários, registos de conclusão, objectivos, entradas do diário, sessões de foco, lembretes e preferências.</li>
        <li><strong>Dados técnicos mínimos:</strong> cookies de sessão estritamente necessários e um registo de auditoria das alterações aos teus hábitos, conclusões e objectivos (para preservar o histórico). O texto do diário não é copiado para a auditoria.</li>
      </ul>
      <p>Não recolhemos localização, contactos, fotografias, nem dados de navegação para fins comerciais.</p>
      <h2>2. Para que usamos os dados</h2>
      <p>Exclusivamente para te prestar o serviço: guardar, sincronizar e calcular as tuas estatísticas, sequências, conquistas e revisões. Não há publicidade, perfis comerciais, rastreio por terceiros nem venda ou partilha de dados.</p>
      <h2>3. Onde ficam os dados</h2>
      <p>Base de dados e autenticação no Supabase (PostgreSQL) e aplicação alojada numa plataforma como a Vercel. Os dados são cifrados em trânsito (HTTPS/TLS) e em repouso pela infraestrutura destes fornecedores. A região de alojamento é indicada pelo responsável pela instalação.</p>
      <p>No teu dispositivo guardamos apenas: os cookies de sessão (inacessíveis a scripts), uma cópia mínima dos hábitos de hoje para consulta offline e os registos ainda por sincronizar. Esta cópia é apagada ao terminar sessão; os registos pendentes só são apagados após confirmação do servidor.</p>
      <h2>4. Inteligência artificial e serviços externos</h2>
      <p>O HABITPRO não envia os teus dados a serviços de inteligência artificial nem a ferramentas de análise comercial. As sugestões da revisão semanal são regras simples calculadas no servidor a partir dos teus registos.</p>
      <h2>5. Os teus direitos</h2>
      <ul>
        <li><strong>Acesso e portabilidade:</strong> exporta tudo em JSON ou CSV em Definições.</li>
        <li><strong>Rectificação:</strong> edita qualquer registo na aplicação.</li>
        <li><strong>Eliminação:</strong> elimina a conta em Definições. Todos os dados associados são apagados de imediato da base de dados activa. Cópias de segurança da infraestrutura (quando existam no plano de alojamento) podem conservar dados até ao fim do respectivo ciclo de retenção, após o que são eliminadas.</li>
      </ul>
      <h2>6. Conservação</h2>
      <p>Os dados ficam guardados enquanto a conta existir. O registo de auditoria é apagado automaticamente ao fim de 365 dias.</p>
      <h2>7. Menores</h2>
      <p>O serviço destina-se a maiores de 16 anos ou a utilizadores com autorização dos responsáveis legais.</p>
      <h2>8. Legislação</h2>
      <p>Este tratamento observa a Lei n.º 22/11 de Protecção de Dados Pessoais da República de Angola. Esta política é um modelo técnico e deve ser revista por um jurista antes de uma disponibilização pública.</p>
      <h2>9. Contacto</h2>
      <p>Para questões de privacidade, contacta o responsável pela instalação através do endereço indicado na documentação do projecto.</p>
    </article>
  );
}
