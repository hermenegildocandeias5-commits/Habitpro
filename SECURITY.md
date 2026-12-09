# Segurança — HABITPRO

## Reportar vulnerabilidades
Contacta o responsável pela instalação em privado (não abras issue pública). Indica passos para reproduzir.

## Modelo de ameaça (resumo)
Dados pessoais e sensíveis (diário) de utilizadores individuais. Ameaças principais: acesso cruzado entre contas, roubo de sessão (XSS), CSRF, força bruta, fuga de segredos, perda de dados offline.

## Controlos implementados

| Área | Controlo | Onde |
|---|---|---|
| Autenticação | Supabase Auth, verificação de email, recuperação por ligação, palavra-passe ≥10 com letras e números (+ política do Supabase) | `actions/auth.ts`, `validation/schemas.ts` |
| Sessões | Cookies `httpOnly`, `SameSite=Lax`, `Secure` em produção; renovação no proxy; logout local e **global** (revogação); outras sessões terminadas após mudar palavra-passe | `lib/supabase/cookies.ts`, `proxy.ts` |
| Autorização | RLS em **todas** as tabelas; FKs compostas `(id,user_id)`; privilégios mínimos por coluna; `anon` sem acesso; funções privadas em schema `private` | migrações 0002–0004 |
| Escalada de privilégios | Sem colunas de papel; `id`/`user_id` não actualizáveis; conquistas e auditoria sem escrita directa | migração 0002 |
| Validação | Zod em todas as entradas do servidor; restrições `CHECK` na BD | `validation/schemas.ts` |
| SQL injection | Apenas consultas parametrizadas (PostgREST/RPC); sem SQL dinâmico com dados do utilizador | — |
| XSS | React escapa o conteúdo; CSP com nonce e `strict-dynamic`; sem `dangerouslySetInnerHTML`; tema por cookie validado (sem script inline) | `security/csp.ts` |
| CSRF | Server Actions (verificação de origem do Next.js); `/api/sync` exige mesma origem (`Origin` + `Sec-Fetch-Site`) e JSON | `security/origin.ts` |
| CORS | Nenhum cabeçalho CORS emitido → apenas mesma origem | — |
| Força bruta | Limites do Supabase Auth + limitador adicional por IP e por email (5/min) e por utilizador nas APIs (60/min) | `security/rate-limit.ts` |
| Cabeçalhos | HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP, CORP, sem `X-Powered-By` | `next.config.ts` |
| Erros | Mensagens genéricas; detalhes da BD nunca devolvidos; login não revela se a conta existe | actions, `api/sync` |
| Segredos | Só `SUPABASE_URL` e chave anon (pública por natureza) no servidor; **sem service_role**; `.env*` no `.gitignore` | `.env.example` |
| Logs | Não se registam tokens nem dados pessoais nos logs da aplicação | — |
| Dados locais | Sem tokens em localStorage/IndexedDB; cópia offline mínima apagada no logout; páginas privadas nunca em cache do service worker | `sw.js`, `lib/offline` |
| Conta | Eliminação exige palavra-passe + "ELIMINAR"; remoção em cascata verificada por teste | `delete_my_account` |

## Limitações conhecidas (riscos aceites e documentados)

1. **Rate limiting em memória**: em serverless cada instância tem o seu contador. É defesa adicional; a protecção principal contra força bruta são os limites do Supabase Auth (configuráveis em *Authentication → Rate Limits*). Para limites globais, usar um armazenamento partilhado.
2. **`style-src 'unsafe-inline'`**: necessário para estilos em atributos (Recharts, barras de progresso). Scripts continuam restritos por nonce.
3. **Página `/offline` em cache** reutiliza o nonce com que foi guardada; não contém dados pessoais no HTML.
4. **Encriptação do diário**: protegido por RLS, TLS e encriptação em repouso da infraestrutura (Supabase/AWS, AES-256). Não há encriptação aplicacional adicional: exigiria gestão de chaves pelo utilizador e impediria a revisão semanal. Reavaliar se o modelo de ameaça mudar.
5. **Conflitos offline**: "último a escrever ganha" pela hora do dispositivo; um relógio muito errado pode sobrepor um registo mais recente. Todas as alterações ficam na auditoria.
6. **Proteção contra palavras-passe expostas** (HaveIBeenPwned) depende do plano Supabase.

## Configuração obrigatória no Supabase (produção)
- *Authentication → Sign In / Providers → Email*: activar **Confirm email**.
- *Authentication → URL Configuration*: `Site URL` = domínio de produção; *Redirect URLs* = `https://<domínio>/auth/confirmar`.
- Modelos de email (ver docs/PUBLICACAO.md) apontam para `/auth/confirmar?token_hash=…&type=…`.
- *Database → Settings*: SSL obrigatório. Não partilhar a `service_role`.

## Verificação
Ver [docs/TESTES.md](docs/TESTES.md) para o relatório de testes executados, incluindo isolamento entre duas contas.
