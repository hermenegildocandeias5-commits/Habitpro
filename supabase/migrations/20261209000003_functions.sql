-- HABITPRO — Migração 0003: funções RPC, conquistas e eliminação de conta

-- ---------------------------------------------------------------- sincronização idempotente
-- SECURITY INVOKER: as políticas RLS do utilizador aplicam-se.
-- Conflitos: "último a escrever ganha", comparando client_updated_at (hora da acção no dispositivo).
-- Devolve 'aplicado' ou 'ignorado' (repetição ou versão mais antiga do que a do servidor).
create or replace function public.sync_upsert_completion(
  p_id uuid, p_habit_id uuid, p_date date, p_value numeric,
  p_status public.completion_status, p_note text, p_client_updated_at timestamptz
) returns text
language plpgsql security invoker set search_path = '' as $$
declare v_done boolean;
begin
  if auth.uid() is null then
    raise exception 'Não autenticado' using errcode = '42501';
  end if;
  insert into public.habit_completions as c
    (id, user_id, habit_id, completed_on, value, status, note, client_updated_at)
  values (p_id, auth.uid(), p_habit_id, p_date, p_value, p_status, coalesce(p_note, ''), p_client_updated_at)
  on conflict (habit_id, completed_on) do update
    set value = excluded.value, status = excluded.status, note = excluded.note,
        client_updated_at = excluded.client_updated_at
    where c.client_updated_at < excluded.client_updated_at
  returning true into v_done;
  return case when v_done then 'aplicado' else 'ignorado' end;
end $$;

create or replace function public.sync_delete_completion(
  p_habit_id uuid, p_date date, p_client_updated_at timestamptz
) returns text
language plpgsql security invoker set search_path = '' as $$
declare v_count integer;
begin
  if auth.uid() is null then
    raise exception 'Não autenticado' using errcode = '42501';
  end if;
  delete from public.habit_completions
   where habit_id = p_habit_id and completed_on = p_date
     and user_id = auth.uid() and client_updated_at <= p_client_updated_at;
  get diagnostics v_count = row_count;
  return case when v_count > 0 then 'aplicado' else 'ignorado' end;
end $$;

-- ---------------------------------------------------------------- sequências
-- Sequência máxima de um hábito: dias programados consecutivos com estado 'concluido'.
-- Dias não programados são neutros (não quebram nem somam).
create or replace function private.habit_best_streak(p_habit uuid, p_user uuid) returns integer
language plpgsql stable security definer set search_path = '' as $$
declare
  v_start date; v_today date; d date;
  v_days smallint[]; v_done date[];
  v_cur integer := 0; v_best integer := 0;
begin
  select h.start_date into v_start from public.habits h where h.id = p_habit and h.user_id = p_user;
  if v_start is null then return 0; end if;
  v_today := private.user_today(p_user);
  select coalesce(array_agg(s.weekday), '{}') into v_days from public.habit_schedules s where s.habit_id = p_habit;
  select coalesce(array_agg(c.completed_on), '{}') into v_done from public.habit_completions c
   where c.habit_id = p_habit and c.status = 'concluido';
  select least(v_start, coalesce(min(x), v_start)) into v_start from unnest(v_done) x;
  d := v_start;
  while d <= v_today loop
    if extract(dow from d)::smallint = any (v_days) then
      if d = any (v_done) then
        v_cur := v_cur + 1;
        v_best := greatest(v_best, v_cur);
      elsif d < v_today then        -- hoje ainda está em curso: não quebra a sequência
        v_cur := 0;
      end if;
    end if;
    d := d + 1;
  end loop;
  return v_best;
end $$;

-- ---------------------------------------------------------------- progresso e conquistas
create or replace function private.user_metrics(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'completions',     (select count(*) from public.habit_completions where user_id = p_user and status = 'concluido'),
    'partials',        (select count(*) from public.habit_completions where user_id = p_user and status = 'parcial'),
    'focus_sessions',  (select count(*) from public.focus_sessions where user_id = p_user and status = 'concluida'),
    'focus_minutes',   (select coalesce(sum(actual_seconds), 0) / 60 from public.focus_sessions where user_id = p_user),
    'diary_entries',   (select count(*) from public.diary_entries where user_id = p_user),
    'goals_completed', (select count(*) from public.goals where user_id = p_user and status = 'concluido'),
    'habits_created',  (select count(*) from public.habits where user_id = p_user),
    'best_streak',     (select coalesce(max(private.habit_best_streak(h.id, p_user)), 0) from public.habits h where h.user_id = p_user),
    'achievement_points', (select coalesce(sum(a.points), 0) from public.user_achievements ua
                             join public.achievements a on a.code = ua.achievement_code where ua.user_id = p_user)
  )
$$;

-- Atribui conquistas em falta ao utilizador autenticado. Idempotente (PK impede duplicados).
-- Devolve os códigos atribuídos nesta chamada.
create or replace function public.evaluate_my_achievements() returns setof text
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_m jsonb;
begin
  if v_uid is null then
    raise exception 'Não autenticado' using errcode = '42501';
  end if;
  v_m := private.user_metrics(v_uid);
  return query
    insert into public.user_achievements (user_id, achievement_code)
    select v_uid, a.code from public.achievements a
     where (v_m ->> a.metric)::integer >= a.threshold
    on conflict do nothing
    returning achievement_code;
end $$;

create or replace function public.get_my_metrics() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Não autenticado' using errcode = '42501';
  end if;
  return private.user_metrics(auth.uid());
end $$;

-- ---------------------------------------------------------------- eliminação de conta
-- Remove o utilizador do Supabase Auth; ON DELETE CASCADE remove todos os dados pessoais.
-- Não requer a chave service_role no servidor da aplicação.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Não autenticado' using errcode = '42501';
  end if;
  perform set_config('habitpro.deleting_account', 'on', true);
  delete from auth.users where id = v_uid;
  delete from public.audit_logs where user_id = v_uid;
end $$;

-- ---------------------------------------------------------------- privilégios das funções
revoke all on function public.sync_upsert_completion(uuid, uuid, date, numeric, public.completion_status, text, timestamptz) from public, anon;
revoke all on function public.sync_delete_completion(uuid, date, timestamptz) from public, anon;
revoke all on function public.evaluate_my_achievements() from public, anon;
revoke all on function public.get_my_metrics() from public, anon;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.sync_upsert_completion(uuid, uuid, date, numeric, public.completion_status, text, timestamptz) to authenticated;
grant execute on function public.sync_delete_completion(uuid, date, timestamptz) to authenticated;
grant execute on function public.evaluate_my_achievements() to authenticated;
grant execute on function public.get_my_metrics() to authenticated;
grant execute on function public.delete_my_account() to authenticated;

revoke all on all functions in schema private from public, anon, authenticated;

-- ---------------------------------------------------------------- catálogo de conquistas (dados de referência)
insert into public.achievements (code, title, description, icon, metric, threshold, points, sort_order) values
  ('primeiro_passo',   'Primeiro passo',        'Concluíste um hábito pela primeira vez.',          'footprints', 'completions',     1,   10,  1),
  ('dez_conclusoes',   'Ganhar ritmo',          '10 conclusões registadas.',                        'zap',        'completions',     10,  20,  2),
  ('cinquenta',        'Constância',            '50 conclusões registadas.',                        'flame',      'completions',     50,  50,  3),
  ('centena',          'Centena',               '100 conclusões registadas.',                       'medal',      'completions',     100, 100, 4),
  ('quinhentos',       'Disciplina de ferro',   '500 conclusões registadas.',                       'trophy',     'completions',     500, 250, 5),
  ('sequencia_7',      'Uma semana firme',      'Sequência de 7 dias programados num hábito.',      'calendar-check', 'best_streak', 7,   50,  10),
  ('sequencia_30',     'Um mês de disciplina',  'Sequência de 30 dias programados num hábito.',     'calendar-heart', 'best_streak', 30,  150, 11),
  ('sequencia_100',    'Cem dias',              'Sequência de 100 dias programados num hábito.',    'crown',      'best_streak',     100, 500, 12),
  ('foco_primeira',    'Mente presente',        'Primeira sessão de foco concluída.',               'timer',      'focus_sessions',  1,   10,  20),
  ('foco_dez',         'Foco profundo',         '10 sessões de foco concluídas.',                   'target',     'focus_sessions',  10,  50,  21),
  ('diario_primeiro',  'Primeira reflexão',     'Primeira entrada no diário.',                      'notebook-pen', 'diary_entries', 1,   10,  30),
  ('diario_sete',      'Hábito de reflectir',   '7 entradas no diário.',                            'book-open',  'diary_entries',   7,   30,  31),
  ('objectivo_um',     'Objectivo alcançado',   'Concluíste o teu primeiro objectivo.',             'flag',       'goals_completed', 1,   50,  40),
  ('construtor',       'Construtor de rotinas', 'Criaste 3 hábitos.',                               'layers',     'habits_created',  3,   10,  50);
