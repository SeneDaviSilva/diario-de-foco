"use client";

import { AlertTriangle, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Subject, TaskStatus } from "@/types/database";
import {
  DUE_FILTER_OPTIONS,
  TASK_STATUS_LABELS,
  TASK_STATUS_ORDER,
} from "../constants";
import type { DueFilter, TaskFilters } from "../domain/task-rules";

interface TaskFiltersBarProps {
  filters: TaskFilters;
  subjects: Subject[];
  overdueCount: number;
  onChange: (next: TaskFilters) => void;
  onReset: () => void;
}

export function TaskFiltersBar({
  filters,
  subjects,
  overdueCount,
  onChange,
  onReset,
}: TaskFiltersBarProps) {
  const hasActiveFilters =
    filters.subjectId !== "all" ||
    filters.status !== "all" ||
    filters.dueFilter !== "all" ||
    filters.query.trim() !== "";

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="grid gap-3 md:grid-cols-4">
        <div className="relative md:col-span-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            placeholder="Buscar tarefa..."
            aria-label="Buscar tarefa"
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
          aria-label="Filtrar por status"
          value={filters.status}
          onChange={(event) =>
            onChange({
              ...filters,
              status: event.target.value as TaskStatus | "all",
            })
          }
        >
          <option value="all">Todos os status</option>
          {TASK_STATUS_ORDER.map((statusKey) => (
            <option key={statusKey} value={statusKey}>
              {TASK_STATUS_LABELS[statusKey]}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filtrar por prazo"
          value={filters.dueFilter}
          onChange={(event) =>
            onChange({
              ...filters,
              dueFilter: event.target.value as DueFilter,
            })
          }
        >
          {DUE_FILTER_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </div>

      {overdueCount > 0 || hasActiveFilters ? (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div>
            {overdueCount > 0 ? (
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...filters,
                    dueFilter:
                      filters.dueFilter === "overdue" ? "all" : "overdue",
                  })
                }
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  filters.dueFilter === "overdue"
                    ? "border-destructive bg-destructive text-destructive-foreground"
                    : "border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/15",
                )}
              >
                <AlertTriangle className="size-3.5" aria-hidden="true" />
                {overdueCount}{" "}
                {overdueCount === 1 ? "tarefa atrasada" : "tarefas atrasadas"}
              </button>
            ) : null}
          </div>

          {hasActiveFilters ? (
            <Button type="button" variant="ghost" size="sm" onClick={onReset}>
              <X className="size-3.5" aria-hidden="true" />
              Limpar filtros
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
