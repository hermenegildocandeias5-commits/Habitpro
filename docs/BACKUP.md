# Plano de backup e recuperação

> Sincronização entre dispositivos **não é** backup: uma eliminação acidental sincroniza-se para todos os dispositivos. É preciso uma cópia independente.

## Camadas

| Camada | Frequência | Responsável | Notas |
|---|---|---|---|
| 1. Exportação pessoal (JSON) | Semanal/mensal | Utilizador | *Definições → Exportar*. Guardar fora do Supabase (disco, outra nuvem). |
| 2. Dump lógico da base (`pg_dump`) | Diária ou semanal | Responsável pela instalação | Script abaixo. Funciona em qualquer plano. |
| 3. Backups do fornecedor | Automático | Supabase | Disponibilidade e retenção dependem do plano — confirmar em *Database → Backups*. Não contar com isto no plano gratuito. |

## Dump lógico (camada 2)

Usa a *connection string* (Session pooler) de *Project Settings → Database*. Guardar a palavra-passe num gestor de segredos, nunca no repositório.

```bash
# Requer pg_dump compatível com a versão do servidor
export PGURL='postgresql://postgres.<ref>:<password>@<host>:5432/postgres'
D=$(date +%F)
pg_dump "$PGURL" --schema=public --data-only --no-owner -Fc -f habitpro-dados-$D.dump
# Utilizadores do Auth (necessários para as FKs ao restaurar)
pg_dump "$PGURL" --table=auth.users --data-only --no-owner -Fc -f habitpro-auth-$D.dump
# Cifrar antes de guardar fora (exemplo com age ou gpg)
gpg --symmetric --cipher-algo AES256 habitpro-dados-$D.dump
```

Pode ser automatizado num GitHub Action agendado com o URL num *secret* do repositório (o artefacto deve ser cifrado).

## Recuperação

1. Criar um projecto Supabase novo (ou usar o existente após incidente).
2. Aplicar as migrações: `supabase db push` ou executar `supabase/migrations/*.sql` por ordem no SQL Editor.
3. Restaurar utilizadores e depois dados:
   ```bash
   pg_restore -d "$NOVO_PGURL" --data-only --disable-triggers habitpro-auth-AAAA-MM-DD.dump
   pg_restore -d "$NOVO_PGURL" --data-only --disable-triggers habitpro-dados-AAAA-MM-DD.dump
   ```
   (`--disable-triggers` evita entradas de auditoria duplicadas e a validação de datas durante o restauro.)
   **Atenção:** desactivar triggers exige privilégios elevados. Se o Supabase recusar, usa a alternativa oficial
   `supabase db dump --data-only -f dados.sql` (o ficheiro inclui `SET session_replication_role = replica`) e restaura com
   `psql "$NOVO_PGURL" -f dados.sql`, seguindo o guia de migração/restauro da documentação do Supabase.
   Este procedimento ainda não foi ensaiado num projecto Supabase real — fazê-lo no primeiro teste trimestral.
4. Verificar contagens (`select count(*) from habits;` …) e entrar com uma conta de teste.
5. Actualizar `SUPABASE_URL`/`SUPABASE_ANON_KEY` na plataforma de alojamento se o projecto mudou.

## Teste periódico de restauração (trimestral)

1. Fazer um dump da produção.
2. Restaurar num projecto/base descartável (um PostgreSQL local serve: `npm run test:db` mostra como preparar o schema `auth` mínimo).
3. Comparar contagens por tabela com a produção e abrir uma exportação JSON.
4. Registar data, duração e problemas num ficheiro `docs/registos-restauro.md`.

## Retenção da auditoria
Agendar no Supabase (extensão `pg_cron`, *Database → Extensions*):
```sql
select cron.schedule('purge-audit', '15 3 * * *', $$select private.purge_old_audit_logs()$$);
```
