"use client";

import {
  CalendarDays,
  ExternalLink,
  FileDown,
  NotebookPen,
  Pencil,
  Quote,
  Sparkles,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { triggerFileDownload } from "@/features/settings/domain/exporters";
import { cn } from "@/lib/utils";
import type { Book, Subject } from "@/types/database";
import { BOOK_STATUS_META } from "../constants";
import {
  buildBookObsidianMarkdown,
  formatBookDateLabel,
  formatBookTimestampLabel,
  getBookProgress,
  hasBookReflection,
  parseTakeawaysList,
  toSafeBookFileName,
} from "../domain/book-helpers";
import { BookCoverThumb } from "./book-cover-thumb";

interface BookReaderDialogProps {
  book: Book | null;
  subject?: Subject;
  onOpenChange: (open: boolean) => void;
  onEdit: (book: Book) => void;
}

export function BookReaderDialog({
  book,
  subject,
  onOpenChange,
  onEdit,
}: BookReaderDialogProps) {
  if (!book) {
    return null;
  }

  const statusMeta = BOOK_STATUS_META[book.status];
  const progress = getBookProgress(book);
  const takeaways = parseTakeawaysList(book.key_takeaways);
  const quotes = book.favorite_quotes
    ? book.favorite_quotes
        .split(/\r?\n\s*\r?\n|\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
    : [];
  const startedLabel = formatBookDateLabel(book.started_at);
  const finishedLabel = formatBookDateLabel(book.finished_at);
  const lastReadLabel = formatBookTimestampLabel(book.last_read_at);
  const spineColor = book.cover_color || subject?.color || "#E5533D";

  const handleExportObsidian = () => {
    const markdown = buildBookObsidianMarkdown(book, subject?.name ?? null);
    triggerFileDownload(
      markdown,
      `${toSafeBookFileName(book.title)}.md`,
      "text/markdown;charset=utf-8;",
    );
    toast.success(`Fichamento "${book.title}.md" baixado para o Obsidian.`);
  };

  return (
    <Dialog open={Boolean(book)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl overflow-hidden p-0">
        <div
          className="h-2 w-full"
          style={{ backgroundColor: spineColor }}
          aria-hidden="true"
        />

        <div className="max-h-[82dvh] overflow-y-auto p-6">
          <DialogHeader className="mb-4">
            <div className="mb-2 flex flex-wrap items-center gap-2">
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
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-foreground">
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: subject.color }}
                    aria-hidden="true"
                  />
                  {subject.name}
                </span>
              ) : null}

              {book.rating !== null ? (
                <span
                  className="inline-flex items-center gap-0.5"
                  aria-label={`Nota ${book.rating} de 5`}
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
                </span>
              ) : null}
            </div>

            <div className="flex items-start gap-4">
              {book.cover_url ? (
                <BookCoverThumb
                  src={book.cover_url}
                  title={book.title}
                  fallbackColor={spineColor}
                  size="lg"
                  showFallback={false}
                />
              ) : null}

              <div className="min-w-0 flex-1 space-y-1">
                <DialogTitle className="text-2xl leading-tight">
                  {book.title}
                </DialogTitle>
                <DialogDescription>
                  {book.author ? `por ${book.author}` : "Sem autor informado"}
                </DialogDescription>

                {startedLabel || finishedLabel || progress || lastReadLabel ? (
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {startedLabel ? (
                      <span className="inline-flex items-center gap-1 font-timer">
                        <CalendarDays className="size-3.5" aria-hidden="true" />
                        Início: {startedLabel}
                      </span>
                    ) : null}
                    {finishedLabel ? (
                      <span className="inline-flex items-center gap-1 font-timer">
                        <CalendarDays className="size-3.5" aria-hidden="true" />
                        Concluído: {finishedLabel}
                      </span>
                    ) : null}
                    {progress ? (
                      <span className="font-timer">
                        {progress.currentPage}/{progress.totalPages} págs ({progress.percentage}%)
                      </span>
                    ) : null}
                    {lastReadLabel ? (
                      <span className="font-timer">
                        Última leitura no Play Livros: {lastReadLabel}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                {book.external_url ? (
                  <div className="pt-2">
                    <a
                      href={book.external_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-focus-strong hover:underline"
                    >
                      Abrir no Google Livros
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                  </div>
                ) : null}
              </div>
            </div>
          </DialogHeader>

          {!hasBookReflection(book) ? (
            <div className="rounded-xl border border-dashed border-border bg-surface-subtle/40 px-4 py-8 text-center text-sm text-muted-foreground">
              Você ainda não escreveu um resumo ou conclusões para este livro.
            </div>
          ) : (
            <div className="space-y-6">
              {book.summary?.trim() ? (
                <section className="space-y-2">
                  <h4 className="flex items-center gap-2 font-heading text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    <NotebookPen className="size-4 text-focus-strong" aria-hidden="true" />
                    O que eu entendi
                  </h4>
                  <p className="whitespace-pre-wrap rounded-xl border border-border/70 bg-surface-subtle/40 p-4 text-sm leading-relaxed text-foreground">
                    {book.summary.trim()}
                  </p>
                </section>
              ) : null}

              {takeaways.length > 0 ? (
                <section className="space-y-2">
                  <h4 className="flex items-center gap-2 font-heading text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    <Sparkles className="size-4 text-break-strong" aria-hidden="true" />
                    Principais aprendizados
                  </h4>
                  <ul className="space-y-2 rounded-xl border border-border/70 bg-surface-subtle/30 p-4">
                    {takeaways.map((item, index) => (
                      <li
                        key={`${index}-${item.slice(0, 12)}`}
                        className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground"
                      >
                        <span
                          className="mt-2 size-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: spineColor }}
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {quotes.length > 0 ? (
                <section className="space-y-2">
                  <h4 className="flex items-center gap-2 font-heading text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    <Quote className="size-4 text-muted-foreground" aria-hidden="true" />
                    Trechos marcantes
                  </h4>
                  <div className="space-y-3">
                    {quotes.map((quote, index) => (
                      <blockquote
                        key={`${index}-${quote.slice(0, 12)}`}
                        className="border-l-2 pl-4 text-sm italic leading-relaxed text-foreground/90"
                        style={{ borderColor: spineColor }}
                      >
                        “{quote}”
                      </blockquote>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          )}

          <DialogFooter className="mt-6 border-t border-border/70 pt-4 sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={handleExportObsidian}
            >
              <FileDown className="size-4" aria-hidden="true" />
              Obsidian (.md)
            </Button>

            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Fechar
              </Button>
              <Button
                type="button"
                variant="focus"
                onClick={() => {
                  onOpenChange(false);
                  onEdit(book);
                }}
              >
                <Pencil className="size-4" aria-hidden="true" />
                Editar fichamento
              </Button>
            </div>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
