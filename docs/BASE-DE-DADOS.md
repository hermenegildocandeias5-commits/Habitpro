# Modelo da base de dados

PostgreSQL (Supabase). Migrações em `supabase/migrations/` — aplicar por ordem.

| Migração | Conteúdo |
|---|---|
| `…0001_schema.sql` | Tipos, tabelas, índices, triggers de `updated_at`, validação de fuso e de datas, criação automática do perfil |
| `…0002_security.sql` | Privilégios, RLS em todas as tabelas, auditoria e retenção |
| `…0003_functions.sql` | Sincronização idempotente, sequências, métricas, conquistas, eliminação de conta, catálogo de conquistas |
| `…0004_save_functions.sql` | Gravação transaccional de hábitos (com horários) e objectivos (com hábitos associados) |

## Tabelas

| Tabela | Propósito | Regras de integridade relevantes |
|---|---|---|
| `profiles` | Nome, fuso (Africa/Luanda), idioma, tema, preferências de notificação | PK = `auth.users.id`; fuso validado; só colunas de preferências são actualizáveis |
| `habits` | Hábitos (categoria, frequência, meta, unidade, início, arquivo) | Nome 1–80, meta > 0; `unique(id, user_id)` para FKs compostas |
| `habit_schedules` | Um registo por dia da semana (0=domingo) + horário opcional | `unique(habit_id, weekday)`; FK composta → mesmo dono |
| `habit_completions` | Conclusão/parcial/não cumprido por hábito e dia | **`unique(habit_id, completed_on)`**; id gerado no cliente; sem datas futuras (tolerância +1 dia); `client_updated_at` para conflitos |
| `goals` / `goal_habits` | Objectivos (curto/médio/longo prazo) e hábitos associados | Data prevista ≥ início; progresso 0–100; FKs compostas impedem associar hábitos de outra conta |
| `reminders` | Lembretes (hora + dias) | Dias ⊆ {0..6} |
| `achievements` | Catálogo público de conquistas | Só leitura para utilizadores |
| `user_achievements` | Conquistas obtidas | PK `(user_id, code)` → impossível duplicar; **sem** permissão de escrita para utilizadores |
| `diary_entries` | Diário (reflexão, aprendizagens, vitórias, dificuldades, motivos, plano) | Uma entrada por dia; auditoria regista só a acção, não o texto |
| `focus_sessions` | Sessões de foco | id gerado no cliente (reenvio não duplica) |
| `notifications` | Caixa de notificações da aplicação (resumos) | `unique(user_id, dedupe_key)` → um resumo por dia/semana |
| `audit_logs` | Histórico de alterações (hábitos, conclusões, objectivos, diário) | Escrita só por trigger; leitura só do próprio; retenção 365 dias |

Todas as tabelas pessoais: `user_id → auth.users(id) ON DELETE CASCADE`, índices por `user_id`, RLS com `user_id = (select auth.uid())`.

## Funções expostas (RPC, papel `authenticated`)

| Função | Tipo | Descrição |
|---|---|---|
| `sync_upsert_completion(...)` | INVOKER (RLS aplica-se) | Insere/actualiza a conclusão; só substitui se `client_updated_at` for mais recente. Devolve `aplicado`/`ignorado` |
| `sync_delete_completion(...)` | INVOKER | Remove só se a versão no servidor não for mais recente |
| `save_habit(...)`, `save_goal(...)` | INVOKER | Gravação atómica com horários/associações |
| `get_my_metrics()` | DEFINER, limitada a `auth.uid()` | Contagens reais para pontos e conquistas |
| `evaluate_my_achievements()` | DEFINER, limitada a `auth.uid()` | Atribui conquistas em falta (idempotente) |
| `delete_my_account()` | DEFINER, limitada a `auth.uid()` | Remove o utilizador; dados em cascata; limpa auditoria |

Funções internas ficam no schema `private` (não exposto pela API, sem `EXECUTE` para utilizadores).

## Regras de cálculo

- **Programado**: o hábito está programado num dia se `dia ≥ início`, `dia < data de arquivo` e o dia da semana consta dos horários.
- **Taxa de cumprimento** = Σ pontuação / nº de ocorrências programadas (concluído = 1; parcial = valor/meta, máx. 0,99; não cumprido ou sem registo = 0). Sem ocorrências → "—" (não 0%).
- **Sequência de um hábito**: dias programados consecutivos concluídos; dias não programados são neutros; hoje ainda por cumprir não quebra a sequência. Igual em TypeScript (`streaks.ts`) e SQL (`private.habit_best_streak`).
- **Sequência global**: dias em que todos os hábitos programados foram concluídos.
- **Pontos**: 10 por conclusão, 4 por parcial, 5 por sessão de foco, 2 por entrada no diário, 25 por objectivo concluído, mais os pontos das conquistas. Falhar dias nunca retira pontos.
- **Nível** n exige 50·n·(n−1) pontos.
