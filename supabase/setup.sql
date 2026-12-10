-- HABITPRO — configuração completa da base de dados (todas as migrações por ordem).
-- Colar e executar UMA vez no Supabase: SQL Editor → New query → Run. Gerado a partir de supabase/migrations/.

-- ===== 20261209000001_schema.sql =====
-- HABITPRO — Migração 0001: esquema base
-- Todas as tabelas com dados pessoais têm user_id → auth.users(id) ON DELETE CASCADE.
-- Chaves estrangeiras compostas (id, user_id) garantem que registos filhos pertencem ao mesmo dono do pai.

create extension if not exists pgcrypto;

create schema if not exists private;
revoke all on schema private from public;

-- ---------------------------------------------------------------- tipos
create type public.habit_category as enum (
  'saude', 'exercicio', 'leitura', 'educacao', 'desenvolvimento_pessoal',
  'financas_pessoais', 'espiritualidade', 'familia', 'trabalho', 'produtividade', 'outros'
);
create type public.habit_frequency as enum ('diaria', 'dias_semana');
create type public.completion_status as enum ('concluido', 'parcial', 'nao_cumprido');
create type public.goal_horizon as enum ('curto', 'medio', 'longo');
create type public.goal_status as enum ('activo', 'concluido', 'pausado', 'cancelado');
create type public.focus_status as enum ('concluida', 'interrompida');
create type public.theme_pref as enum ('sistema', 'claro', 'escuro');

-- ---------------------------------------------------------------- utilitários
create or replace function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  timezone text not null default 'Africa/Luanda' check (char_length(timezone) between 1 and 64),
  locale text not null default 'pt-AO' check (locale in ('pt-AO', 'pt-PT', 'pt-BR')),
  theme public.theme_pref not null default 'sistema',
  notifications_enabled boolean not null default false,
  notify_daily_summary boolean not null default true,
  notify_weekly_summary boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Rejeita fusos horários inválidos (now() AT TIME ZONE falha com nome inválido).
create or replace function private.validate_timezone() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform now() at time zone new.timezone;
  return new;
exception when others then
  raise exception 'Fuso horário inválido: %', new.timezone using errcode = '22023';
end $$;

create trigger profiles_tz before insert or update of timezone on public.profiles
  for each row execute function private.validate_timezone();
create trigger profiles_updated before update on public.profiles
  for each row execute function private.set_updated_at();

-- Cria o perfil automaticamente quando a conta é criada no Supabase Auth.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 60)
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Data "de hoje" no fuso do utilizador.
create or replace function private.user_today(p_user uuid) returns date
language sql stable security definer set search_path = '' as $$
  select (now() at time zone coalesce(
    (select p.timezone from public.profiles p where p.id = p_user), 'Africa/Luanda'))::date
$$;

-- ---------------------------------------------------------------- habits
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  category public.habit_category not null default 'outros',
  frequency public.habit_frequency not null default 'diaria',
  target_value numeric(10,2) not null default 1 check (target_value > 0 and target_value <= 100000),
  unit text not null default '' check (char_length(unit) <= 20),
  start_date date not null default current_date,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index habits_user_active_idx on public.habits (user_id) where archived_at is null;
create trigger habits_updated before update on public.habits
  for each row execute function private.set_updated_at();

-- Um registo por dia da semana (0 = domingo … 6 = sábado), com horário opcional.
create table public.habit_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  habit_id uuid not null,
  weekday smallint not null check (weekday between 0 and 6),
  time_of_day time,
  created_at timestamptz not null default now(),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade,
  unique (habit_id, weekday)
);
create index habit_schedules_user_idx on public.habit_schedules (user_id);

-- ---------------------------------------------------------------- completions
-- id gerado no cliente (UUID) → operações offline idempotentes.
-- unique (habit_id, completed_on) → impossível ter duas conclusões do mesmo hábito no mesmo dia.
create table public.habit_completions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  habit_id uuid not null,
  completed_on date not null check (completed_on >= date '2000-01-01'),
  value numeric(10,2) not null default 0 check (value >= 0 and value <= 100000),
  status public.completion_status not null,
  note text not null default '' check (char_length(note) <= 500),
  client_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade,
  unique (habit_id, completed_on)
);
create index habit_completions_user_date_idx on public.habit_completions (user_id, completed_on);
create trigger habit_completions_updated before update on public.habit_completions
  for each row execute function private.set_updated_at();

create or replace function private.check_completion_date() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Tolerância de 1 dia para diferenças de fuso entre dispositivo e perfil.
  if new.completed_on > private.user_today(new.user_id) + 1 then
    raise exception 'Não é possível registar conclusões em datas futuras' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger habit_completions_date before insert or update of completed_on on public.habit_completions
  for each row execute function private.check_completion_date();

-- ---------------------------------------------------------------- goals
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  horizon public.goal_horizon not null,
  start_date date not null default current_date,
  target_date date,
  progress smallint not null default 0 check (progress between 0 and 100),
  status public.goal_status not null default 'activo',
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (target_date is null or target_date >= start_date),
  unique (id, user_id)
);
create index goals_user_idx on public.goals (user_id, status);
create trigger goals_updated before update on public.goals
  for each row execute function private.set_updated_at();

create table public.goal_habits (
  goal_id uuid not null,
  habit_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (goal_id, habit_id),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete cascade,
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);
create index goal_habits_user_idx on public.goal_habits (user_id);
create index goal_habits_habit_idx on public.goal_habits (habit_id);

-- ---------------------------------------------------------------- reminders
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  habit_id uuid,
  label text not null default '' check (char_length(label) <= 80),
  time_of_day time not null,
  weekdays smallint[] not null default '{0,1,2,3,4,5,6}'
    check (cardinality(weekdays) between 1 and 7 and weekdays <@ '{0,1,2,3,4,5,6}'::smallint[]),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);
create index reminders_user_idx on public.reminders (user_id);
create trigger reminders_updated before update on public.reminders
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------- achievements
create table public.achievements (
  code text primary key check (code ~ '^[a-z0-9_]{2,40}$'),
  title text not null,
  description text not null,
  icon text not null default 'award',
  metric text not null check (metric in ('completions', 'best_streak', 'focus_sessions', 'diary_entries', 'goals_completed', 'habits_created')),
  threshold integer not null check (threshold > 0),
  points integer not null default 0 check (points >= 0),
  sort_order integer not null default 0
);

create table public.user_achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_code text not null references public.achievements(code) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, achievement_code)
);

-- ---------------------------------------------------------------- diary
create table public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  entry_date date not null,
  reflection text not null default '' check (char_length(reflection) <= 5000),
  learnings text not null default '' check (char_length(learnings) <= 2000),
  wins text not null default '' check (char_length(wins) <= 2000),
  difficulties text not null default '' check (char_length(difficulties) <= 2000),
  missed_reasons text not null default '' check (char_length(missed_reasons) <= 2000),
  tomorrow_plan text not null default '' check (char_length(tomorrow_plan) <= 2000),
  mood smallint check (mood between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, entry_date)
);
create trigger diary_entries_updated before update on public.diary_entries
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------- focus
create table public.focus_sessions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  habit_id uuid,
  planned_minutes smallint not null check (planned_minutes between 1 and 240),
  actual_seconds integer not null check (actual_seconds between 0 and 86400),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  status public.focus_status not null,
  notes text not null default '' check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  check (ended_at >= started_at),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete set null (habit_id)
);
create index focus_sessions_user_idx on public.focus_sessions (user_id, started_at);

-- ---------------------------------------------------------------- notifications (in-app)
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('resumo_diario', 'resumo_semanal', 'pendentes', 'conquista', 'sistema')),
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 1000),
  dedupe_key text check (char_length(dedupe_key) <= 80),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- ---------------------------------------------------------------- audit logs
-- Sem FK para auth.users: os registos são removidos explicitamente na eliminação da conta.
create table public.audit_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  table_name text not null,
  record_id text not null,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_user_idx on public.audit_logs (user_id, created_at desc);

-- ===== 20261209000002_security.sql =====
-- HABITPRO — Migração 0002: RLS, privilégios e auditoria
-- Princípio: o papel "anon" não acede a nada; "authenticated" só acede às próprias linhas.

-- ---------------------------------------------------------------- privilégios
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon, public;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on functions from anon, public;

grant usage on schema public to authenticated;
revoke all on all tables in schema public from authenticated;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.habits to authenticated;
grant select, insert, update, delete on public.habit_schedules to authenticated;
grant select, insert, update, delete on public.habit_completions to authenticated;
grant select, insert, update, delete on public.goals to authenticated;
grant select, insert, delete on public.goal_habits to authenticated;
grant select, insert, update, delete on public.reminders to authenticated;
grant select on public.achievements to authenticated;
grant select on public.user_achievements to authenticated;        -- atribuídas só por função no servidor
grant select, insert, update, delete on public.diary_entries to authenticated;
grant select, insert, delete on public.focus_sessions to authenticated;
grant select, insert, update, delete on public.notifications to authenticated;
grant select on public.audit_logs to authenticated;               -- só leitura; escritas por trigger

-- Colunas imutáveis: impedir alteração de chaves de propriedade.
revoke update on public.profiles from authenticated;
grant update (display_name, timezone, locale, theme, notifications_enabled,
              notify_daily_summary, notify_weekly_summary) on public.profiles to authenticated;
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ---------------------------------------------------------------- RLS
alter table public.profiles          enable row level security;
alter table public.habits            enable row level security;
alter table public.habit_schedules   enable row level security;
alter table public.habit_completions enable row level security;
alter table public.goals             enable row level security;
alter table public.goal_habits       enable row level security;
alter table public.reminders         enable row level security;
alter table public.achievements      enable row level security;
alter table public.user_achievements enable row level security;
alter table public.diary_entries     enable row level security;
alter table public.focus_sessions    enable row level security;
alter table public.notifications     enable row level security;
alter table public.audit_logs        enable row level security;

-- (select auth.uid()) é avaliado uma vez por consulta (recomendação de desempenho do Supabase).
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['habits', 'habit_schedules', 'habit_completions', 'goals', 'goal_habits',
                           'reminders', 'diary_entries', 'focus_sessions', 'notifications'] loop
    execute format('create policy %1$s_select on public.%1$s for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy %1$s_insert on public.%1$s for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy %1$s_update on public.%1$s for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy %1$s_delete on public.%1$s for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end $$;

create policy achievements_select on public.achievements for select to authenticated using (true);
create policy user_achievements_select on public.user_achievements for select to authenticated
  using (user_id = (select auth.uid()));
create policy audit_logs_select on public.audit_logs for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- auditoria
-- TG_ARGV[0] = 'sem_dados' → regista apenas a acção (usado no diário, para não duplicar texto privado).
create or replace function private.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
  v_id text;
  v_with_data boolean := coalesce(tg_argv[0], '') <> 'sem_dados';
begin
  if current_setting('habitpro.deleting_account', true) = 'on' then
    return null;
  end if;
  if tg_op = 'DELETE' then
    v_user := old.user_id; v_id := old.id::text;
  else
    v_user := new.user_id; v_id := new.id::text;
  end if;
  insert into public.audit_logs (user_id, table_name, record_id, action, old_data, new_data)
  values (
    v_user, tg_table_name, v_id, tg_op,
    case when v_with_data and tg_op <> 'INSERT' then to_jsonb(old) end,
    case when v_with_data and tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return null;
end $$;

create trigger audit_habits after insert or update or delete on public.habits
  for each row execute function private.audit_row();
create trigger audit_habit_completions after insert or update or delete on public.habit_completions
  for each row execute function private.audit_row();
create trigger audit_goals after insert or update or delete on public.goals
  for each row execute function private.audit_row();
create trigger audit_diary after insert or update or delete on public.diary_entries
  for each row execute function private.audit_row('sem_dados');

-- Retenção: remover registos de auditoria com mais de 365 dias (agendar com pg_cron — ver docs/BACKUP.md).
create or replace function private.purge_old_audit_logs() returns integer
language sql security definer set search_path = '' as $$
  with d as (delete from public.audit_logs where created_at < now() - interval '365 days' returning 1)
  select count(*)::integer from d
$$;

-- ===== 20261209000003_functions.sql =====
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

-- ===== 20261209000004_save_functions.sql =====
-- HABITPRO — Migração 0004: gravação transaccional de hábitos (com horários) e objectivos (com hábitos associados)
-- SECURITY INVOKER: a RLS do utilizador aplica-se a todas as operações.

create or replace function public.save_habit(
  p_id uuid, p_name text, p_description text, p_category public.habit_category,
  p_frequency public.habit_frequency, p_target numeric, p_unit text, p_start date,
  p_weekdays smallint[], p_time time
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Não autenticado' using errcode = '42501'; end if;
  if cardinality(p_weekdays) = 0 or not (p_weekdays <@ '{0,1,2,3,4,5,6}'::smallint[]) then
    raise exception 'Dias da semana inválidos' using errcode = '22023';
  end if;
  if p_id is null then
    insert into public.habits (user_id, name, description, category, frequency, target_value, unit, start_date)
    values (auth.uid(), btrim(p_name), p_description, p_category, p_frequency, p_target, p_unit, p_start)
    returning id into v_id;
  else
    update public.habits set name = btrim(p_name), description = p_description, category = p_category,
           frequency = p_frequency, target_value = p_target, unit = p_unit, start_date = p_start
     where id = p_id
    returning id into v_id;
    if v_id is null then raise exception 'Hábito não encontrado' using errcode = 'P0002'; end if;
    delete from public.habit_schedules where habit_id = v_id;
  end if;
  insert into public.habit_schedules (user_id, habit_id, weekday, time_of_day)
  select auth.uid(), v_id, d, p_time from (select distinct unnest(p_weekdays) d) s;
  return v_id;
end $$;

create or replace function public.save_goal(
  p_id uuid, p_title text, p_description text, p_horizon public.goal_horizon,
  p_start date, p_target date, p_progress integer, p_status public.goal_status, p_habit_ids uuid[]
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Não autenticado' using errcode = '42501'; end if;
  if p_id is null then
    insert into public.goals (user_id, title, description, horizon, start_date, target_date, progress, status, completed_at)
    values (auth.uid(), btrim(p_title), p_description, p_horizon, p_start, p_target, p_progress, p_status,
            case when p_status = 'concluido' then now() end)
    returning id into v_id;
  else
    update public.goals set title = btrim(p_title), description = p_description, horizon = p_horizon,
           start_date = p_start, target_date = p_target, progress = p_progress, status = p_status,
           completed_at = case when p_status = 'concluido' then coalesce(completed_at, now()) end
     where id = p_id
    returning id into v_id;
    if v_id is null then raise exception 'Objectivo não encontrado' using errcode = 'P0002'; end if;
    delete from public.goal_habits where goal_id = v_id;
  end if;
  insert into public.goal_habits (goal_id, habit_id, user_id)
  select v_id, h, auth.uid() from (select distinct unnest(coalesce(p_habit_ids, '{}')) h) s;
  return v_id;
end $$;

revoke all on function public.save_habit(uuid, text, text, public.habit_category, public.habit_frequency, numeric, text, date, smallint[], time) from public, anon;
revoke all on function public.save_goal(uuid, text, text, public.goal_horizon, date, date, integer, public.goal_status, uuid[]) from public, anon;
grant execute on function public.save_habit(uuid, text, text, public.habit_category, public.habit_frequency, numeric, text, date, smallint[], time) to authenticated;
grant execute on function public.save_goal(uuid, text, text, public.goal_horizon, date, date, integer, public.goal_status, uuid[]) to authenticated;
