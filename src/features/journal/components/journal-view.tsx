"use client";

import * as React from "react";
import Link from "next/link";
import {
  BookOpen,
  Download,
  Loader2,
  NotebookPen,
  Play,
  Plus,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { triggerFileDownload } from "@/features/settings/domain/exporters";
import { buildObsidianDayNote } from "@/features/settings/domain/obsidian-exporter";
import { formatDuration } from "@/lib/utils";
import type { StudySession } from "@/types/database";
import {
  groupSessionsByLocalDay,
  type JournalFilters,
} from "../domain/journal-rules";
import { useJournal } from "../hooks/use-journal";
import { JournalFiltersBar } from "./journal-filters-bar";
import { JournalSessionCard } from "./journal-session-card";
import { JournalSessionDialog } from "./journal-session-dialog";

const DEFAULT_FILTERS: JournalFilters = {
  subjectId: "all",
  period: "all",
  rating: "all",
  query: "",
};

export function JournalView() {
  const [filters, setFilters] = React.useState<JournalFilters>(DEFAULT_FILTERS);
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingSession, setEditingSession] =
    React.useState<StudySession | null>(null);

  React.useEffect(() => {
    const timerId = window.setTimeout(() => {
      setDebouncedQuery(filters.query);
    }, 250);
    return () => window.clearTimeout(timerId);
  }, [filters.query]);

  const queryFilters = React.useMemo<JournalFilters>(
    () => ({
      subjectId: filters.subjectId,
      period: filters.period,
      rating: filters.rating,
      query: debouncedQuery,
    }),
    [filters.subjectId, filters.period, filters.rating, debouncedQuery],
  );

  const {
    sessions,
    totalCount,
    totalSeconds,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    subjects,
    activeSubjects,
    tasks,
    subjectMap,
    taskMap,
    loading,
    error,
    refetch,
    createManual,
    update,
    deleteSession,
  } = useJournal(queryFilters);

  const dayGroups = React.useMemo(
    () => (sessions.length === 0 ? [] : groupSessionsByLocalDay(sessions)),
    [sessions],
  );

  const hasActiveFilters =
    filters.subjectId !== "all" ||
    filters.period !== "all" ||
    filters.rating !== "all" ||
    filters.query.trim().length > 0;

  const canCreateManual = activeSubjects.length > 0;

  const formSubjects = React.useMemo(() => {
    if (!editingSession) {
      return activeSubjects;
    }
    const current = subjectMap.get(editingSession.subject_id);
    if (current && current.archived) {
      return [current, ...activeSubjects];
    }
    return activeSubjects;
  }, [activeSubjects, editingSession, subjectMap]);

  const openCreate = () => {
    setEditingSession(null);
    setDialogOpen(true);
  };

  const openEdit = (session: StudySession) => {
    setEditingSession(session);
    setDialogOpen(true);
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setDebouncedQuery("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Diário"
        description="Revise suas sessões de foco agrupadas por dia, com anotações, dificuldades e nota de foco."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline">
              <Link href="/foco">
                <Play className="size-4 fill-current text-focus-strong" aria-hidden="true" />
                Ir para Foco
              </Link>
            </Button>
            <Button
              type="button"
              variant="focus"
              onClick={openCreate}
              disabled={!canCreateManual}
              title={
                !canCreateManual
                  ? "Crie ao menos uma matéria ativa primeiro"
                  : undefined
              }
            >
              <Plus className="size-4" aria-hidden="true" />
              Registrar sessão
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </div>
      ) : error ? (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
            <p className="max-w-md text-sm text-destructive">{error}</p>
            <Button type="button" variant="outline" onClick={() => void refetch()}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Tentar novamente
            </Button>
          </CardContent>
        </Card>
      ) : !canCreateManual && totalCount === 0 && !hasActiveFilters ? (
        <EmptyState
          icon={BookOpen}
          title="Crie uma matéria para começar seu diário"
          description="Toda sessão registrada no timer ou manualmente fica vinculada a uma matéria."
          action={
            <Button asChild variant="focus">
              <Link href="/materias">Ir para matérias</Link>
            </Button>
          }
        />
      ) : (
        <>
          <JournalFiltersBar
            filters={filters}
            subjects={subjects}
            totalCount={totalCount}
            totalSeconds={totalSeconds}
            onChange={setFilters}
            onReset={resetFilters}
          />

          {dayGroups.length === 0 ? (
            !hasActiveFilters ? (
              <EmptyState
                icon={NotebookPen}
                title="Nenhuma sessão registrada ainda"
                description="Conclua um bloco de foco no Pomodoro (a partir de 1 minuto) ou lance uma sessão manualmente para iniciar sua linha do tempo."
                action={
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <Button asChild variant="focus">
                      <Link href="/foco">
                        <Play className="size-4 fill-current" aria-hidden="true" />
                        Começar a focar
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={openCreate}
                      disabled={!canCreateManual}
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      Registrar sessão manual
                    </Button>
                  </div>
                }
              />
            ) : (
              <EmptyState
                icon={NotebookPen}
                title="Nenhuma sessão encontrada neste filtro"
                description="Ajuste a busca, a matéria, o período ou a nota de foco para ver outros registros."
                action={
                  <Button
                    type="button"
                    variant="outline"
                    onClick={resetFilters}
                  >
                    Limpar filtros
                  </Button>
                }
              />
            )
          ) : (
            <div className="space-y-8">
              {dayGroups.map((group) => (
                <section
                  key={group.dateKey}
                  aria-label={group.label}
                  className="space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-2">
                    <h2 className="font-heading text-lg font-semibold text-foreground">
                      {group.label}
                    </h2>
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="font-timer text-xs font-medium text-muted-foreground">
                        {group.sessions.length}{" "}
                        {group.sessions.length === 1 ? "sessão" : "sessões"} ·{" "}
                        <span className="font-semibold text-foreground">
                          {formatDuration(Math.floor(group.totalSeconds / 60))}
                        </span>{" "}
                        focados
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Exportar ${group.dateKey} para Obsidian (.md)`}
                        onClick={() => {
                          const markdown = buildObsidianDayNote({
                            dateKey: group.dateKey,
                            sessions: group.sessions,
                            subjectMap,
                            taskMap,
                          });
                          triggerFileDownload(
                            markdown,
                            `${group.dateKey}.md`,
                            "text/markdown;charset=utf-8;",
                          );
                          toast.success(
                            `Nota ${group.dateKey}.md exportada! Salve em 03_Diario_de_Foco/ no Obsidian.`,
                          );
                        }}
                      >
                        <Download className="size-3.5" aria-hidden="true" />
                        Obsidian (.md)
                      </Button>
                    </div>
                  </div>

                  <div className="relative space-y-3 before:absolute before:bottom-5 before:left-[5px] before:top-5 before:w-px before:bg-border">
                    {group.sessions.map((session) => (
                      <JournalSessionCard
                        key={session.id}
                        session={session}
                        subject={subjectMap.get(session.subject_id)}
                        task={
                          session.task_id
                            ? taskMap.get(session.task_id)
                            : undefined
                        }
                        onEdit={openEdit}
                        onDelete={(target) => void deleteSession(target)}
                      />
                    ))}
                  </div>
                </section>
              ))}

              {hasNextPage ? (
                <div className="flex flex-col items-center gap-2 pt-2">
                  <p className="font-timer text-xs text-muted-foreground">
                    Exibindo {sessions.length} de {totalCount} sessões
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isFetchingNextPage}
                    onClick={() => void fetchNextPage()}
                  >
                    {isFetchingNextPage ? (
                      <>
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        Carregando...
                      </>
                    ) : (
                      "Carregar mais sessões"
                    )}
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </>
      )}

      <JournalSessionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        session={editingSession}
        subjects={formSubjects}
        tasks={tasks}
        onSubmit={async (values) => {
          if (editingSession) {
            await update(editingSession.id, values);
          } else {
            await createManual(values);
          }
        }}
      />
    </div>
  );
}
