# HABITPRO

**A tua disciplina constrói o teu futuro.**

Aplicação gratuita e privada de gestão de hábitos, objectivos e desenvolvimento pessoal — web (Windows, macOS, Linux), Android e iOS (PWA). Português, localização inicial para Angola (fuso Africa/Luanda). Sem pagamentos, assinaturas, publicidade ou venda de dados.

## Funcionalidades
Painel diário · gestão de hábitos (categorias, frequência, dias, horários, metas, parcial, arquivo, histórico) · calendário mensal/semanal com correcções · estatísticas (semana, mês, ano, comparação, categorias, consistência) · objectivos · gamificação pessoal (pontos, níveis, medalhas) · diário privado · modo foco · revisão semanal com sugestões baseadas nos dados · notificações locais e resumos · perfil, tema claro/escuro, exportação JSON/CSV, eliminação de conta · PWA com modo offline e sincronização.

## Tecnologia
Next.js 16 (App Router) · TypeScript strict · Tailwind CSS 4 · Supabase (Auth + PostgreSQL + RLS) · Zod · Recharts · Vitest · Playwright.

## Início rápido
```bash
cp .env.example .env.local   # preencher com o teu projecto Supabase
npm install
npm run dev
```
Instruções completas (Supabase, emails, publicação na Vercel, limites dos planos gratuitos): [docs/PUBLICACAO.md](docs/PUBLICACAO.md).

## Scripts
| Comando | Descrição |
|---|---|
| `npm run dev` / `build` / `start` | Desenvolvimento, build e produção |
| `npm run lint`, `typecheck` | ESLint e TypeScript |
| `npm test` | Testes unitários (Vitest) |
| `npm run test:db` | Migrações + testes RLS/integridade em PostgreSQL local |
| `npm run test:e2e` | Playwright sobre a build de produção |
| `npm run test:all` | Tudo, por ordem |

## Documentação
- [Arquitectura e plano de fases](docs/ARQUITECTURA.md)
- [Modelo da base de dados](docs/BASE-DE-DADOS.md) · migrações em `supabase/migrations/`
- [Segurança](SECURITY.md) · [Privacidade](PRIVACY.md)
- [Testes e auditoria](docs/TESTES.md)
- [Backup e recuperação](docs/BACKUP.md)
- [Notificações (capacidades e limites)](docs/NOTIFICACOES.md)
- [Guia de utilização](docs/GUIA.md)
