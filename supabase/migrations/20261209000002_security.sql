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
