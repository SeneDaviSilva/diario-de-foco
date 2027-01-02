-- =============================================================================
-- Diário de Foco — 10_books_google_metadata.sql
-- Adiciona metadados do Google Books / Google Play Livros na tabela books.
-- Seguro para executar mais de uma vez (idempotente) e preserva dados atuais.
-- =============================================================================

alter table public.books
  add column if not exists cover_url text,
  add column if not exists google_volume_id text,
  add column if not exists external_url text,
  add column if not exists last_synced_at timestamptz;

do $$
begin
  alter table public.books
    add constraint books_cover_url_https
    check (
      cover_url is null
      or (char_length(cover_url) <= 1000 and cover_url ~ '^https://')
    );
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.books
    add constraint books_external_url_https
    check (
      external_url is null
      or (char_length(external_url) <= 1000 and external_url ~ '^https://')
    );
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.books
    add constraint books_google_volume_id_length
    check (
      google_volume_id is null
      or char_length(trim(google_volume_id)) between 1 and 120
    );
exception
  when duplicate_object then null;
end $$;

-- Evita duplicatas ao sincronizar volumes do Google Play Livros na Etapa 2
create unique index if not exists idx_books_user_google_volume_unique
  on public.books (user_id, google_volume_id)
  where google_volume_id is not null and deleted_at is null;

notify pgrst, 'reload schema';
