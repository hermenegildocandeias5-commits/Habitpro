\o /dev/null
\set C '''cccccccc-cccc-4ccc-8ccc-cccccccccccc'''
\set D '''dddddddd-dddd-4ddd-8ddd-dddddddddddd'''
insert into auth.users (id, email) values (:C, 'c@teste.local'), (:D, 'd@teste.local');

begin;
set local role authenticated;
select t.login(:C);
select t.ok((select public.save_habit(null, ' Meditar ', '', 'saude', 'dias_semana', 10, 'min', current_date, '{1,3,5,5}', '07:00')) is not null, 'cria hábito');
select t.ok((select count(*) from public.habit_schedules) = 3, 'horários criados sem duplicados');
select t.ok((select name from public.habits) = 'Meditar', 'nome sem espaços nas pontas');
select public.save_habit((select id from public.habits), 'Meditar', 'calma', 'saude', 'diaria', 10, 'min', current_date, '{0,1,2,3,4,5,6}', null);
select t.ok((select count(*) from public.habit_schedules) = 7, 'horários substituídos na edição');
select t.fails($$select public.save_habit(null, 'x', '', 'saude', 'diaria', 1, '', current_date, '{}', null)$$, 'sem dias');
select t.fails($$select public.save_habit(null, 'x', '', 'saude', 'diaria', 1, '', current_date, '{9}', null)$$, 'dia inválido');
select public.save_goal(null, 'Correr 10 km', '', 'medio', current_date, null, 20, 'activo', array[(select id from public.habits)]);
select t.ok((select count(*) from public.goal_habits) = 1, 'objectivo associado ao hábito');
select public.save_goal((select id from public.goals), 'Correr 10 km', '', 'medio', current_date, null, 100, 'concluido', '{}');
select t.ok((select completed_at is not null from public.goals), 'data de conclusão registada');
select t.ok((select count(*) from public.goal_habits) = 0, 'associações substituídas');
commit;

select t.fails(format($$set role authenticated; select t.login('dddddddd-dddd-4ddd-8ddd-dddddddddddd'); select public.save_habit(%L, 'pirata', '', 'saude', 'diaria', 1, '', current_date, '{1}', null)$$,
               (select id from public.habits where user_id = :C)), 'D edita hábito de C por id');
reset role;
select t.ok((select name from public.habits where user_id = :C) = 'Meditar', 'hábito de C intacto');
select t.fails(format($$set role authenticated; select t.login('dddddddd-dddd-4ddd-8ddd-dddddddddddd'); select public.save_goal(null, 'x', '', 'curto', current_date, null, 0, 'activo', array[%L]::uuid[])$$,
               (select id from public.habits where user_id = :C)), 'D associa hábito de C ao seu objectivo');
reset role;
\echo '  ✔ save_habit / save_goal: transacções, validação e isolamento'
