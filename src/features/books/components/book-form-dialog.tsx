"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Check,
  ExternalLink,
  Loader2,
  NotebookPen,
  Star,
  X,
} from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getLocalDateKey } from "@/lib/date";
import { formatSupabaseError } from "@/lib/supabase/errors";
import { cn } from "@/lib/utils";
import type { Book, BookStatus, Subject } from "@/types/database";
import {
  BOOK_COVER_COLORS,
  BOOK_STATUS_META,
  BOOK_STATUS_ORDER,
} from "../constants";
import type { GoogleBooksVolumeResult } from "../domain/google-books";
import { bookFormSchema, type BookFormInput } from "../schemas";
import { BookCoverThumb } from "./book-cover-thumb";
import { GoogleBooksSearchBox } from "./google-books-search-box";

interface BookFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  book: Book | null;
  subjects: Subject[];
  onSubmit: (values: BookFormInput) => Promise<void>;
}

interface InnerFormProps {
  book: Book | null;
  subjects: Subject[];
  onCancel: () => void;
  onSubmit: (values: BookFormInput) => Promise<void>;
}

function BookFormInner({ book, subjects, onCancel, onSubmit }: InnerFormProps) {
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<BookFormInput>({
    resolver: zodResolver(bookFormSchema),
    defaultValues: {
      title: book?.title ?? "",
      author: book?.author ?? "",
      subjectId: book?.subject_id ?? "",
      status: book?.status ?? "reading",
      coverColor: book?.cover_color ?? BOOK_COVER_COLORS[0].hex,
      coverUrl: book?.cover_url ?? "",
      googleVolumeId: book?.google_volume_id ?? "",
      externalUrl: book?.external_url ?? "",
      totalPages:
        book?.total_pages !== null && book?.total_pages !== undefined
          ? String(book.total_pages)
          : "",
      currentPage:
        book && book.current_page > 0 ? String(book.current_page) : "",
      rating: book?.rating ?? null,
      startedAt: book?.started_at ?? "",
      finishedAt: book?.finished_at ?? "",
      summary: book?.summary ?? "",
      keyTakeaways: book?.key_takeaways ?? "",
      favoriteQuotes: book?.favorite_quotes ?? "",
    },
  });

  const selectedStatus = useWatch({ control, name: "status" });
  const selectedColor = useWatch({ control, name: "coverColor" });
  const selectedCoverUrl = useWatch({ control, name: "coverUrl" });
  const selectedExternalUrl = useWatch({ control, name: "externalUrl" });
  const selectedTitle = useWatch({ control, name: "title" });
  const selectedRating = useWatch({ control, name: "rating" });

  const handleSelectGoogleBook = (volume: GoogleBooksVolumeResult) => {
    setValue("title", volume.title, { shouldValidate: true });
    setValue("author", volume.author, { shouldValidate: true });
    if (volume.totalPages !== null) {
      setValue("totalPages", String(volume.totalPages), {
        shouldValidate: true,
      });
    }
    setValue("coverUrl", volume.coverUrl ?? "", { shouldValidate: true });
    setValue("googleVolumeId", volume.googleVolumeId, { shouldValidate: true });
    setValue("externalUrl", volume.externalUrl ?? "", { shouldValidate: true });
  };

  const handleSelectStatus = (nextStatus: BookStatus) => {
    setValue("status", nextStatus, { shouldValidate: true });
    const todayKey = getLocalDateKey(new Date());

    if (nextStatus === "reading" && !getValues("startedAt")) {
      setValue("startedAt", todayKey, { shouldValidate: true });
    }
    if (nextStatus === "completed") {
      if (!getValues("finishedAt")) {
        setValue("finishedAt", todayKey, { shouldValidate: true });
      }
      const totalPages = getValues("totalPages").trim();
      if (totalPages && /^\d+$/.test(totalPages)) {
        setValue("currentPage", totalPages, { shouldValidate: true });
      }
    }
  };

  const handleValidSubmit = async (values: BookFormInput) => {
    setSubmitError(null);
    try {
      await onSubmit(values);
    } catch (err) {
      console.error("[book-form]", err);
      setSubmitError(
        formatSupabaseError(
          err,
          "Não foi possível salvar o livro. Tente novamente.",
        ),
      );
    }
  };

  return (
    <form
      onSubmit={handleSubmit(handleValidSubmit)}
      className="space-y-6"
      noValidate
    >
      {submitError ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {submitError}
        </p>
      ) : null}

      <GoogleBooksSearchBox
        onSelect={handleSelectGoogleBook}
        fallbackColor={selectedColor}
      />

      {selectedCoverUrl || selectedExternalUrl ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-subtle/40 p-3">
          <div className="flex min-w-0 items-center gap-3">
            <BookCoverThumb
              src={selectedCoverUrl || null}
              title={selectedTitle || "Livro"}
              fallbackColor={selectedColor}
              size="sm"
              showFallback={Boolean(selectedCoverUrl)}
            />
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-medium text-foreground">
                {selectedCoverUrl
                  ? "Capa vinculada do Google Books"
                  : "Livro vinculado ao Google Books"}
              </p>
              {selectedExternalUrl ? (
                <a
                  href={selectedExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-focus-strong hover:underline"
                >
                  Abrir no Google Livros
                  <ExternalLink className="size-3" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </div>

          {selectedCoverUrl ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 shrink-0 px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setValue("coverUrl", "", { shouldValidate: true })}
            >
              <X className="size-3.5" aria-hidden="true" />
              Remover capa
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* Informações do livro */}
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="book-title">Título do livro</Label>
            <Input
              id="book-title"
              placeholder="Ex.: Entendendo Algoritmos"
              aria-invalid={Boolean(errors.title)}
              autoFocus
              {...register("title")}
            />
            {errors.title ? (
              <p className="text-xs text-destructive">{errors.title.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="book-author">Autor (opcional)</Label>
            <Input
              id="book-author"
              placeholder="Ex.: Aditya Bhargava"
              aria-invalid={Boolean(errors.author)}
              {...register("author")}
            />
            {errors.author ? (
              <p className="text-xs text-destructive">{errors.author.message}</p>
            ) : null}
          </div>
        </div>

        {/* Status em pílulas táteis */}
        <div className="space-y-1.5">
          <Label>Status da leitura</Label>
          <div
            role="radiogroup"
            aria-label="Status da leitura"
            className="grid grid-cols-3 gap-2"
          >
            {BOOK_STATUS_ORDER.map((statusOption) => {
              const meta = BOOK_STATUS_META[statusOption];
              const active = selectedStatus === statusOption;
              return (
                <button
                  key={statusOption}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleSelectStatus(statusOption)}
                  className={cn(
                    "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    active
                      ? meta.badgeClassName
                      : "border-border bg-background text-muted-foreground hover:bg-surface-subtle hover:text-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "size-2 rounded-full",
                      active ? meta.dotClassName : "bg-muted-foreground/40",
                    )}
                    aria-hidden="true"
                  />
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="book-subject">Matéria vinculada (opcional)</Label>
            <Select id="book-subject" {...register("subjectId")}>
              <option value="">Nenhuma matéria</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                  {subject.archived ? " (arquivada)" : ""}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Cor da lombada</Label>
            <div
              role="radiogroup"
              aria-label="Cor da lombada"
              className="flex flex-wrap items-center gap-2 pt-1"
            >
              {BOOK_COVER_COLORS.map((colorOption) => {
                const active =
                  selectedColor.toLowerCase() === colorOption.hex.toLowerCase();
                return (
                  <button
                    key={colorOption.hex}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={colorOption.label}
                    title={colorOption.label}
                    onClick={() =>
                      setValue("coverColor", colorOption.hex, {
                        shouldValidate: true,
                      })
                    }
                    className={cn(
                      "flex size-8 cursor-pointer items-center justify-center rounded-lg transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      active &&
                        "ring-2 ring-foreground ring-offset-2 ring-offset-card",
                    )}
                    style={{ backgroundColor: colorOption.hex }}
                  >
                    {active ? (
                      <Check
                        className="size-3.5 text-white drop-shadow-xs"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="book-current-page">Página atual</Label>
            <Input
              id="book-current-page"
              type="text"
              inputMode="numeric"
              placeholder="0"
              aria-invalid={Boolean(errors.currentPage)}
              {...register("currentPage")}
            />
            {errors.currentPage ? (
              <p className="text-xs text-destructive">
                {errors.currentPage.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="book-total-pages">Total de páginas</Label>
            <Input
              id="book-total-pages"
              type="text"
              inputMode="numeric"
              placeholder="Ex.: 264"
              aria-invalid={Boolean(errors.totalPages)}
              {...register("totalPages")}
            />
            {errors.totalPages ? (
              <p className="text-xs text-destructive">
                {errors.totalPages.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Avaliação</Label>
              {selectedRating !== null ? (
                <button
                  type="button"
                  onClick={() => setValue("rating", null)}
                  className="cursor-pointer text-[11px] text-muted-foreground hover:text-foreground"
                >
                  Limpar
                </button>
              ) : null}
            </div>
            <div
              role="radiogroup"
              aria-label="Avaliação de 1 a 5 estrelas"
              className="flex h-10 items-center gap-1"
            >
              {[1, 2, 3, 4, 5].map((star) => {
                const active = selectedRating !== null && star <= selectedRating;
                return (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={selectedRating === star}
                    aria-label={`${star} ${star === 1 ? "estrela" : "estrelas"}`}
                    onClick={() =>
                      setValue("rating", star, { shouldValidate: true })
                    }
                    className="cursor-pointer rounded p-1 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <Star
                      className={cn(
                        "size-5",
                        active
                          ? "fill-amber-400 text-amber-500"
                          : "text-muted-foreground/40 hover:text-amber-400",
                      )}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="book-started-at">Início da leitura (opcional)</Label>
            <Input id="book-started-at" type="date" {...register("startedAt")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="book-finished-at">Data de conclusão (opcional)</Label>
            <Input id="book-finished-at" type="date" {...register("finishedAt")} />
          </div>
        </div>
      </div>

      {/* Seção opcional de fichamento / reflexão */}
      <div className="space-y-4 rounded-2xl border border-border bg-surface-subtle/40 p-4">
        <div className="flex items-center gap-2">
          <NotebookPen className="size-4 text-focus-strong" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Resumo e conclusão (opcional)
            </h3>
            <p className="text-xs text-muted-foreground">
              Explique com suas palavras o que entendeu — ótimo para consolidar e revisar depois.
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="book-summary">O que eu entendi (resumo)</Label>
          <Textarea
            id="book-summary"
            rows={4}
            placeholder="Escreva em poucas frases a ideia central do livro e como ela se conecta com o que você estuda..."
            {...register("summary")}
          />
          {errors.summary ? (
            <p className="text-xs text-destructive">{errors.summary.message}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="book-takeaways">
            Principais aprendizados / conclusão
          </Label>
          <Textarea
            id="book-takeaways"
            rows={3}
            placeholder={"Um aprendizado por linha:\n- Busca binária reduz o custo para O(log n)\n- Tabelas hash trocam memória por velocidade"}
            {...register("keyTakeaways")}
          />
          {errors.keyTakeaways ? (
            <p className="text-xs text-destructive">
              {errors.keyTakeaways.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="book-quotes">Trechos marcantes</Label>
          <Textarea
            id="book-quotes"
            rows={2}
            placeholder="Cole citações ou frases que vale revisitar..."
            {...register("favoriteQuotes")}
          />
          {errors.favoriteQuotes ? (
            <p className="text-xs text-destructive">
              {errors.favoriteQuotes.message}
            </p>
          ) : null}
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" variant="focus" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Salvando...
            </>
          ) : book ? (
            "Salvar alterações"
          ) : (
            "Registrar livro"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function BookFormDialog({
  open,
  onOpenChange,
  book,
  subjects,
  onSubmit,
}: BookFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{book ? "Editar livro" : "Novo livro"}</DialogTitle>
          <DialogDescription>
            Registre suas leituras de estudo e, quando quiser, escreva seu resumo e conclusões.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <BookFormInner
            key={book?.id ?? "new"}
            book={book}
            subjects={subjects}
            onCancel={() => onOpenChange(false)}
            onSubmit={async (values) => {
              await onSubmit(values);
              onOpenChange(false);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
