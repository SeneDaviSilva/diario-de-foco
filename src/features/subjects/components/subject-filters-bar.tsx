"use client";

import { ArrowUpDown, GripVertical, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { SubjectGroup } from "@/types/database";
import {
  SUBJECT_SORT_OPTIONS,
  type SubjectSortOption,
} from "../domain/subject-helpers";

interface SubjectFiltersBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  groupFilter: string;
  onGroupFilterChange: (value: string) => void;
  sortBy: SubjectSortOption;
  onSortChange: (value: SubjectSortOption) => void;
  groups: SubjectGroup[];
  showGroupFilter: boolean;
  showDragHint: boolean;
  onResetToCustomSort: () => void;
  onClearFilters: () => void;
  hasActiveFilters: boolean;
  resultCount: number;
}

const SELECT_CLASS_NAME =
  "h-10 cursor-pointer rounded-lg border border-input bg-card px-3 text-sm text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function SubjectFiltersBar({
  search,
  onSearchChange,
  groupFilter,
  onGroupFilterChange,
  sortBy,
  onSortChange,
  groups,
  showGroupFilter,
  showDragHint,
  onResetToCustomSort,
  onClearFilters,
  hasActiveFilters,
  resultCount,
}: SubjectFiltersBarProps) {
  return (
    <div className="space-y-2.5 rounded-2xl border border-border bg-surface-subtle/50 p-3 sm:p-4">
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Buscar matéria ou grupo..."
            aria-label="Buscar matéria ou grupo"
            className="pl-9 pr-9"
          />
          {search ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Limpar busca"
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showGroupFilter ? (
            <select
              value={groupFilter}
              onChange={(event) => onGroupFilterChange(event.target.value)}
              aria-label="Filtrar por grupo"
              className={cn(SELECT_CLASS_NAME, "min-w-[160px] flex-1 sm:flex-none")}
            >
              <option value="all">Todos os grupos</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
              <option value="ungrouped">Sem grupo</option>
            </select>
          ) : null}

          <div className="relative flex min-w-[210px] flex-1 items-center sm:flex-none">
            <ArrowUpDown
              className="pointer-events-none absolute left-3 size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <select
              value={sortBy}
              onChange={(event) =>
                onSortChange(event.target.value as SubjectSortOption)
              }
              aria-label="Ordenar matérias"
              className={cn(SELECT_CLASS_NAME, "w-full pl-9")}
            >
              {SUBJECT_SORT_OPTIONS.map((option) => (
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
              onClick={onClearFilters}
            >
              <X className="size-3.5" aria-hidden="true" />
              Limpar
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="font-timer">
          {resultCount} {resultCount === 1 ? "matéria exibida" : "matérias exibidas"}
        </span>

        {showDragHint ? (
          <div className="flex flex-wrap items-center gap-2">
            <span>Arrastar e soltar pausado durante busca ou ordenação automática.</span>
            <button
              type="button"
              onClick={onResetToCustomSort}
              className="cursor-pointer font-medium text-focus-strong underline-offset-2 hover:underline"
            >
              Voltar para ordem personalizada
            </button>
          </div>
        ) : sortBy === "custom" ? (
          <span className="inline-flex items-center gap-1">
            <GripVertical className="size-3.5" aria-hidden="true" />
            Segure e arraste um card para reordenar ou mover entre grupos.
          </span>
        ) : null}
      </div>
    </div>
  );
}
