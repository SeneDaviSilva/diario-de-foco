-- ============================================================================
-- Diário de Foco — 03_indexes_and_triggers.sql
-- Cria índices de performance, unicidade para idempotência, triggers de
-- updated_at e criação automática de user_settings para novos usuários.
-- Seguro para executar mais de uma vez (idempotente).
-- Execute em ordem: 01_schema.sql -> 02_rls.sql -> 03_indexes_and_triggers.sql
-- ============================================================================

-- Índices
create index if not exists idx_subjects_user_archived
  on public.subjects (user_id, archived);

create index if not exists idx_tasks_user_status_due
  on public.tasks (user_id, status, due_date)
  where deleted_at is null;

create index if not exists idx_tasks_user_subject
  on public.tasks (user_id, subject_id)
  where deleted_at is null;

create index if not exists idx_study_sessions_user_started
  on public.study_sessions (user_id, started_at desc)
  where deleted_at is null;

create index if not exists idx_study_sessions_user_subject
  on public.study_sessions (user_id, subject_id)
  where deleted_at is null;

-- Chave de idempotência para evitar registro duplicado de sessões do timer
create unique index if not exists uq_study_sessions_user_client_id
  on public.study_sessions (user_id, client_id)
  where client_id is not null;

-- Trigger genérico para atualizar updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_subjects_set_updated_at on public.subjects;
create trigger trg_subjects_set_updated_at
  before update on public.subjects
  for each row execute function public.set_updated_at();

drop trigger if exists trg_tasks_set_updated_at on public.tasks;
create trigger trg_tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

drop trigger if exists trg_study_sessions_set_updated_at on public.study_sessions;
create trigger trg_study_sessions_set_updated_at
  before update on public.study_sessions
  for each row execute function public.set_updated_at();

drop trigger if exists trg_user_settings_set_updated_at on public.user_settings;
create trigger trg_user_settings_set_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

-- Cria automaticamente as configurações padrão quando um usuário se cadastra
create or replace function public.handle_new_user_settings()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_on_auth_user_created_settings on auth.users;
create trigger trg_on_auth_user_created_settings
  after insert on auth.users
  for each row execute function public.handle_new_user_settings();

-- Backfill para usuários já cadastrados antes deste script
insert into public.user_settings (user_id)
select id from auth.users
on conflict (user_id) do nothing;

-- Atualiza o cache de schema da API do Supabase (PostgREST)
notify pgrst, 'reload schema';
