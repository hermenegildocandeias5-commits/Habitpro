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
