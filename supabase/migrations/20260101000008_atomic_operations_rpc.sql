-- ============================================================================
-- Diário de Foco — 08_atomic_operations_rpc.sql
-- Funções Postgres transacionais (security invoker) para operações em lote e
-- criação de grupo já com matérias vinculadas em uma única transação atômica.
-- Respeita RLS via auth.uid(). Idempotente (seguro rodar mais de uma vez).
-- ============================================================================

create or replace function public.reorder_tasks_atomic(
  p_updates jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Usuário não autenticado.' using errcode = '42501';
  end if;

  if p_updates is null or jsonb_typeof(p_updates) <> 'array' then
    raise exception 'p_updates deve ser um array JSON.' using errcode = '22023';
  end if;

  update public.tasks as t
  set
    status = u.status,
    position = u.position,
    completed_at = u.completed_at
  from jsonb_to_recordset(p_updates) as u(
    id uuid,
    status public.task_status,
    position integer,
    completed_at timestamptz
  )
  where t.id = u.id
    and t.user_id = v_user_id
    and t.deleted_at is null;
end;
$$;

revoke all on function public.reorder_tasks_atomic(jsonb) from public;
grant execute on function public.reorder_tasks_atomic(jsonb) to authenticated;

create or replace function public.reorder_subjects_atomic(
  p_updates jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Usuário não autenticado.' using errcode = '42501';
  end if;

  if p_updates is null or jsonb_typeof(p_updates) <> 'array' then
    raise exception 'p_updates deve ser um array JSON.' using errcode = '22023';
  end if;

  update public.subjects as s
  set
    group_id = u.group_id,
    position = u.position
  from jsonb_to_recordset(p_updates) as u(
    id uuid,
    group_id uuid,
    position integer
  )
  where s.id = u.id
    and s.user_id = v_user_id;
end;
$$;

revoke all on function public.reorder_subjects_atomic(jsonb) from public;
grant execute on function public.reorder_subjects_atomic(jsonb) to authenticated;

create or replace function public.reorder_subject_groups_atomic(
  p_updates jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Usuário não autenticado.' using errcode = '42501';
  end if;

  if p_updates is null or jsonb_typeof(p_updates) <> 'array' then
    raise exception 'p_updates deve ser um array JSON.' using errcode = '22023';
  end if;

  update public.subject_groups as g
  set position = u.position
  from jsonb_to_recordset(p_updates) as u(
    id uuid,
    position integer
  )
  where g.id = u.id
    and g.user_id = v_user_id;
end;
$$;

revoke all on function public.reorder_subject_groups_atomic(jsonb) from public;
grant execute on function public.reorder_subject_groups_atomic(jsonb) to authenticated;

create or replace function public.create_subject_group_with_subjects(
  p_name text,
  p_position integer default 0,
  p_subject_ids uuid[] default '{}'
)
returns public.subject_groups
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid;
  v_group public.subject_groups;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Usuário não autenticado.' using errcode = '42501';
  end if;

  insert into public.subject_groups (user_id, name, position)
  values (v_user_id, trim(p_name), coalesce(p_position, 0))
  returning * into v_group;

  if coalesce(array_length(p_subject_ids, 1), 0) > 0 then
    update public.subjects as s
    set
      group_id = v_group.id,
      position = (picked.ord - 1)::integer
    from unnest(p_subject_ids) with ordinality as picked(id, ord)
    where s.id = picked.id
      and s.user_id = v_user_id;
  end if;

  return v_group;
end;
$$;

revoke all on function public.create_subject_group_with_subjects(text, integer, uuid[]) from public;
grant execute on function public.create_subject_group_with_subjects(text, integer, uuid[]) to authenticated;

-- Atualiza o cache de schema da API do Supabase (PostgREST)
notify pgrst, 'reload schema';
