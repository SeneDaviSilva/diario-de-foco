"use client";

import * as React from "react";
import {
  ArrowUpDown,
  BookMarked,
  BookOpen,
  CheckCircle2,
  NotebookPen,
  Plus,
  RefreshCw,
  Search,
  SearchX,
  X,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { Book, BookStatus, Subject } from "@/types/database";
import { BOOK_SORT_OPTIONS, type BookSortOption } from "../constants";
import {
  calculateBookStats,
  filterBooks,
  sortBooks,
} from "../domain/book-helpers";
import { useGooglePlayBooks } from "../hooks/use-google-play-books";
import { BookCard } from "./book-card";
import { GooglePlaySyncBar } from "./google-play-sync-bar";

interface BooksShelfViewProps {
  books: Book[];
  subjects: Subject[];
  loading: boolean;
  error: string | null;
  onRefetch: () => void;
  onCreateBook: () => void;
  onReadBook: (book: Book) => void;
  onEditBook: (book: Book) => void;
  onDeleteBook: (book: Book) => void;
  onStartReading: (book: Book) => void;
  onAdvancePages: (book: Book, delta: number) => void;
  onCompleteBook: (book: Book) => void;
}

const SELECT_CLASS_NAME =
  "h-10 cursor-pointer rounded-lg border border-input bg-card px-3 text-sm text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function BooksShelfView({
  books,
  subjects,
  loading,
  error,
  onRefetch,
  onCreateBook,
  onReadBook,
  onEditBook,
  onDeleteBook,
  onStartReading,
  onAdvancePages,
  onCompleteBook,
}: BooksShelfViewProps) {
  const [statusFilter, setStatusFilter] = React.useState<"all" | BookStatus>(
    "all",
  );
  const [subjectFilter, setSubjectFilter] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [sortBy, setSortBy] = React.useState<BookSortOption>("recent");
  const googlePlay = useGooglePlayBooks({ onSynced: onRefetch });

  const subjectMap = React.useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject])),
    [subjects],
  );

  const stats = React.useMemo(() => calculateBookStats(books), [books]);

  const filteredBooks = React.useMemo(
    () =>
      sortBooks(
        filterBooks(books, subjectMap, {
          search,
          status: statusFilter,
          subjectId: subjectFilter,
        }),
        sortBy,
      ),
    [books, subjectMap, search, statusFilter, subjectFilter, sortBy],
  );

  const hasActiveFilters =
    statusFilter !== "all" ||
    subjectFilter !== "all" ||
    search.trim().length > 0;

  const clearFilters = () => {
    setStatusFilter("all");
    setSubjectFilter("all");
    setSearch("");
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-20 rounded-2xl" />
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-56 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-destructive/30 bg-destructive/5">
        <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
          <p className="max-w-lg text-sm text-destructive">{error}</p>
          <Button type="button" variant="outline" onClick={onRefetch}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Tentar novamente
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (books.length === 0) {
    return (
      <div className="space-y-4">
        <GooglePlaySyncBar
          status={googlePlay.status}
          loading={googlePlay.loading}
          syncing={googlePlay.syncing}
          disconnecting={googlePlay.disconnecting}
          error={googlePlay.error}
          onSync={() => void googlePlay.syncNow()}
          onDisconnect={() => void googlePlay.disconnect()}
        />
        <EmptyState
          icon={BookMarked}
          title="Monte sua estante de estudos"
          description="Registre os livros que está lendo ou já leu, acompanhe páginas e guarde seu resumo com o que entendeu."
          action={
            <Button type="button" variant="focus" onClick={onCreateBook}>
              <Plus className="size-4" aria-hidden="true" />
              Adicionar primeiro livro
            </Button>
          }
        />
      </div>
    );
  }

  const statusChips: ReadonlyArray<{
    value: "all" | BookStatus;
    label: string;
    count: number;
  }> = [
    { value: "all", label: "Todos", count: stats.total },
    { value: "reading", label: "Lendo", count: stats.reading },
    { value: "completed", label: "Lidos", count: stats.completed },
    { value: "to_read", label: "Quero ler", count: stats.toRead },
  ];

  return (
    <div className="space-y-5">
      <GooglePlaySyncBar
        status={googlePlay.status}
        loading={googlePlay.loading}
        syncing={googlePlay.syncing}
        disconnecting={googlePlay.disconnecting}
        error={googlePlay.error}
        onSync={() => void googlePlay.syncNow()}
        onDisconnect={() => void googlePlay.disconnect()}
      />

      {/* KPIs rápidos da estante */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Livros lidos</span>
            <CheckCircle2 className="size-4 text-break-strong" aria-hidden="true" />
          </div>
          <p className="font-timer mt-1.5 text-2xl font-semibold text-foreground">
            {stats.completed}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Lendo agora</span>
            <BookOpen className="size-4 text-focus-strong" aria-hidden="true" />
          </div>
          <p className="font-timer mt-1.5 text-2xl font-semibold text-foreground">
            {stats.reading}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Páginas lidas</span>
            <BookMarked className="size-4 text-muted-foreground" aria-hidden="true" />
          </div>
          <p className="font-timer mt-1.5 text-2xl font-semibold text-foreground">
            {stats.totalPagesRead.toLocaleString("pt-BR")}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Com fichamento</span>
            <NotebookPen className="size-4 text-muted-foreground" aria-hidden="true" />
          </div>
          <p className="font-timer mt-1.5 text-2xl font-semibold text-foreground">
            {stats.withReflection}
          </p>
        </div>
      </div>

      {/* Filtros e ordenação */}
      <div className="space-y-3 rounded-2xl border border-border bg-surface-subtle/50 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {statusChips.map((chip) => {
            const active = statusFilter === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(chip.value)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-foreground/20 bg-card text-foreground shadow-xs"
                    : "border-transparent bg-transparent text-muted-foreground hover:bg-card/60 hover:text-foreground",
                )}
              >
                <span>{chip.label}</span>
                <span className="font-timer text-[11px] opacity-75">
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar título, autor, resumo ou aprendizado..."
              aria-label="Buscar livros"
              className="pl-9 pr-9"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Limpar busca"
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {subjects.length > 0 ? (
              <select
                value={subjectFilter}
                onChange={(event) => setSubjectFilter(event.target.value)}
                aria-label="Filtrar livros por matéria"
                className={cn(SELECT_CLASS_NAME, "min-w-[160px] flex-1 sm:flex-none")}
              >
                <option value="all">Todas as matérias</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
                <option value="none">Sem matéria vinculada</option>
              </select>
            ) : null}

            <div className="relative flex min-w-[205px] flex-1 items-center sm:flex-none">
              <ArrowUpDown
                className="pointer-events-none absolute left-3 size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <select
                value={sortBy}
                onChange={(event) =>
                  setSortBy(event.target.value as BookSortOption)
                }
                aria-label="Ordenar livros"
                className={cn(SELECT_CLASS_NAME, "w-full pl-9")}
              >
                {BOOK_SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearFilters}
              >
                <X className="size-3.5" aria-hidden="true" />
                Limpar
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Grade de livros */}
      {filteredBooks.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="Nenhum livro encontrado"
          description="Ajuste a busca ou os filtros para visualizar sua estante."
          action={
            <Button type="button" variant="outline" onClick={clearFilters}>
              Limpar filtros
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredBooks.map((book) => (
            <BookCard
              key={book.id}
              book={book}
              subject={
                book.subject_id ? subjectMap.get(book.subject_id) : undefined
              }
              onRead={onReadBook}
              onEdit={onEditBook}
              onDelete={onDeleteBook}
              onStartReading={onStartReading}
              onAdvancePages={onAdvancePages}
              onComplete={onCompleteBook}
            />
          ))}
        </div>
      )}
    </div>
  );
}
