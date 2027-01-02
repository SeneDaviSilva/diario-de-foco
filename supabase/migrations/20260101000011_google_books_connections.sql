-- =============================================================================
-- Diário de Foco — 11_google_books_connections.sql
-- Cria tabela segura para conexão OAuth do Google Play Livros e adiciona
-- last_read_at em public.books para registrar a última atividade de leitura.
-- Seguro para executar mais de uma vez (idempotente) e preserva dados atuais.
-- =============================================================================

alter table public.books
  add column if not exists last_read_at timestamptz;

create table if not exists public.google_books_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  access_token text not null,
  refresh_token text,
  expires_at timestamptz not null,
  scope text not null default 'https://www.googleapis.com/auth/books',
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

grant select, insert, update, delete on public.google_books_connections to authenticated;

alter table public.google_books_connections enable row level security;

drop policy if exists "google_books_connections_select_own" on public.google_books_connections;
create policy "google_books_connections_select_own"
  on public.google_books_connections for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "google_books_connections_insert_own" on public.google_books_connections;
create policy "google_books_connections_insert_own"
  on public.google_books_connections for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "google_books_connections_update_own" on public.google_books_connections;
create policy "google_books_connections_update_own"
  on public.google_books_connections for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "google_books_connections_delete_own" on public.google_books_connections;
create policy "google_books_connections_delete_own"
  on public.google_books_connections for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop trigger if exists trg_google_books_connections_updated_at on public.google_books_connections;
create trigger trg_google_books_connections_updated_at
  before update on public.google_books_connections
  for each row execute function public.set_updated_at();

notify pgrst, 'reload schema';
