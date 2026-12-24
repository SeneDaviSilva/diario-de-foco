"use client";

import * as React from "react";
import { Archive, BookOpen, Plus, RefreshCw } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { Subject } from "@/types/database";
import { useSubjects } from "../hooks/use-subjects";
import { SubjectCard } from "./subject-card";
import { SubjectFormDialog } from "./subject-form-dialog";

type SubjectTab = "active" | "archived";

export function SubjectsView() {
  const {
    activeSubjects,
    archivedSubjects,
    loading,
    error,
    refetch,
    create,
    update,
    toggleArchive,
  } = useSubjects();

  const [tab, setTab] = React.useState<SubjectTab>("active");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingSubject, setEditingSubject] = React.useState<Subject | null>(
    null,
  );

  const visibleSubjects = tab === "active" ? activeSubjects : archivedSubjects;

  const openCreate = () => {
    setEditingSubject(null);
    setDialogOpen(true);
  };

  const openEdit = (subject: Subject) => {
    setEditingSubject(subject);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Matérias"
        description="Defina cores, ícones e metas semanais em horas para cada disciplina ou tema."
        action={
          <Button type="button" variant="focus" onClick={openCreate}>
            <Plus className="size-4" aria-hidden="true" />
            Nova matéria
          </Button>
        }
      />

      {/* Filtro Ativas / Arquivadas */}
      <div
        role="tablist"
        aria-label="Filtrar matérias por status"
        className="inline-flex rounded-xl border border-border bg-surface-subtle p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "active"}
          onClick={() => setTab("active")}
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
            tab === "active"
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <span>Ativas</span>
          <span className="font-timer rounded-full bg-surface-subtle px-2 py-0.5 text-xs text-muted-foreground">
            {activeSubjects.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === "archived"}
          onClick={() => setTab("archived")}
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
            tab === "archived"
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Archive className="size-3.5" aria-hidden="true" />
          <span>Arquivadas</span>
          <span className="font-timer rounded-full bg-surface-subtle px-2 py-0.5 text-xs text-muted-foreground">
            {archivedSubjects.length}
          </span>
        </button>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Card key={index}>
              <CardHeader className="flex flex-row items-center gap-3 space-y-0">
                <Skeleton className="size-10 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </CardHeader>
              <CardContent>
                <Skeleton className="h-10 w-full" />
              </CardContent>
            </Card>
          ))}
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
      ) : visibleSubjects.length === 0 ? (
        tab === "active" ? (
          <EmptyState
            icon={BookOpen}
            title="Crie sua primeira matéria"
            description="Organize seus estudos por disciplina, idioma ou projeto. Depois você poderá vincular tarefas e sessões de foco a cada matéria."
            action={
              <Button type="button" variant="focus" onClick={openCreate}>
                <Plus className="size-4" aria-hidden="true" />
                Nova matéria
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={Archive}
            title="Nenhuma matéria arquivada"
            description="Quando concluir um curso ou disciplina, arquive a matéria para limpar sua visão sem perder o histórico de estudos."
          />
        )
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleSubjects.map((subject) => (
            <SubjectCard
              key={subject.id}
              subject={subject}
              onEdit={openEdit}
              onToggleArchive={(target) => void toggleArchive(target)}
            />
          ))}
        </div>
      )}

      <SubjectFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        subject={editingSubject}
        onSubmit={async (values) => {
          if (editingSubject) {
            await update(editingSubject.id, values);
          } else {
            await create(values);
          }
        }}
      />
    </div>
  );
}
