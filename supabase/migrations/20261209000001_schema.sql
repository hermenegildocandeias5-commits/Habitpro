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
