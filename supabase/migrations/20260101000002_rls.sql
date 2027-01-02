-- ============================================================================
-- Diário de Foco — 02_rls.sql
-- Habilita Row Level Security (RLS) e cria políticas por usuário.
-- Seguro para executar mais de uma vez (idempotente).
-- Execute em ordem: 01_schema.sql -> 02_rls.sql -> 03_indexes_and_triggers.sql
-- ============================================================================

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.subjects, public.tasks, public.study_sessions, public.user_settings to authenticated;

alter table public.subjects enable row level security;
alter table public.tasks enable row level security;
alter table public.study_sessions enable row level security;
alter table public.user_settings enable row level security;

-- ----------------------------------------------------------------------------
-- subjects
-- ----------------------------------------------------------------------------
drop policy if exists "subjects_select_own" on public.subjects;
create policy "subjects_select_own"
  on public.subjects for select
  using (auth.uid() = user_id);

drop policy if exists "subjects_insert_own" on public.subjects;
create policy "subjects_insert_own"
  on public.subjects for insert
  with check (auth.uid() = user_id);

drop policy if exists "subjects_update_own" on public.subjects;
create policy "subjects_update_own"
  on public.subjects for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "subjects_delete_own" on public.subjects;
create policy "subjects_delete_own"
  on public.subjects for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- tasks (valida também se subject_id pertence ao próprio usuário)
-- ----------------------------------------------------------------------------
drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own"
  on public.tasks for select
  using (auth.uid() = user_id);

drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own"
  on public.tasks for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.subjects s
      where s.id = subject_id
        and s.user_id = auth.uid()
    )
  );

drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own"
  on public.tasks for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.subjects s
      where s.id = subject_id
        and s.user_id = auth.uid()
    )
  );

drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own"
  on public.tasks for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- study_sessions (valida subject_id e task_id opcional pertencentes ao usuário)
-- ----------------------------------------------------------------------------
drop policy if exists "study_sessions_select_own" on public.study_sessions;
create policy "study_sessions_select_own"
  on public.study_sessions for select
  using (auth.uid() = user_id);

drop policy if exists "study_sessions_insert_own" on public.study_sessions;
create policy "study_sessions_insert_own"
  on public.study_sessions for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.subjects s
      where s.id = subject_id
        and s.user_id = auth.uid()
    )
    and (
      task_id is null
      or exists (
        select 1
        from public.tasks t
        where t.id = task_id
          and t.user_id = auth.uid()
      )
    )
  );

drop policy if exists "study_sessions_update_own" on public.study_sessions;
create policy "study_sessions_update_own"
  on public.study_sessions for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.subjects s
      where s.id = subject_id
        and s.user_id = auth.uid()
    )
    and (
      task_id is null
      or exists (
        select 1
        from public.tasks t
        where t.id = task_id
          and t.user_id = auth.uid()
      )
    )
  );

drop policy if exists "study_sessions_delete_own" on public.study_sessions;
create policy "study_sessions_delete_own"
  on public.study_sessions for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- user_settings
-- ----------------------------------------------------------------------------
drop policy if exists "user_settings_select_own" on public.user_settings;
create policy "user_settings_select_own"
  on public.user_settings for select
  using (auth.uid() = user_id);

drop policy if exists "user_settings_insert_own" on public.user_settings;
create policy "user_settings_insert_own"
  on public.user_settings for insert
  with check (auth.uid() = user_id);

drop policy if exists "user_settings_update_own" on public.user_settings;
create policy "user_settings_update_own"
  on public.user_settings for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "user_settings_delete_own" on public.user_settings;
create policy "user_settings_delete_own"
  on public.user_settings for delete
  using (auth.uid() = user_id);
