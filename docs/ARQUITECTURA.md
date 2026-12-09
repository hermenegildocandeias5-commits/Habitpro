# HABITPRO — Arquitectura (Fase 1)

## 1. Arquitectura geral

```
 Navegador / PWA (Android, iOS, desktop)
 ├─ React (Next.js App Router) — páginas renderizadas no servidor
 ├─ Service Worker (public/sw.js) — ficheiros estáticos em cache, fallback /offline
 └─ IndexedDB — fila de operações pendentes + cópia mínima dos hábitos de hoje
          │  HTTPS, mesma origem, cookies httpOnly (sem tokens acessíveis a JavaScript)
          ▼
 Servidor Next.js (Vercel ou equivalente, runtime Node.js)
 ├─ src/proxy.ts — nonce + CSP, renovação da sessão, redireccionamento de páginas privadas
 ├─ Server Components — leitura de dados (camada de acesso em src/lib/data)
 ├─ Server Actions — escritas validadas com Zod (CSRF verificado pelo Next.js)
 └─ Route Handlers — /api/sync (fila offline), /api/export, /auth/confirmar
          │  chave anon + JWT do utilizador → a RLS aplica-se a cada pedido
          ▼
 Supabase
 ├─ Auth — contas, verificação de email, recuperação, sessões
 └─ PostgreSQL — tabelas com RLS, funções RPC, triggers de integridade e auditoria
```

Decisões principais:

| Decisão | Motivo |
|---|---|
| O browser **nunca** fala directamente com o Supabase | Permite cookies de sessão `httpOnly`, CSP com `connect-src 'self'` e um único ponto de validação. |
| A chave `service_role` não é usada | A eliminação de conta é feita por `delete_my_account()` (SECURITY DEFINER limitada a `auth.uid()`). Menos segredos = menos risco. |
| RLS + chaves estrangeiras compostas `(id, user_id)` | Mesmo um erro na aplicação não permite ligar dados de contas diferentes. |
| IDs de conclusão gerados no cliente + `unique(habit_id, completed_on)` | Operações offline idempotentes, sem duplicados. |
| Cálculos (sequências, estatísticas, revisão) em funções puras TypeScript | Testáveis, sem dados inventados, iguais no servidor e na interface. |
| Sem `cacheComponents` | Todas as páginas dependem da sessão e da CSP com nonce: renderização dinâmica é o modelo mais simples e correcto. |
| Notificações locais (sem push) | Funcionam sem servidor adicional nem custos; a limitação é explícita (ver NOTIFICACOES.md). |

## 2. Estrutura de pastas

```
habitpro/
├─ public/                 sw.js, ícones da PWA
├─ scripts/                generate-icons.mjs
├─ src/
│  ├─ proxy.ts             CSP/nonce, sessão, protecção de rotas
│  ├─ app/
│  │  ├─ (public)/         início, entrar, registar, recuperar, redefinir, privacidade, termos
│  │  ├─ (app)/            painel, habitos, calendario, estatisticas, objectivos, diario, foco,
│  │  │                    revisao, conquistas, notificacoes, definicoes, mais
│  │  ├─ actions/          Server Actions (auth, habits, goals, diary, focus, settings)
│  │  ├─ api/sync, api/export, auth/confirmar
│  │  ├─ offline/          página servida sem ligação
│  │  └─ manifest.ts, layout.tsx, globals.css
│  ├─ components/          UI (formulários, gráficos, sincronização, navegação)
│  └─ lib/
│     ├─ domain/           datas, sequências, estatísticas, revisão, gamificação (puro)
│     ├─ data/             acesso a dados no servidor (server-only)
│     ├─ offline/          IndexedDB: fila e cópia local
│     ├─ security/         CSP, mesma origem, rate limiting, guarda das APIs
│     ├─ supabase/         cliente do servidor e endurecimento de cookies
│     └─ validation/       esquemas Zod
├─ supabase/migrations/    migrações SQL versionadas
├─ supabase/tests/         testes SQL (RLS, integridade, funções) com 2+ contas
├─ tests/unit/             Vitest
└─ tests/e2e/              Playwright
```

## 3. Modelo de dados

Ver [BASE-DE-DADOS.md](BASE-DE-DADOS.md).

## 4. Estratégia de segurança

Ver [../SECURITY.md](../SECURITY.md).

## 5. Plano de execução e estado

| Fase | Conteúdo | Estado |
|---|---|---|
| 1 | Arquitectura e planeamento | Concluída (este documento) |
| 2 | Estrutura do projecto (Next.js 16, TS strict, Tailwind 4) | Concluída |
| 3 | Base de dados e autenticação (migrações, Supabase Auth) | Concluída — testada em PostgreSQL local; Auth real por validar num projecto Supabase |
| 4 | Segurança e autorização (RLS, CSP, CSRF, rate limiting) | Concluída — ver relatório em TESTES.md |
| 5 | Painel e gestão de hábitos | Concluída |
| 6 | Calendário e estatísticas | Concluída |
| 7 | Objectivos, diário e modo foco | Concluída |
| 8 | Gamificação e notificações | Concluída (notificações locais; sem push em segundo plano) |
| 9 | PWA e sincronização offline | Concluída |
| 10 | Testes e auditoria | Concluída para o que é testável sem projecto Supabase real (ver TESTES.md) |
| 11 | Documentação e publicação | Documentação concluída; a publicação exige as tuas credenciais (ver PUBLICACAO.md) |

Fora do âmbito da versão 1: fotografia de perfil (evita armazenamento de ficheiros e respectivas políticas), notificações push em segundo plano, encriptação aplicacional adicional do diário.
