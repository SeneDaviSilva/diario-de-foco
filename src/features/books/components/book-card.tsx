"use client";

import {
  BookOpen,
  CheckCircle2,
  NotebookPen,
  Pencil,
  Quote,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Book, Subject } from "@/types/database";
import { BOOK_STATUS_META } from "../constants";
import {
  formatBookDateLabel,
  formatBookTimestampLabel,
  getBookProgress,
  hasBookReflection,
  parseTakeawaysList,
} from "../domain/book-helpers";
import { BookCoverThumb } from "./book-cover-thumb";

interface BookCardProps {
  book: Book;
  subject?: Subject;
  onRead: (book: Book) => void;
  onEdit: (book: Book) => void;
  onDelete: (book: Book) => void;
  onStartReading: (book: Book) => void;
  onAdvancePages: (book: Book, delta: number) => void;
  onComplete: (book: Book) => void;
}

export function BookCard({
  book,
  subject,
  onRead,
  onEdit,
  onDelete,
  onStartReading,
  onAdvancePages,
  onComplete,
}: BookCardProps) {
  const statusMeta = BOOK_STATUS_META[book.status];
  const spineColor = book.cover_color || subject?.color || "#E5533D";
  const progress = getBookProgress(book);
  const hasReflection = hasBookReflection(book);
  const takeawaysCount = parseTakeawaysList(book.key_takeaways).length;
  const hasQuotes = Boolean(book.favorite_quotes?.trim());
  const finishedLabel = formatBookDateLabel(book.finished_at);
  const lastReadLabel = formatBookTimestampLabel(book.last_read_at);
  const snippet =
    book.summary?.trim() ||
    parseTakeawaysList(book.key_takeaways)[0] ||
    book.favorite_quotes?.trim() ||
    null;

  return (
    <article className="group relative flex h-full overflow-hidden rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgba(30,34,48,0.04)] transition-shadow hover:shadow-md">
      {/* Lombada editorial */}
      <div
        className="w-2.5 shrink-0"
        style={{ backgroundColor: spineColor }}
        aria-hidden="true"
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-1 flex-col gap-3 p-5 pb-4">
          {/* Topo: status + matéria */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                statusMeta.badgeClassName,
              )}
            >
              <span
                className={cn("size-1.5 rounded-full", statusMeta.dotClassName)}
                aria-hidden="true"
              />
              {statusMeta.label}
            </span>

            {subject ? (
              <span className="inline-flex max-w-[160px] items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-foreground">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: subject.color }}
                  aria-hidden="true"
                />
                <span className="truncate">{subject.name}</span>
              </span>
            ) : null}
          </div>

          {/* Capa (opcional), título, autor e estrelas */}
          <div className="flex items-start gap-3">
            {book.cover_url ? (
              <BookCoverThumb
                src={book.cover_url}
                title={book.title}
                fallbackColor={spineColor}
                size="md"
                showFallback={false}
              />
            ) : null}

            <div className="min-w-0 flex-1 space-y-1">
              <h3 className="line-clamp-2 font-heading text-base font-semibold leading-snug text-foreground">
                {book.title}
              </h3>
              {book.author ? (
                <p className="truncate text-xs text-muted-foreground">
                  {book.author}
                </p>
              ) : null}

              {book.rating !== null ||
              (book.status === "completed" && finishedLabel) ? (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {book.rating !== null ? (
                    <div
                      className="flex items-center gap-0.5"
                      aria-label={`Avaliação ${book.rating} de 5 estrelas`}
                    >
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={cn(
                            "size-3.5",
                            star <= (book.rating ?? 0)
                              ? "fill-amber-400 text-amber-500"
                              : "text-border",
                          )}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                  ) : null}

                  {book.status === "completed" && finishedLabel ? (
                    <span className="font-timer text-[11px] text-muted-foreground">
                      Concluído em {finishedLabel}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          {/* Barra de progresso */}
          {progress ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="font-timer">
                  {progress.currentPage} / {progress.totalPages} págs
                </span>
                <span className="font-timer font-medium text-foreground">
                  {progress.percentage}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${progress.percentage}%`,
                    backgroundColor: spineColor,
                  }}
                />
              </div>
            </div>
          ) : null}

          {lastReadLabel ? (
            <p className="font-timer text-[11px] text-muted-foreground">
              Última leitura no Play Livros: {lastReadLabel}
            </p>
          ) : null}

          {/* Prévia do resumo / fichamento ou convite */}
          {hasReflection && snippet ? (
            <button
              type="button"
              onClick={() => onRead(book)}
              className="mt-auto cursor-pointer space-y-2 rounded-xl border border-border/80 bg-surface-subtle/50 p-3 text-left transition-colors hover:border-foreground/20 hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <p className="line-clamp-3 text-xs leading-relaxed text-foreground/90">
                {snippet}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                {book.summary?.trim() ? (
                  <span className="inline-flex items-center gap-1">
                    <NotebookPen className="size-3" aria-hidden="true" />
                    Resumo
                  </span>
                ) : null}
                {takeawaysCount > 0 ? (
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="size-3" aria-hidden="true" />
                    {takeawaysCount}{" "}
                    {takeawaysCount === 1 ? "aprendizado" : "aprendizados"}
                  </span>
                ) : null}
                {hasQuotes ? (
                  <span className="inline-flex items-center gap-1">
                    <Quote className="size-3" aria-hidden="true" />
                    Citações
                  </span>
                ) : null}
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onEdit(book)}
              className="mt-auto flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-surface-subtle/30 px-3 py-2.5 text-xs text-muted-foreground transition-colors hover:border-focus-strong/40 hover:bg-focus-soft/20 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <NotebookPen className="size-3.5" aria-hidden="true" />
              Adicionar o que entendi / conclusão
            </button>
          )}
        </div>

        {/* Rodapé com ações rápidas */}
        <div className="flex items-center justify-between gap-2 border-t border-border/70 bg-surface-subtle/40 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {book.status === "reading" ? (
              <>
                {progress && progress.currentPage < progress.totalPages ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 px-2.5 text-xs font-timer"
                    onClick={() => onAdvancePages(book, 10)}
                    title="Avançar 10 páginas"
                  >
                    +10 págs
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2.5 text-xs text-break-strong hover:bg-break-soft/60"
                  onClick={() => onComplete(book)}
                >
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  Concluir
                </Button>
              </>
            ) : book.status === "to_read" ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2.5 text-xs"
                onClick={() => onStartReading(book)}
              >
                <BookOpen className="size-3.5" aria-hidden="true" />
                Começar a ler
              </Button>
            ) : hasReflection ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2.5 text-xs"
                onClick={() => onRead(book)}
              >
                <BookOpen className="size-3.5" aria-hidden="true" />
                Ler fichamento
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2.5 text-xs"
                onClick={() => onEdit(book)}
              >
                <NotebookPen className="size-3.5" aria-hidden="true" />
                Escrever resumo
              </Button>
            )}
          </div>

          <div className="flex items-center gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => onEdit(book)}
              aria-label={`Editar ${book.title}`}
              title="Editar livro e fichamento"
            >
              <Pencil className="size-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => onDelete(book)}
              aria-label={`Excluir ${book.title}`}
              title="Excluir livro"
              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}
