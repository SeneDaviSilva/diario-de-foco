"use client";

import * as React from "react";
import { Loader2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { GoogleBooksVolumeResult } from "../domain/google-books";
import { searchGoogleBooks } from "../services/books-service";
import { BookCoverThumb } from "./book-cover-thumb";

interface GoogleBooksSearchBoxProps {
  onSelect: (volume: GoogleBooksVolumeResult) => void;
  fallbackColor: string;
}

export function GoogleBooksSearchBox({
  onSelect,
  fallbackColor,
}: GoogleBooksSearchBoxProps) {
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<GoogleBooksVolumeResult[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [hasSearched, setHasSearched] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const runSearch = async () => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setError("Digite pelo menos 2 caracteres para buscar.");
      setHasSearched(false);
      setResults([]);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      const items = await searchGoogleBooks(trimmed, controller.signal);
      if (abortRef.current !== controller) {
        return;
      }
      setResults(items);
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      console.error("[google-books-search-box]", err);
      setResults([]);
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível buscar livros no Google Books agora.",
      );
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  };

  const handleClear = () => {
    abortRef.current?.abort();
    setQuery("");
    setResults([]);
    setError(null);
    setHasSearched(false);
    setLoading(false);
  };

  const handlePick = (volume: GoogleBooksVolumeResult) => {
    onSelect(volume);
    setResults([]);
    setHasSearched(false);
    setError(null);
  };

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-surface-subtle/40 p-4">
      <div className="space-y-1">
        <Label htmlFor="google-books-query" className="text-sm font-semibold">
          Buscar no Google Books (opcional)
        </Label>
        <p className="text-xs text-muted-foreground">
          Encontre por título, autor ou ISBN para preencher capa, autor e páginas automaticamente.
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="google-books-query"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void runSearch();
              }
            }}
            placeholder="Ex.: Entendendo Algoritmos ou ISBN"
            className="pl-9 pr-9"
          />
          {query ? (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => void runSearch()}
          disabled={loading}
          className="shrink-0"
        >
          {loading ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Buscando...
            </>
          ) : (
            "Buscar"
          )}
        </Button>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {error}
        </p>
      ) : null}

      {!loading && !error && hasSearched && results.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border bg-background/60 px-3 py-2.5 text-xs text-muted-foreground">
          Nenhum livro encontrado para “{query.trim()}”. Tente outro termo ou preencha os campos manualmente.
        </p>
      ) : null}

      {results.length > 0 ? (
        <ul
          aria-label="Resultados do Google Books"
          className="max-h-64 divide-y divide-border/70 overflow-y-auto rounded-xl border border-border bg-background"
        >
          {results.map((item) => {
            const metaParts = [
              item.publishedYear,
              item.totalPages ? `${item.totalPages} págs` : null,
            ].filter(Boolean);

            return (
              <li key={item.googleVolumeId}>
                <button
                  type="button"
                  onClick={() => handlePick(item)}
                  className="flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-surface-subtle focus-visible:bg-surface-subtle focus-visible:outline-none"
                >
                  <BookCoverThumb
                    src={item.coverUrl}
                    title={item.title}
                    fallbackColor={fallbackColor}
                    size="sm"
                  />

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="line-clamp-1 text-sm font-medium text-foreground">
                      {item.title}
                    </p>
                    {item.author ? (
                      <p className="truncate text-xs text-muted-foreground">
                        {item.author}
                      </p>
                    ) : null}
                    {metaParts.length > 0 ? (
                      <p className="font-timer text-[11px] text-muted-foreground">
                        {metaParts.join(" · ")}
                      </p>
                    ) : null}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
