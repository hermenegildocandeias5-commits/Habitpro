-- Testes de isolamento entre duas contas (A e B), RLS, privilégios, integridade e funções.
-- Cada falha lança uma excepção e interrompe a execução (ON_ERROR_STOP).
\set A '''aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'''
\set B '''bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'''

\o /dev/null
create schema t;
grant usage on schema t to authenticated, anon;
create function t.ok(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'FALHOU: %', msg; end if; end $$;
-- Executa SQL e exige que falhe.
create function t.fails(sql text, msg text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then return; end;
  raise exception 'FALHOU (devia ter sido rejeitado): %', msg;
end $$;
create function t.login(uid uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true); end $$;
grant execute on all functions in schema t to authenticated, anon;

-- Contas
insert into auth.users (id, email, raw_user_meta_data) values
  (:A, 'a@teste.local', '{"display_name":"Ana"}'), (:B, 'b@teste.local', '{}');
select t.ok((select count(*) from public.profiles) = 2, 'perfil criado automaticamente');
select t.ok((select display_name from public.profiles where id = :A) = 'Ana', 'nome vindo dos metadados');

-- ------------------------------------------------------------ dados da conta A
begin;
set local role authenticated;
select t.login(:A);
insert into public.habits (id, name, category, frequency, start_date)
  values ('a0000000-0000-4000-8000-000000000001', 'Ler 20 páginas', 'leitura', 'diaria', current_date - 10);
insert into public.habit_schedules (habit_id, weekday) select 'a0000000-0000-4000-8000-000000000001', g from generate_series(0,6) g;
insert into public.habit_completions (id, habit_id, completed_on, value, status)
  select gen_random_uuid(), 'a0000000-0000-4000-8000-000000000001', current_date - g, 20, 'concluido' from generate_series(1,8) g;
insert into public.goals (id, title, horizon) values ('a0000000-0000-4000-8000-0000000000a1', 'Ler 12 livros', 'longo');
insert into public.goal_habits (goal_id, habit_id) values ('a0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-000000000001');
insert into public.diary_entries (entry_date, reflection) values (current_date, 'Texto privado da Ana');
insert into public.focus_sessions (id, planned_minutes, actual_seconds, started_at, ended_at, status)
  values (gen_random_uuid(), 25, 1500, now() - interval '25 min', now(), 'concluida');
insert into public.reminders (label, time_of_day) values ('Ler', '21:00');
insert into public.notifications (kind, title, dedupe_key) values ('sistema', 'Olá', 'x1');
select t.ok((select count(*) from public.habit_completions) = 8, 'A vê as suas 8 conclusões');
select t.ok((select count(*) from public.audit_logs) > 0, 'A vê os seus registos de auditoria');
select t.ok((select count(*) from public.audit_logs where table_name = 'diary_entries' and (old_data is not null or new_data is not null)) = 0,
            'auditoria do diário não guarda o texto');
commit;

-- ------------------------------------------------------------ conta B não vê nem altera dados de A
begin;
set local role authenticated;
select t.login(:B);
select t.ok((select count(*) from public.profiles) = 1, 'B só vê o próprio perfil');
select t.ok((select count(*) from public.habits) = 0, 'B não vê hábitos de A');
select t.ok((select count(*) from public.habit_schedules) = 0, 'B não vê horários de A');
select t.ok((select count(*) from public.habit_completions) = 0, 'B não vê conclusões de A');
select t.ok((select count(*) from public.goals) = 0, 'B não vê objectivos de A');
select t.ok((select count(*) from public.goal_habits) = 0, 'B não vê associações de A');
select t.ok((select count(*) from public.diary_entries) = 0, 'B não vê o diário de A');
select t.ok((select count(*) from public.focus_sessions) = 0, 'B não vê sessões de foco de A');
select t.ok((select count(*) from public.reminders) = 0, 'B não vê lembretes de A');
select t.ok((select count(*) from public.notifications) = 0, 'B não vê notificações de A');
select t.ok((select count(*) from public.audit_logs) = 0, 'B não vê auditoria de A');
select t.ok((select count(*) from public.achievements) > 0, 'B vê o catálogo público de conquistas');

update public.habits set name = 'pirateado' where id = 'a0000000-0000-4000-8000-000000000001';
delete from public.habit_completions;
delete from public.diary_entries;
update public.profiles set display_name = 'pirateado' where id = :A;
commit;
select t.ok((select name from public.habits where id = 'a0000000-0000-4000-8000-000000000001') = 'Ler 20 páginas', 'B não alterou hábito de A');
select t.ok((select count(*) from public.habit_completions) = 8, 'B não apagou conclusões de A');
select t.ok((select count(*) from public.diary_entries) = 1, 'B não apagou o diário de A');
select t.ok((select display_name from public.profiles where id = :A) = 'Ana', 'B não alterou perfil de A');

begin;
set local role authenticated;
select t.login(:B);
-- Inserir com user_id de A
select t.fails($$insert into public.habits (user_id, name) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'x')$$, 'B cria hábito em nome de A');
-- Registar conclusão num hábito de A (FK composta impede)
select t.fails($$insert into public.habit_completions (id, habit_id, completed_on, status) values (gen_random_uuid(), 'a0000000-0000-4000-8000-000000000001', current_date, 'concluido')$$, 'B conclui hábito de A');
select t.fails($$select public.sync_upsert_completion(gen_random_uuid(), 'a0000000-0000-4000-8000-000000000001', current_date, 1, 'concluido', '', now())$$, 'B sincroniza conclusão no hábito de A');
select t.ok(public.sync_delete_completion('a0000000-0000-4000-8000-000000000001', current_date - 1, now()) = 'ignorado', 'B não apaga conclusão de A via RPC');
-- Associar o objectivo de A a hábito de B
insert into public.habits (id, name) values ('b0000000-0000-4000-8000-000000000001', 'Correr');
select t.fails($$insert into public.goal_habits (goal_id, habit_id) values ('a0000000-0000-4000-8000-0000000000a1', 'b0000000-0000-4000-8000-000000000001')$$, 'B associa hábito ao objectivo de A');
-- Atribuir conquistas a si próprio directamente
select t.fails($$insert into public.user_achievements (user_id, achievement_code) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'centena')$$, 'B atribui conquista a si próprio');
-- Escrever na auditoria
select t.fails($$insert into public.audit_logs (user_id, table_name, record_id, action) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'x', 'x', 'INSERT')$$, 'B escreve na auditoria');
select t.fails($$delete from public.audit_logs$$, 'B apaga auditoria');
-- Mudar a chave do próprio perfil (escalada)
select t.fails($$update public.profiles set id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$, 'B muda o id do perfil');
select t.fails($$update public.habits set user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$, 'B transfere hábito para A');
-- Alterar catálogo de conquistas
select t.fails($$update public.achievements set points = 99999$$, 'B altera catálogo');
-- Funções privadas
select t.fails($$select private.user_metrics('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')$$, 'B chama função privada');
commit;

-- ------------------------------------------------------------ papel anónimo
begin;
set local role anon;
select t.fails($$select count(*) from public.habits$$, 'anon lê hábitos');
select t.fails($$select count(*) from public.profiles$$, 'anon lê perfis');
select t.fails($$select count(*) from public.achievements$$, 'anon lê catálogo');
select t.fails($$select public.get_my_metrics()$$, 'anon chama RPC');
select t.fails($$select public.delete_my_account()$$, 'anon elimina conta');
commit;

-- ------------------------------------------------------------ integridade
begin;
set local role authenticated;
select t.login(:A);
select t.fails($$insert into public.habit_completions (id, habit_id, completed_on, status) values (gen_random_uuid(), 'a0000000-0000-4000-8000-000000000001', current_date - 1, 'concluido')$$, 'conclusão duplicada no mesmo dia');
select t.fails($$insert into public.habit_completions (id, habit_id, completed_on, status) values (gen_random_uuid(), 'a0000000-0000-4000-8000-000000000001', current_date + 5, 'concluido')$$, 'conclusão em data futura');
select t.fails($$insert into public.habits (name) values ('   ')$$, 'nome vazio');
select t.fails($$insert into public.habits (name, target_value) values ('x', 0)$$, 'meta zero');
select t.fails($$update public.profiles set timezone = 'Lua/Base'$$, 'fuso inválido');
select t.fails($$insert into public.habit_schedules (habit_id, weekday) values ('a0000000-0000-4000-8000-000000000001', 7)$$, 'dia da semana inválido');
select t.fails($$insert into public.goals (title, horizon, start_date, target_date) values ('x', 'curto', current_date, current_date - 1)$$, 'objectivo termina antes de começar');
select t.fails($$insert into public.diary_entries (entry_date) values (current_date)$$, 'duas entradas de diário no mesmo dia');
update public.profiles set timezone = 'Europe/Lisbon';
select t.ok((select timezone from public.profiles) = 'Europe/Lisbon', 'fuso válido aceite');
update public.profiles set timezone = 'Africa/Luanda';
commit;

-- ------------------------------------------------------------ sincronização idempotente e conflitos
begin;
set local role authenticated;
select t.login(:A);
select t.ok(public.sync_upsert_completion('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', current_date, 10, 'parcial', '', '2026-01-01T10:00:00Z') = 'aplicado', 'primeiro envio aplicado');
select t.ok(public.sync_upsert_completion('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', current_date, 10, 'parcial', '', '2026-01-01T10:00:00Z') = 'ignorado', 'reenvio idêntico ignorado');
select t.ok((select count(*) from public.habit_completions where completed_on = current_date) = 1, 'sem duplicação após reenvio');
select t.ok(public.sync_upsert_completion('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', current_date, 20, 'concluido', '', '2026-01-01T11:00:00Z') = 'aplicado', 'versão mais recente de outro dispositivo aplicada');
select t.ok(public.sync_upsert_completion('c0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', current_date, 5, 'parcial', '', '2026-01-01T09:00:00Z') = 'ignorado', 'versão antiga não sobrepõe a recente');
select t.ok((select status::text from public.habit_completions where completed_on = current_date) = 'concluido', 'estado final = mais recente');
select t.ok(public.sync_delete_completion('a0000000-0000-4000-8000-000000000001', current_date, '2026-01-01T10:30:00Z') = 'ignorado', 'remoção antiga não apaga versão mais recente');
select t.ok(public.sync_delete_completion('a0000000-0000-4000-8000-000000000001', current_date, '2026-01-01T12:00:00Z') = 'aplicado', 'remoção recente aplicada');
select t.ok((select count(*) from public.audit_logs where table_name = 'habit_completions' and action = 'UPDATE') >= 1, 'correcções preservadas na auditoria');
commit;

-- ------------------------------------------------------------ conquistas e métricas
begin;
set local role authenticated;
select t.login(:A);
select t.ok((public.get_my_metrics() ->> 'completions')::int = 8, 'métrica de conclusões real');
select t.ok((public.get_my_metrics() ->> 'best_streak')::int = 8, 'melhor sequência = 8 dias consecutivos');
select t.ok((select count(*) from public.evaluate_my_achievements()) >= 4, 'conquistas atribuídas');
select t.ok((select count(*) from public.evaluate_my_achievements()) = 0, 'segunda avaliação não duplica');
select t.ok((select count(*) from public.user_achievements where achievement_code = 'sequencia_7') = 1, 'conquista de sequência 7');
commit;
begin;
set local role authenticated;
select t.login(:B);
select t.ok((public.get_my_metrics() ->> 'completions')::int = 0, 'métricas de B não incluem dados de A');
select t.ok((select count(*) from public.user_achievements) = 0, 'B não vê conquistas de A');
commit;

-- ------------------------------------------------------------ eliminação de conta
begin;
set local role authenticated;
select t.login(:A);
select public.delete_my_account();
commit;
select t.ok(not exists (select 1 from auth.users where id = :A), 'utilizador A removido do Auth');
select t.ok((select count(*) from public.habits where user_id = :A) = 0, 'hábitos de A removidos');
select t.ok((select count(*) from public.habit_completions where user_id = :A) = 0, 'conclusões de A removidas');
select t.ok((select count(*) from public.diary_entries where user_id = :A) = 0, 'diário de A removido');
select t.ok((select count(*) from public.audit_logs where user_id = :A) = 0, 'auditoria de A removida');
select t.ok((select count(*) from public.user_achievements where user_id = :A) = 0, 'conquistas de A removidas');
select t.ok((select count(*) from public.habits where user_id = :B) = 1, 'dados de B intactos');

\echo '  ✔ RLS, isolamento, integridade, sincronização, conquistas e eliminação de conta'
