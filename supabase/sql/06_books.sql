-- ============================================================================
-- Diário de Foco — 06_books.sql
-- Cria a estante de livros (public.books) vinculada opcionalmente às matérias,
-- com progresso de leitura, avaliação, resumo, aprendizados e trechos
-- marcantes. Seguro para executar mais de uma vez (idempotente).
-- ============================================================================

do $$
begin
  create type public.book_status as enum ('to_read', 'reading', 'completed');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  author text,
  status public.book_status not null default 'to_read',
  cover_color text not null default '#E5533D',
  total_pages integer,
  current_page integer not null default 0,
  rating smallint,
  started_at date,
  finished_at date,
  summary text,
  key_takeaways text,
  favorite_quotes text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint books_title_length check (char_length(trim(title)) between 1 and 160),
  constraint books_author_length check (author is null or char_length(author) <= 120),
  constraint books_cover_color_hex check (cover_color ~ '^#[0-9A-Fa-f]{6}$'),
  constraint books_total_pages_range check (total_pages is null or total_pages between 0 and 20000),
  constraint books_current_page_non_negative check (current_page >= 0),
  constraint books_rating_range check (rating is null or rating between 1 and 5),
  constraint books_summary_length check (summary is null or char_length(summary) <= 20000),
  constraint books_takeaways_length check (key_takeaways is null or char_length(key_takeaways) <= 10000),
  constraint books_quotes_length check (favorite_quotes is null or char_length(favorite_quotes) <= 10000)
);

-- Permissões e RLS
grant select, insert, update, delete on public.books to authenticated;
alter table public.books enable row level security;

drop policy if exists "books_select_own" on public.books;
create policy "books_select_own"
  on public.books for select
  using (auth.uid() = user_id);

drop policy if exists "books_insert_own" on public.books;
create policy "books_insert_own"
  on public.books for insert
  with check (
    auth.uid() = user_id
    and (
      subject_id is null
      or exists (
        select 1
        from public.subjects s
        where s.id = subject_id
          and s.user_id = auth.uid()
      )
    )
  );

drop policy if exists "books_update_own" on public.books;
create policy "books_update_own"
  on public.books for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      subject_id is null
      or exists (
        select 1
        from public.subjects s
        where s.id = subject_id
          and s.user_id = auth.uid()
      )
    )
  );

drop policy if exists "books_delete_own" on public.books;
create policy "books_delete_own"
  on public.books for delete
  using (auth.uid() = user_id);

-- Índices e trigger de updated_at
create index if not exists idx_books_user_status
  on public.books (user_id, status, updated_at desc)
  where deleted_at is null;

create index if not exists idx_books_user_subject
  on public.books (user_id, subject_id)
  where deleted_at is null;

drop trigger if exists trg_books_set_updated_at on public.books;
create trigger trg_books_set_updated_at
  before update on public.books
  for each row execute function public.set_updated_at();

-- Atualiza o cache de schema da API do Supabase (PostgREST)
notify pgrst, 'reload schema';
