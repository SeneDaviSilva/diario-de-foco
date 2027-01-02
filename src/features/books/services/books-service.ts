import type { SupabaseClient } from "@supabase/supabase-js";
import type { Book, Database } from "@/types/database";
import type { GoogleBooksVolumeResult } from "../domain/google-books";
import { parseOptionalPageCount, type BookFormInput } from "../schemas";

type Client = SupabaseClient<Database>;
type BookUpdatePayload = Database["public"]["Tables"]["books"]["Update"];

function normalizeBookInput(input: BookFormInput) {
  const totalPages = parseOptionalPageCount(input.totalPages);
  const rawCurrentPage = parseOptionalPageCount(input.currentPage) ?? 0;
  const currentPage =
    input.status === "completed" && totalPages !== null && totalPages > 0
      ? totalPages
      : totalPages !== null && totalPages > 0
        ? Math.min(totalPages, rawCurrentPage)
        : rawCurrentPage;

  return {
    subject_id: input.subjectId || null,
    title: input.title.trim(),
    author: input.author.trim() || null,
    status: input.status,
    cover_color: input.coverColor,
    cover_url: input.coverUrl.trim() || null,
    google_volume_id: input.googleVolumeId.trim() || null,
    external_url: input.externalUrl.trim() || null,
    total_pages: totalPages,
    current_page: currentPage,
    rating: input.rating,
    started_at: input.startedAt || null,
    finished_at: input.finishedAt || null,
    summary: input.summary.trim() || null,
    key_takeaways: input.keyTakeaways.trim() || null,
    favorite_quotes: input.favoriteQuotes.trim() || null,
  };
}

export async function listBooks(supabase: Client): Promise<Book[]> {
  const { data, error } = await supabase
    .from("books")
    .select("*")
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return data ?? [];
}

export async function createBook(
  supabase: Client,
  userId: string,
  input: BookFormInput,
): Promise<Book> {
  const { data, error } = await supabase
    .from("books")
    .insert({
      user_id: userId,
      ...normalizeBookInput(input),
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function updateBook(
  supabase: Client,
  bookId: string,
  input: BookFormInput,
): Promise<Book> {
  const { data, error } = await supabase
    .from("books")
    .update(normalizeBookInput(input))
    .eq("id", bookId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function patchBook(
  supabase: Client,
  bookId: string,
  patch: BookUpdatePayload,
): Promise<Book> {
  const { data, error } = await supabase
    .from("books")
    .update(patch)
    .eq("id", bookId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function softDeleteBook(
  supabase: Client,
  bookId: string,
): Promise<void> {
  const { error } = await supabase
    .from("books")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", bookId);

  if (error) {
    throw error;
  }
}

export async function restoreBook(
  supabase: Client,
  bookId: string,
): Promise<Book> {
  const { data, error } = await supabase
    .from("books")
    .update({ deleted_at: null })
    .eq("id", bookId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function searchGoogleBooks(
  query: string,
  signal?: AbortSignal,
): Promise<GoogleBooksVolumeResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const response = await fetch(
    `/api/google-books/search?q=${encodeURIComponent(trimmed)}`,
    {
      method: "GET",
      cache: "no-store",
      signal,
    },
  );

  const payload = (await response.json().catch(() => null)) as
    | { items?: GoogleBooksVolumeResult[]; error?: string }
    | null;

  if (!response.ok) {
    throw new Error(
      payload?.error ||
        "Não foi possível buscar livros no Google Books agora. Tente novamente.",
    );
  }

  return Array.isArray(payload?.items) ? payload.items : [];
}
