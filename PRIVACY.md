# Privacidade — HABITPRO

O texto apresentado aos utilizadores está em `/privacidade` (`src/app/(public)/privacidade/page.tsx`). Resumo técnico dos compromissos e de como são cumpridos:

| Compromisso | Implementação |
|---|---|
| Minimização | Só email, nome e conteúdo criado pelo utilizador. Sem localização, contactos, fotografias ou analytics. |
| Transparência | Política em linguagem simples; este documento; código aberto à auditoria do responsável. |
| Sem publicidade, rastreio ou venda | Nenhum script de terceiros; CSP `connect-src 'self'` impede envio de dados a outros domínios a partir do browser. |
| Sem IA externa | Nenhuma integração; sugestões da revisão semanal são regras determinísticas (`src/lib/domain/review.ts`). |
| Diário privado | RLS por utilizador; texto não é copiado para a auditoria; nunca partilhado. |
| Sem partilha pública | Não existe nenhuma funcionalidade de partilha ou perfil público. |
| Exportação | `/api/export` em JSON (tudo) e CSV (por conjunto). |
| Eliminação | `delete_my_account()` apaga a conta e todos os dados em cascata (testado). Backups da infraestrutura expiram segundo o ciclo do fornecedor. |
| Dados no dispositivo | Cookies de sessão httpOnly; cópia mínima offline apagada no logout; fila pendente mantida até confirmação. |
| Retenção | Dados enquanto a conta existir; auditoria 365 dias. |

**Nota legal:** os textos de privacidade e termos são modelos técnicos alinhados com a Lei n.º 22/11 (Angola). Devem ser revistos por um jurista e completados com o contacto do responsável antes de uma disponibilização a terceiros.
