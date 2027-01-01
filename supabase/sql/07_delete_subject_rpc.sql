-- ============================================================================
-- Diário de Foco — 07_delete_subject_rpc.sql
-- Função Postgres transacional (security invoker) para excluir uma matéria
-- (e opcionalmente suas sessões) em uma única transação atômica, respeitando
-- RLS. Idempotente (seguro executar mais de uma vez).
-- ============================================================================

create or replace function public.delete_subject_atomic(
  p_subject_id uuid,
  p_delete_sessions boolean default false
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

  if p_delete_sessions then
    delete from public.study_sessions
    where subject_id = p_subject_id
      and user_id = v_user_id;
  else
    delete from public.study_sessions
    where subject_id = p_subject_id
      and user_id = v_user_id
      and deleted_at is not null;
  end if;

  delete from public.subjects
  where id = p_subject_id
    and user_id = v_user_id;

  if not found then
    raise exception 'Matéria não encontrada.' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.delete_subject_atomic(uuid, boolean) from public;
grant execute on function public.delete_subject_atomic(uuid, boolean) to authenticated;

-- Atualiza o cache de schema da API do Supabase (PostgREST)
notify pgrst, 'reload schema';
