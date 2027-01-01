-- ============================================================================
-- Diário de Foco — 09_performance_and_rls.sql
-- 1. Helper imutável de busca sem acentos (translate nativo do Postgres)
-- 2. RPC get_dashboard_summary (totais, streak, série diária, por matéria)
-- 3. RPC list_journal_sessions_page (paginação + filtros + busca sem acentos)
-- 4. Otimização de TODAS as políticas RLS com (select auth.uid()) + to authenticated
-- 5. Índice parcial para timeline do Diário
-- Idempotente (seguro executar mais de uma vez).
-- ============================================================================

-- 1. Normalização para busca sem acentos (PT-BR)
create or replace function public.normalize_search_text(input_text text)
returns text
language sql
immutable
parallel safe
as $$
  select translate(
    lower(coalesce(input_text, '')),
    'áàâãäåéèêëíìîïóòôõöúùûüçñýÿ',
    'aaaaaaeeeeiiiiooooouuuucnyy'
  );
$$;

-- 2. Resumo agregado do Dashboard (security invoker, fuso do navegador)
create or replace function public.get_dashboard_summary(
  p_timezone text default 'UTC'
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid;
  v_tz text := 'UTC';
  v_today date;
  v_week_start date;
  v_week_end date;
  v_month_start date;
  v_month_end date;
  v_heatmap_start date;
  v_today_seconds bigint := 0;
  v_week_seconds bigint := 0;
  v_month_seconds bigint := 0;
  v_total_seconds bigint := 0;
  v_current_streak integer := 0;
  v_longest_streak integer := 0;
  v_studied_today boolean := false;
  v_latest_subject_id uuid := null;
  v_daily_totals jsonb := '[]'::jsonb;
  v_subject_week jsonb := '[]'::jsonb;
  v_subject_month jsonb := '[]'::jsonb;
  v_subject_all jsonb := '[]'::jsonb;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    raise exception 'Usuário não autenticado.' using errcode = '42501';
  end if;

  if p_timezone is not null and exists (
    select 1 from pg_timezone_names where name = p_timezone
  ) then
    v_tz := p_timezone;
  end if;

  v_today := (now() at time zone v_tz)::date;
  -- Semana ISO sempre inicia na segunda-feira (seg–dom)
  v_week_start := date_trunc('week', v_today::timestamp)::date;
  v_week_end := v_week_start + 6;
  v_month_start := date_trunc('month', v_today::timestamp)::date;
  v_month_end := (date_trunc('month', v_today::timestamp) + interval '1 month - 1 day')::date;
  v_heatmap_start := v_week_start - (52 * 7);

  -- Totais por período
  select
    coalesce(sum(case when local_day = v_today then duration_seconds else 0 end), 0),
    coalesce(sum(case when local_day between v_week_start and v_week_end then duration_seconds else 0 end), 0),
    coalesce(sum(case when local_day between v_month_start and v_month_end then duration_seconds else 0 end), 0),
    coalesce(sum(duration_seconds), 0)
  into
    v_today_seconds,
    v_week_seconds,
    v_month_seconds,
    v_total_seconds
  from (
    select
      (ss.started_at at time zone v_tz)::date as local_day,
      ss.duration_seconds
    from public.study_sessions ss
    where ss.user_id = v_user_id
      and ss.deleted_at is null
  ) s;

  -- Streak e recorde (gaps-and-islands em dias distintos com foco > 0)
  with active_days as (
    select distinct (ss.started_at at time zone v_tz)::date as local_day
    from public.study_sessions ss
    where ss.user_id = v_user_id
      and ss.deleted_at is null
      and ss.duration_seconds > 0
  ),
  islands as (
    select
      local_day,
      local_day - (row_number() over (order by local_day asc))::integer as grp
    from active_days
  ),
  streaks as (
    select
      min(local_day) as start_day,
      max(local_day) as end_day,
      count(*)::integer as streak_len
    from islands
    group by grp
  )
  select
    coalesce(max(streak_len), 0),
    coalesce(
      (
        select s.streak_len
        from streaks s
        where s.end_day = v_today or s.end_day = v_today - 1
        order by s.end_day desc
        limit 1
      ),
      0
    ),
    exists (select 1 from active_days where local_day = v_today)
  into
    v_longest_streak,
    v_current_streak,
    v_studied_today
  from streaks;

  -- Totais diários para gráficos (7/14/30d) e heatmap anual (53 semanas)
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'date_key', to_char(local_day, 'YYYY-MM-DD'),
        'seconds', total_seconds
      )
      order by local_day asc
    ),
    '[]'::jsonb
  )
  into v_daily_totals
  from (
    select
      (ss.started_at at time zone v_tz)::date as local_day,
      sum(ss.duration_seconds)::bigint as total_seconds
    from public.study_sessions ss
    where ss.user_id = v_user_id
      and ss.deleted_at is null
      and (ss.started_at at time zone v_tz)::date between v_heatmap_start and v_today
    group by local_day
  ) d;

  -- Totais por matéria (semana)
  select coalesce(
    jsonb_agg(
      jsonb_build_object('subject_id', subject_id, 'seconds', total_seconds)
      order by total_seconds desc
    ),
    '[]'::jsonb
  )
  into v_subject_week
  from (
    select ss.subject_id, sum(ss.duration_seconds)::bigint as total_seconds
    from public.study_sessions ss
    where ss.user_id = v_user_id
      and ss.deleted_at is null
      and (ss.started_at at time zone v_tz)::date between v_week_start and v_week_end
    group by ss.subject_id
  ) sw;

  -- Totais por matéria (mês)
  select coalesce(
    jsonb_agg(
      jsonb_build_object('subject_id', subject_id, 'seconds', total_seconds)
      order by total_seconds desc
    ),
    '[]'::jsonb
  )
  into v_subject_month
  from (
    select ss.subject_id, sum(ss.duration_seconds)::bigint as total_seconds
    from public.study_sessions ss
    where ss.user_id = v_user_id
      and ss.deleted_at is null
      and (ss.started_at at time zone v_tz)::date between v_month_start and v_month_end
    group by ss.subject_id
  ) sm;

  -- Totais por matéria (tudo)
  select coalesce(
    jsonb_agg(
      jsonb_build_object('subject_id', subject_id, 'seconds', total_seconds)
      order by total_seconds desc
    ),
    '[]'::jsonb
  )
  into v_subject_all
  from (
    select ss.subject_id, sum(ss.duration_seconds)::bigint as total_seconds
    from public.study_sessions ss
    where ss.user_id = v_user_id
      and ss.deleted_at is null
    group by ss.subject_id
  ) sa;

  -- Matéria da sessão mais recente
  select ss.subject_id
  into v_latest_subject_id
  from public.study_sessions ss
  where ss.user_id = v_user_id
    and ss.deleted_at is null
  order by ss.started_at desc, ss.id asc
  limit 1;

  return jsonb_build_object(
    'totals', jsonb_build_object(
      'today_seconds', v_today_seconds,
      'week_seconds', v_week_seconds,
      'month_seconds', v_month_seconds,
      'total_seconds', v_total_seconds
    ),
    'streak', jsonb_build_object(
      'current_streak', v_current_streak,
      'longest_streak', v_longest_streak,
      'studied_today', v_studied_today
    ),
    'daily_totals', v_daily_totals,
    'subject_totals', jsonb_build_object(
      'week', v_subject_week,
      'month', v_subject_month,
      'all', v_subject_all
    ),
    'latest_subject_id', v_latest_subject_id
  );
end;
$$;

revoke all on function public.get_dashboard_summary(text) from public;
grant execute on function public.get_dashboard_summary(text) to authenticated;

-- 3. Listagem paginada do Diário com filtros e busca sem acentos sobre todo o histórico
create or replace function public.list_journal_sessions_page(
  p_timezone text default 'UTC',
  p_subject_id uuid default null,
  p_period text default 'all',
  p_rating text default 'all',
  p_query text default '',
  p_limit integer default 30,
  p_offset integer default 0
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid;
  v_tz text := 'UTC';
  v_today date;
  v_week_start date;
  v_week_end date;
  v_month_start date;
  v_month_end date;
  v_limit integer;
  v_offset integer;
  v_query text;
  v_total_count bigint := 0;
  v_total_seconds bigint := 0;
  v_items jsonb := '[]'::jsonb;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    raise exception 'Usuário não autenticado.' using errcode = '42501';
  end if;

  if p_timezone is not null and exists (
    select 1 from pg_timezone_names where name = p_timezone
  ) then
    v_tz := p_timezone;
  end if;

  v_today := (now() at time zone v_tz)::date;
  v_week_start := date_trunc('week', v_today::timestamp)::date;
  v_week_end := v_week_start + 6;
  v_month_start := date_trunc('month', v_today::timestamp)::date;
  v_month_end := (date_trunc('month', v_today::timestamp) + interval '1 month - 1 day')::date;

  v_limit := greatest(1, least(coalesce(p_limit, 30), 100));
  v_offset := greatest(0, coalesce(p_offset, 0));
  v_query := public.normalize_search_text(trim(coalesce(p_query, '')));

  with filtered as (
    select
      ss.*,
      (ss.started_at at time zone v_tz)::date as local_day
    from public.study_sessions ss
    left join public.subjects sub
      on sub.id = ss.subject_id
     and sub.user_id = v_user_id
    left join public.tasks t
      on t.id = ss.task_id
     and t.user_id = v_user_id
    where ss.user_id = v_user_id
      and ss.deleted_at is null
      and (p_subject_id is null or ss.subject_id = p_subject_id)
      and (
        p_period = 'all'
        or (p_period = 'today' and (ss.started_at at time zone v_tz)::date = v_today)
        or (p_period = 'week' and (ss.started_at at time zone v_tz)::date between v_week_start and v_week_end)
        or (p_period = 'month' and (ss.started_at at time zone v_tz)::date between v_month_start and v_month_end)
        or (p_period = 'last_30_days' and (ss.started_at at time zone v_tz)::date >= v_today - 29)
      )
      and (
        p_rating = 'all'
        or (p_rating = '4_plus' and ss.focus_rating is not null and ss.focus_rating >= 4)
        or (p_rating = '3_or_less' and ss.focus_rating is not null and ss.focus_rating <= 3)
        or (p_rating = 'unrated' and ss.focus_rating is null)
      )
      and (
        v_query = ''
        or public.normalize_search_text(
          coalesce(ss.notes, '') || ' ' ||
          coalesce(ss.difficulties, '') || ' ' ||
          coalesce(sub.name, '') || ' ' ||
          coalesce(t.title, '')
        ) like '%' || v_query || '%'
      )
  )
  select
    count(*)::bigint,
    coalesce(sum(duration_seconds), 0)::bigint,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', p.id,
            'user_id', p.user_id,
            'client_id', p.client_id,
            'subject_id', p.subject_id,
            'task_id', p.task_id,
            'session_type', p.session_type,
            'started_at', p.started_at,
            'ended_at', p.ended_at,
            'duration_seconds', p.duration_seconds,
            'notes', p.notes,
            'difficulties', p.difficulties,
            'focus_rating', p.focus_rating,
            'deleted_at', p.deleted_at,
            'created_at', p.created_at,
            'updated_at', p.updated_at
          )
          order by p.started_at desc, p.id asc
        )
        from (
          select *
          from filtered
          order by started_at desc, id asc
          limit v_limit
          offset v_offset
        ) p
      ),
      '[]'::jsonb
    )
  into
    v_total_count,
    v_total_seconds,
    v_items
  from filtered;

  return jsonb_build_object(
    'items', v_items,
    'total_count', v_total_count,
    'total_seconds', v_total_seconds
  );
end;
$$;

revoke all on function public.list_journal_sessions_page(text, uuid, text, text, text, integer, integer) from public;
grant execute on function public.list_journal_sessions_page(text, uuid, text, text, text, integer, integer) to authenticated;

-- 4. Otimização de políticas RLS: (select auth.uid()) + to authenticated
-- ----------------------------------------------------------------------------
-- subject_groups
-- ----------------------------------------------------------------------------
drop policy if exists "subject_groups_select_own" on public.subject_groups;
create policy "subject_groups_select_own"
  on public.subject_groups for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "subject_groups_insert_own" on public.subject_groups;
create policy "subject_groups_insert_own"
  on public.subject_groups for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "subject_groups_update_own" on public.subject_groups;
create policy "subject_groups_update_own"
  on public.subject_groups for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "subject_groups_delete_own" on public.subject_groups;
create policy "subject_groups_delete_own"
  on public.subject_groups for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- subjects
-- ----------------------------------------------------------------------------
drop policy if exists "subjects_select_own" on public.subjects;
create policy "subjects_select_own"
  on public.subjects for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "subjects_insert_own" on public.subjects;
create policy "subjects_insert_own"
  on public.subjects for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      group_id is null
      or exists (
        select 1
        from public.subject_groups g
        where g.id = group_id
          and g.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "subjects_update_own" on public.subjects;
create policy "subjects_update_own"
  on public.subjects for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      group_id is null
      or exists (
        select 1
        from public.subject_groups g
        where g.id = group_id
          and g.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "subjects_delete_own" on public.subjects;
create policy "subjects_delete_own"
  on public.subjects for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- tasks
-- ----------------------------------------------------------------------------
drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own"
  on public.tasks for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own"
  on public.tasks for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.subjects s
      where s.id = subject_id
        and s.user_id = (select auth.uid())
    )
  );

drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own"
  on public.tasks for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.subjects s
      where s.id = subject_id
        and s.user_id = (select auth.uid())
    )
  );

drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own"
  on public.tasks for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- study_sessions
-- ----------------------------------------------------------------------------
drop policy if exists "study_sessions_select_own" on public.study_sessions;
create policy "study_sessions_select_own"
  on public.study_sessions for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "study_sessions_insert_own" on public.study_sessions;
create policy "study_sessions_insert_own"
  on public.study_sessions for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.subjects s
      where s.id = subject_id
        and s.user_id = (select auth.uid())
    )
    and (
      task_id is null
      or exists (
        select 1
        from public.tasks t
        where t.id = task_id
          and t.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "study_sessions_update_own" on public.study_sessions;
create policy "study_sessions_update_own"
  on public.study_sessions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.subjects s
      where s.id = subject_id
        and s.user_id = (select auth.uid())
    )
    and (
      task_id is null
      or exists (
        select 1
        from public.tasks t
        where t.id = task_id
          and t.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "study_sessions_delete_own" on public.study_sessions;
create policy "study_sessions_delete_own"
  on public.study_sessions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- user_settings
-- ----------------------------------------------------------------------------
drop policy if exists "user_settings_select_own" on public.user_settings;
create policy "user_settings_select_own"
  on public.user_settings for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_settings_insert_own" on public.user_settings;
create policy "user_settings_insert_own"
  on public.user_settings for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_settings_update_own" on public.user_settings;
create policy "user_settings_update_own"
  on public.user_settings for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_settings_delete_own" on public.user_settings;
create policy "user_settings_delete_own"
  on public.user_settings for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- books
-- ----------------------------------------------------------------------------
drop policy if exists "books_select_own" on public.books;
create policy "books_select_own"
  on public.books for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "books_insert_own" on public.books;
create policy "books_insert_own"
  on public.books for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      subject_id is null
      or exists (
        select 1
        from public.subjects s
        where s.id = subject_id
          and s.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "books_update_own" on public.books;
create policy "books_update_own"
  on public.books for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      subject_id is null
      or exists (
        select 1
        from public.subjects s
        where s.id = subject_id
          and s.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "books_delete_own" on public.books;
create policy "books_delete_own"
  on public.books for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 5. Índice parcial para timeline paginada do Diário
create index if not exists idx_study_sessions_user_started_active
  on public.study_sessions (user_id, started_at desc, id asc)
  where deleted_at is null;

notify pgrst, 'reload schema';
