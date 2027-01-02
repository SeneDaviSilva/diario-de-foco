-- ============================================================================
-- Diário de Foco — 04_subject_groups.sql
-- Adiciona grupos (pacotes) de matérias com suporte a renomeação e
-- empacotamento. Seguro para executar mais de uma vez (idempotente).
-- Excluir um grupo apenas desempacota as matérias (ON DELETE SET NULL).
-- ============================================================================

create table if not exists public.subject_groups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint subject_groups_name_length check (char_length(trim(name)) between 1 and 80)
);

-- Adiciona coluna opcional group_id em subjects (sem perder dados existentes)
alter table public.subjects
  add column if not exists group_id uuid references public.subject_groups(id) on delete set null;

-- Permissões e RLS
grant select, insert, update, delete on public.subject_groups to authenticated;
alter table public.subject_groups enable row level security;

drop policy if exists "subject_groups_select_own" on public.subject_groups;
create policy "subject_groups_select_own"
  on public.subject_groups for select
  using (auth.uid() = user_id);

drop policy if exists "subject_groups_insert_own" on public.subject_groups;
create policy "subject_groups_insert_own"
  on public.subject_groups for insert
  with check (auth.uid() = user_id);

drop policy if exists "subject_groups_update_own" on public.subject_groups;
create policy "subject_groups_update_own"
  on public.subject_groups for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "subject_groups_delete_own" on public.subject_groups;
create policy "subject_groups_delete_own"
  on public.subject_groups for delete
  using (auth.uid() = user_id);

-- Atualiza políticas de subjects para garantir que group_id pertença ao usuário
drop policy if exists "subjects_insert_own" on public.subjects;
create policy "subjects_insert_own"
  on public.subjects for insert
  with check (
    auth.uid() = user_id
    and (
      group_id is null
      or exists (
        select 1
        from public.subject_groups g
        where g.id = group_id
          and g.user_id = auth.uid()
      )
    )
  );

drop policy if exists "subjects_update_own" on public.subjects;
create policy "subjects_update_own"
  on public.subjects for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      group_id is null
      or exists (
        select 1
        from public.subject_groups g
        where g.id = group_id
          and g.user_id = auth.uid()
      )
    )
  );

-- Índices e trigger de updated_at
create index if not exists idx_subject_groups_user_position
  on public.subject_groups (user_id, position, name);

create index if not exists idx_subjects_user_group
  on public.subjects (user_id, group_id);

drop trigger if exists trg_subject_groups_set_updated_at on public.subject_groups;
create trigger trg_subject_groups_set_updated_at
  before update on public.subject_groups
  for each row execute function public.set_updated_at();

-- Atualiza o cache de schema da API do Supabase (PostgREST)
notify pgrst, 'reload schema';
