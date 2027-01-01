"use client";

import * as React from "react";
import { toast } from "sonner";
import { getLocalDateKey } from "@/lib/date";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatSupabaseError } from "@/lib/supabase/errors";
import type { Book } from "@/types/database";
import { sortBooks } from "../domain/book-helpers";
import type { BookFormInput } from "../schemas";
import {
  createBook,
  listBooks,
  patchBook,
  restoreBook,
  softDeleteBook,
  updateBook,
} from "../services/books-service";

export function useBooks() {
  const configured = isSupabaseConfigured();
  const [books, setBooks] = React.useState<Book[]>([]);
  const [loading, setLoading] = React.useState<boolean>(configured);
  const [error, setError] = React.useState<string | null>(
    configured
      ? null
      : "Configure o Supabase no arquivo .env.local para registrar seus livros.",
  );

  const refetch = React.useCallback(async () => {
    if (!configured) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const data = await listBooks(supabase);
      setBooks(sortBooks(data, "recent"));
    } catch (err) {
      console.error("[books]", err);
      setError(
        formatSupabaseError(
          err,
          "Não foi possível carregar sua estante de livros.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [configured]);

  React.useEffect(() => {
    if (!configured) {
      return;
    }

    let active = true;
    const supabase = createClient();

    listBooks(supabase)
      .then((data) => {
        if (!active) return;
        setBooks(sortBooks(data, "recent"));
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        console.error("[books]", err);
        setError(
          formatSupabaseError(
            err,
            "Não foi possível carregar sua estante de livros.",
          ),
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [configured]);

  const create = React.useCallback(async (input: BookFormInput) => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      throw new Error("Você precisa estar conectado para registrar um livro.");
    }

    const created = await createBook(supabase, user.id, input);
    setError(null);
    setBooks((prev) => sortBooks([created, ...prev], "recent"));
    toast.success(`"${created.title}" adicionado à sua estante.`);
    return created;
  }, []);

  const update = React.useCallback(async (id: string, input: BookFormInput) => {
    const supabase = createClient();
    const updated = await updateBook(supabase, id, input);
    setBooks((prev) =>
      sortBooks(
        prev.map((item) => (item.id === id ? updated : item)),
        "recent",
      ),
    );
    toast.success(`"${updated.title}" atualizado.`);
    return updated;
  }, []);

  const startReading = React.useCallback(async (book: Book) => {
    const todayKey = getLocalDateKey(new Date());
    const patch = {
      status: "reading" as const,
      started_at: book.started_at ?? todayKey,
    };

    const previous = books;
    setBooks((prev) =>
      prev.map((item) => (item.id === book.id ? { ...item, ...patch } : item)),
    );

    try {
      const supabase = createClient();
      const updated = await patchBook(supabase, book.id, patch);
      setBooks((prev) =>
        sortBooks(
          prev.map((item) => (item.id === book.id ? updated : item)),
          "recent",
        ),
      );
      toast.success(`Boa leitura de "${book.title}"!`);
    } catch (err) {
      console.error("[books-start]", err);
      setBooks(previous);
      toast.error(
        formatSupabaseError(err, "Não foi possível atualizar o status do livro."),
      );
    }
  }, [books]);

  const advancePages = React.useCallback(
    async (
      book: Book,
      delta: number,
      onOpenReflection?: (completedBook: Book) => void,
    ) => {
      const total = book.total_pages ?? 0;
      if (total <= 0) {
        return;
      }

      const nextPage = Math.min(total, Math.max(0, book.current_page + delta));
      if (nextPage === book.current_page) {
        return;
      }

      const reachedEnd = nextPage >= total;
      const todayKey = getLocalDateKey(new Date());
      const patch = reachedEnd
        ? {
            current_page: total,
            status: "completed" as const,
            finished_at: book.finished_at ?? todayKey,
          }
        : {
            current_page: nextPage,
          };

      const previous = books;
      setBooks((prev) =>
        prev.map((item) => (item.id === book.id ? { ...item, ...patch } : item)),
      );

      try {
        const supabase = createClient();
        const updated = await patchBook(supabase, book.id, patch);
        setBooks((prev) =>
          sortBooks(
            prev.map((item) => (item.id === book.id ? updated : item)),
            "recent",
          ),
        );

        if (reachedEnd) {
          toast.success(`Livro concluído! "${updated.title}"`, {
            action: onOpenReflection
              ? {
                  label: "Escrever resumo",
                  onClick: () => onOpenReflection(updated),
                }
              : undefined,
          });
        } else {
          toast.success(`${nextPage}/${total} páginas registradas.`);
        }
      } catch (err) {
        console.error("[books-pages]", err);
        setBooks(previous);
        toast.error(
          formatSupabaseError(err, "Não foi possível atualizar o progresso."),
        );
      }
    },
    [books],
  );

  const markCompleted = React.useCallback(
    async (book: Book, onOpenReflection?: (completedBook: Book) => void) => {
      const todayKey = getLocalDateKey(new Date());
      const patch = {
        status: "completed" as const,
        finished_at: book.finished_at ?? todayKey,
        ...(book.total_pages && book.total_pages > 0
          ? { current_page: book.total_pages }
          : {}),
      };

      const previous = books;
      setBooks((prev) =>
        prev.map((item) => (item.id === book.id ? { ...item, ...patch } : item)),
      );

      try {
        const supabase = createClient();
        const updated = await patchBook(supabase, book.id, patch);
        setBooks((prev) =>
          sortBooks(
            prev.map((item) => (item.id === book.id ? updated : item)),
            "recent",
          ),
        );

        toast.success(`Livro concluído! "${updated.title}"`, {
          action: onOpenReflection
            ? {
                label: "Escrever resumo",
                onClick: () => onOpenReflection(updated),
              }
            : undefined,
        });
      } catch (err) {
        console.error("[books-complete]", err);
        setBooks(previous);
        toast.error(
          formatSupabaseError(err, "Não foi possível concluir o livro."),
        );
      }
    },
    [books],
  );

  const remove = React.useCallback(
    async (book: Book) => {
      const previous = books;
      setBooks((prev) => prev.filter((item) => item.id !== book.id));

      try {
        const supabase = createClient();
        await softDeleteBook(supabase, book.id);
        toast.success(`"${book.title}" removido da estante.`, {
          action: {
            label: "Desfazer",
            onClick: () => {
              void restoreBook(supabase, book.id)
                .then((restored) => {
                  setBooks((prev) =>
                    sortBooks(
                      [restored, ...prev.filter((item) => item.id !== restored.id)],
                      "recent",
                    ),
                  );
                })
                .catch(() => {
                  toast.error("Não foi possível restaurar o livro.");
                });
            },
          },
        });
      } catch (err) {
        console.error("[books-delete]", err);
        setBooks(previous);
        toast.error(
          formatSupabaseError(err, "Não foi possível remover o livro."),
        );
      }
    },
    [books],
  );

  return {
    books,
    loading,
    error,
    refetch,
    create,
    update,
    startReading,
    advancePages,
    markCompleted,
    remove,
  };
}
