# Relatório de testes e auditoria de segurança

Executado em 9 de Dezembro de 2026, na build de produção, num ambiente Linux (Node 22, PostgreSQL 16, Chromium via Playwright 1.63).

## Resultados

| Suite | Comando | Resultado |
|---|---|---|
| Lint (ESLint, regras Next/React) | `npm run lint` | sem erros |
| Tipos (TypeScript strict) | `npm run typecheck` | sem erros |
| Unitários (Vitest) | `npm test` | **48/48 passaram** |
| Base de dados (SQL, várias contas) | `npm run test:db` | **todas as asserções passaram** |
| E2E (Playwright, desktop + Pixel 7) | `npm run test:e2e` | **19/19 passaram** |
| Dependências | `npm audit` | 0 vulnerabilidades |

## Cobertura por requisito

| Requisito | Como foi testado |
|---|---|
| Isolamento entre contas / RLS | `supabase/tests/10_rls_test.sql`: conta B não lê, altera nem apaga dados de A em **todas** as tabelas; não cria dados em nome de A; não associa hábitos de A; não atribui conquistas; não escreve na auditoria; papel anónimo sem acesso a tabelas nem RPC. `20_save_functions_test.sql`: o mesmo através das funções RPC. |
| Escalada de privilégios | Alterar `id`/`user_id`, catálogo de conquistas e funções privadas → rejeitado. |
| Conclusões duplicadas | `unique(habit_id, completed_on)` testado; reenvio da mesma operação → `ignorado`. |
| Sincronização e conflitos | SQL: idempotência, versão antiga não sobrepõe recente, remoção antiga não apaga recente. Vitest: fila coalescente, sem perda em erro de rede/500/401, remoção só após confirmação, operações rejeitadas guardadas, acção feita durante o envio não perdida, lotes de 50. |
| Modo offline | Playwright: service worker instalado, navegação sem rede → `/offline`, registo offline fica na fila, contador visível, regresso da rede sem sessão mantém o registo e avisa. |
| Sequências, estatísticas, revisão, gamificação | Vitest com casos de fronteira (dias neutros, hoje por cumprir, parciais, arquivados, fusos, sem dados → "—"). Sequência SQL coincide com a TS (8 dias). |
| Validação | Vitest: hábitos, objectivos, diário, registo, sincronização (tipos, UUID, datas, limite, campos extra removidos). E2E: validação no servidor no login e registo. |
| Integridade | Datas futuras, nomes vazios, meta 0, fuso inválido, dia inválido, objectivo terminando antes de começar, diário duplicado → rejeitados. |
| Eliminação de conta | SQL: utilizador, hábitos, conclusões, diário, auditoria e conquistas removidos; dados de outra conta intactos. |
| Segurança HTTP | E2E: CSP com nonce sem `unsafe-eval`, todos os scripts com nonce e sem violações, HSTS, X-Frame-Options, nosniff, Referrer/Permissions-Policy, sem `X-Powered-By`. |
| Protecção de rotas | E2E: 12 páginas privadas redireccionam sem sessão; cookie forjado não dá acesso. |
| Segurança das APIs | E2E: `/api/sync` rejeita outra origem (403), pedidos sem origem (403), sem sessão (401), sem CORS; `/api/export` exige sessão; ligação de confirmação inválida/`//domínio` não cria sessão nem redirecciona para fora. Vitest: limitador, verificação de origem, CSV contra injecção de fórmulas. |
| PWA | E2E: manifesto válido, ícones PNG 192/512/maskable servidos. |
| Exportação | Vitest: formato CSV. A rota exige sessão (E2E). |

## O que NÃO foi testado (e porquê)

Não foi possível criar um projecto Supabase real neste ambiente (sem credenciais, e as imagens Docker do Supabase local não puderam ser descarregadas). Por isso, **não afirmo** que os seguintes fluxos funcionam ponta-a-ponta — o código está escrito e tipado, mas falta validação com um projecto real:

- Registo, confirmação de email, login, recuperação de palavra-passe e logout contra o Supabase Auth real.
- Fluxos autenticados na interface: criar/editar/arquivar/eliminar hábitos, registar conclusões online, calendário, estatísticas com dados, objectivos, diário, foco, conquistas, notificações, exportação com dados, eliminação de conta pela interface.
- Sincronização online completa cliente → `/api/sync` → RPC (cada parte foi testada separadamente).
- Lembretes por notificação num dispositivo real.
- Instalação PWA em Android e iOS físicos (o comportamento foi testado num Chromium com perfil Pixel 7 emulado).

Os testes SQL usam um *stub* mínimo do Supabase (`supabase/tests/00_supabase_stub.sql`: papéis `anon`/`authenticated`, `auth.users`, `auth.uid()` idêntico ao do Supabase e os privilégios por omissão). Correm as migrações reais sem alterações.

## Próximo passo recomendado
Com um projecto Supabase de teste: aplicar as migrações, correr `npm run test:db` contra ele (definindo `PGHOST`, `PGUSER`, etc. — ver nota abaixo) e percorrer o guia de utilização com duas contas. Os testes E2E aceitam `E2E_SUPABASE_URL`/`E2E_SUPABASE_ANON_KEY` para correr contra esse projecto.

> Nota: `test:db` apaga e recria a base `habitpro_test` e instala o *stub* — **não** o executes contra a base de produção.
