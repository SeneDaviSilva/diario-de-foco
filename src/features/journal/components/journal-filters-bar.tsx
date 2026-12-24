"use client";

import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatDuration } from "@/lib/utils";
import type { Subject } from "@/types/database";
import {
  JOURNAL_PERIOD_OPTIONS,
  JOURNAL_RATING_OPTIONS,
  type JournalFilters,
  type JournalPeriodFilter,
  type JournalRatingFilter,
} from "../domain/journal-rules";

interface JournalFiltersBarProps {
  filters: JournalFilters;
  subjects: Subject[];
  totalCount: number;
  totalSeconds: number;
  onChange: (next: JournalFilters) => void;
  onReset: () => void;
}

export function JournalFiltersBar({
  filters,
  subjects,
  totalCount,
  totalSeconds,
  onChange,
  onReset,
}: JournalFiltersBarProps) {
  const hasActiveFilters =
    filters.subjectId !== "all" ||
    filters.period !== "all" ||
    filters.rating !== "all" ||
    filters.query.trim() !== "";

  const totalMinutes = Math.floor(totalSeconds / 60);

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="grid gap-3 md:grid-cols-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            placeholder="Buscar anotação, matéria..."
            aria-label="Buscar no diário"
            value={filters.query}
            onChange={(event) =>
              onChange({ ...filters, query: event.target.value })
            }
            className="pl-9"
          />
        </div>

        <Select
          aria-label="Filtrar por matéria"
          value={filters.subjectId}
          onChange={(event) =>
            onChange({ ...filters, subjectId: event.target.value })
          }
        >
          <option value="all">Todas as matérias</option>
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.name}
              {subject.archived ? " (arquivada)" : ""}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filtrar por período"
          value={filters.period}
          onChange={(event) =>
            onChange({
              ...filters,
              period: event.target.value as JournalPeriodFilter,
            })
          }
        >
          {JOURNAL_PERIOD_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filtrar por nota de foco"
          value={filters.rating}
          onChange={(event) =>
            onChange({
              ...filters,
              rating: event.target.value as JournalRatingFilter,
            })
          }
        >
          {JOURNAL_RATING_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs text-muted-foreground">
        <p className="font-timer">
          {totalCount} {totalCount === 1 ? "sessão" : "sessões"} ·{" "}
          <span className="font-semibold text-foreground">
            {formatDuration(totalMinutes)}
          </span>{" "}
          focados neste filtro
        </p>

        {hasActiveFilters ? (
          <Button type="button" variant="ghost" size="sm" onClick={onReset}>
            <X className="size-3.5" aria-hidden="true" />
            Limpar filtros
          </Button>
        ) : null}
      </div>
    </div>
  );
}
