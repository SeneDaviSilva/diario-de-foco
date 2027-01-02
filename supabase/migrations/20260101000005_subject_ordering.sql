-- ============================================================================
-- Diário de Foco — 05_subject_ordering.sql
-- Adiciona ordenação personalizada (position) em public.subjects para suportar
-- arrastar e soltar dentro e entre grupos. Idempotente (seguro rodar mais de
-- uma vez).
-- ============================================================================

alter table public.subjects
  add column if not exists position integer not null default 0;

-- Inicializa posições em ordem alfabética/natural por (user_id, group_id)
-- SOMENTE para usuários que ainda não personalizaram nenhuma posição (> 0).
with ranked as (
  select
    s.id,
    (row_number() over (
      partition by s.user_id, s.group_id
      order by s.name asc
    ) - 1)::integer as initial_position
  from public.subjects s
  where not exists (
    select 1
    from public.subjects s2
    where s2.user_id = s.user_id
      and s2.position > 0
  )
)
update public.subjects as target
set position = ranked.initial_position
from ranked
where target.id = ranked.id;

create index if not exists idx_subjects_user_group_position
  on public.subjects (user_id, group_id, position, name);

-- Atualiza o cache de schema da API do Supabase (PostgREST)
notify pgrst, 'reload schema';
