# Instalação, execução e publicação

## Requisitos
- Node.js ≥ 20.9 (testado com 22), npm.
- Uma conta Supabase (plano gratuito) e, para publicar, uma conta Vercel (plano Hobby) ou outra plataforma Node.js.
- Opcional para testes da base: PostgreSQL 15+ local com `psql`.

## 1. Criar o projecto Supabase
1. Em supabase.com → *New project*. Escolhe uma região próxima (ex.: `eu-west` ou a mais próxima de Angola disponível).
2. Aplicar as migrações — **uma** das opções:
   - SQL Editor: colar e executar **uma vez** o ficheiro `supabase/setup.sql` (todas as migrações por ordem; gerado a partir de `supabase/migrations/` — regenerar se as migrações mudarem);
   - ou CLI: `npx supabase link --project-ref <ref>` e `npx supabase db push`.
3. *Authentication → Sign In / Providers → Email*: activar **Confirm email**. Palavra-passe mínima: 10.
4. *Authentication → URL Configuration*: `Site URL` = `https://<o-teu-domínio>`; acrescentar `https://<o-teu-domínio>/auth/confirmar` (e `http://localhost:3000/auth/confirmar` para desenvolvimento) em *Redirect URLs*.
5. *Authentication → Email Templates* — alterar as ligações:
   - **Confirm signup**: `{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=email`
   - **Reset password**: `{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=recovery`
   Traduz também os textos para português.
6. Recomendado: configurar SMTP próprio (*Authentication → SMTP*). O serviço de email integrado tem limites muito baixos de envios por hora, pensados apenas para testes.
7. Copiar `Project URL` e a chave **anon/publishable** (*Project Settings → API*). **Não** copies a `service_role`.

## 2. Executar localmente
```bash
cp .env.example .env.local   # preencher SUPABASE_URL, SUPABASE_ANON_KEY, SITE_URL
npm install
npm run dev                  # http://localhost:3000
```
O service worker só é registado na build de produção: `npm run build && npm start`.

## 3. Testes
```bash
npm run lint && npm run typecheck
npm test            # Vitest (lógica, validação, fila offline, segurança)
npm run test:db     # migrações + RLS com várias contas (PostgreSQL local; usa PGHOST/PGUSER)
npm run build && npm run test:e2e   # Playwright (desktop + Android emulado)
npm run audit
```

## 4. Publicar na Vercel
1. Colocar o repositório no GitHub (privado ou público — não contém segredos).
2. Vercel → *Add New Project* → importar o repositório (framework: Next.js).
3. *Environment Variables* (Production e Preview): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SITE_URL=https://<domínio>`.
4. *Deploy*. HTTPS é automático.
5. Actualizar `Site URL`/*Redirect URLs* no Supabase com o domínio final.
6. Verificar: abrir `/entrar`, criar conta, confirmar email, criar um hábito, instalar a PWA no Android (Chrome → *Instalar aplicação*) e no iOS (Safari → Partilhar → *Adicionar ao ecrã principal*).

Outras plataformas: qualquer serviço que execute `npm run build && npm start` em Node.js ≥ 20.9 (ex.: Render, Railway, VPS com HTTPS). Definir as mesmas variáveis.

## 5. Limites dos planos gratuitos (confirmar nas páginas de preços — mudam com frequência)

| Serviço | Limites a vigiar (aproximados à data de escrita) | Risco |
|---|---|---|
| Supabase Free | ~500 MB de base de dados; projectos **pausados após ~1 semana sem actividade**; número limitado de projectos activos; email integrado com poucos envios/hora; sem backups descarregáveis | Pausa por inactividade; perda sem backup próprio → seguir BACKUP.md |
| Vercel Hobby | Uso **não comercial**; quotas mensais de largura de banda e invocações de funções; cron limitado | Uso pessoal está dentro dos termos |

Estimativa de dados: um utilizador com 10 hábitos durante 1 ano gera ~3 650 conclusões (≈1–2 MB com índices e auditoria). Muito abaixo dos limites para uso pessoal. Alerta: a auditoria cresce com cada correcção; a retenção de 365 dias (pg_cron) mantém-na controlada.

Não há garantia de alojamento gratuito ilimitado ou permanente: os fornecedores podem mudar condições.
