"use client";

import * as React from "react";
import {
  Archive,
  BookOpen,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  FolderPlus,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getConnectedVaultDirectoryName,
  subscribeObsidianVaultChange,
  syncObsidianVaultFromSupabase,
} from "@/features/settings/lib/obsidian-fs-sync";
import { cn, formatDuration } from "@/lib/utils";
import type { Subject, SubjectGroup } from "@/types/database";
import { groupSubjectsByGroup } from "../domain/subject-helpers";
import { useSubjects } from "../hooks/use-subjects";
import { DeleteSubjectDialog } from "./delete-subject-dialog";
import { SubjectCard } from "./subject-card";
import { SubjectFormDialog } from "./subject-form-dialog";
import { SubjectGroupDialog } from "./subject-group-dialog";

type SubjectTab = "active" | "archived";

export function SubjectsView() {
  const {
    groups,
    activeSubjects,
    archivedSubjects,
    loading,
    error,
    refetch,
    create,
    update,
    remove,
    toggleArchive,
    createGroup,
    renameGroup,
    deleteGroup,
    moveSubjectToGroup,
  } = useSubjects();

  const [tab, setTab] = React.useState<SubjectTab>("active");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingSubject, setEditingSubject] = React.useState<Subject | null>(
    null,
  );
  const [deletingSubject, setDeletingSubject] = React.useState<Subject | null>(
    null,
  );
  const [defaultGroupId, setDefaultGroupId] = React.useState<string | null>(
    null,
  );

  const [groupDialogOpen, setGroupDialogOpen] = React.useState(false);
  const [editingGroup, setEditingGroup] = React.useState<SubjectGroup | null>(
    null,
  );
  const [initialGroupSubjectIds, setInitialGroupSubjectIds] = React.useState<
    string[]
  >([]);
  const [collapsedGroupIds, setCollapsedGroupIds] = React.useState<
    Record<string, boolean>
  >({});
  const [obsidianConnected, setObsidianConnected] = React.useState(false);
  const [syncingObsidian, setSyncingObsidian] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    const check = () => {
      void getConnectedVaultDirectoryName().then((name) => {
        if (active) {
          setObsidianConnected(Boolean(name));
        }
      });
    };
    check();
    const unsubscribe = subscribeObsidianVaultChange(check);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const handleSyncObsidian = async () => {
    setSyncingObsidian(true);
    try {
      const result = await syncObsidianVaultFromSupabase({ interactive: true });
      if (result.status === "synced") {
        toast.success(
          result.written > 0
            ? `Obsidian sincronizado (${result.written} ${result.written === 1 ? "arquivo" : "arquivos"}).`
            : "Obsidian já estava atualizado.",
        );
      } else if (result.status === "needs-permission") {
        toast.error(
          "Permissão necessária. Reconecte a pasta em Configurações.",
        );
      } else if (result.status === "error") {
        toast.error(result.message ?? "Erro ao sincronizar com o Obsidian.");
      }
    } finally {
      setSyncingObsidian(false);
    }
  };

  const groupNameMap = React.useMemo(
    () => new Map(groups.map((item) => [item.id, item.name])),
    [groups],
  );

  const { grouped, ungrouped } = React.useMemo(
    () => groupSubjectsByGroup(activeSubjects, groups),
    [activeSubjects, groups],
  );

  const openCreateSubject = (groupId: string | null = null) => {
    setEditingSubject(null);
    setDefaultGroupId(groupId);
    setDialogOpen(true);
  };

  const openEditSubject = (subject: Subject) => {
    setEditingSubject(subject);
    setDefaultGroupId(subject.group_id);
    setDialogOpen(true);
  };

  const openCreateGroup = (preselectedSubjectIds: string[] = []) => {
    setEditingGroup(null);
    setInitialGroupSubjectIds(preselectedSubjectIds);
    setGroupDialogOpen(true);
  };

  const openRenameGroup = (group: SubjectGroup) => {
    setEditingGroup(group);
    setInitialGroupSubjectIds([]);
    setGroupDialogOpen(true);
  };

  const toggleGroupCollapsed = (groupId: string) => {
    setCollapsedGroupIds((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  const hasGroups = groups.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Matérias"
        description="Empacote matérias em grupos, defina cores, ícones e metas semanais em horas."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {obsidianConnected ? (
              <Button
                type="button"
                variant="outline"
                disabled={syncingObsidian}
                onClick={() => void handleSyncObsidian()}
              >
                {syncingObsidian ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="size-4" aria-hidden="true" />
                )}
                Sincronizar Obsidian
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              onClick={() => openCreateGroup()}
            >
              <FolderPlus className="size-4" aria-hidden="true" />
              Novo grupo
            </Button>
            <Button
              type="button"
              variant="focus"
              onClick={() => openCreateSubject(null)}
            >
              <Plus className="size-4" aria-hidden="true" />
              Nova matéria
            </Button>
          </div>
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
      ) : tab === "archived" ? (
        archivedSubjects.length === 0 ? (
          <EmptyState
            icon={Archive}
            title="Nenhuma matéria arquivada"
            description="Quando concluir um curso ou disciplina, arquive a matéria para limpar sua visão sem perder o histórico de estudos."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {archivedSubjects.map((subject) => (
              <SubjectCard
                key={subject.id}
                subject={subject}
                groups={groups}
                groupName={
                  subject.group_id
                    ? groupNameMap.get(subject.group_id)
                    : undefined
                }
                onEdit={openEditSubject}
                onDelete={setDeletingSubject}
                onToggleArchive={(target) => void toggleArchive(target)}
                onMoveToGroup={(target, groupId) =>
                  void moveSubjectToGroup(target, groupId)
                }
              />
            ))}
          </div>
        )
      ) : activeSubjects.length === 0 && !hasGroups ? (
        <EmptyState
          icon={BookOpen}
          title="Crie sua primeira matéria"
          description="Organize seus estudos por disciplina, idioma ou projeto — e crie grupos para empacotar matérias relacionadas."
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button
                type="button"
                variant="focus"
                onClick={() => openCreateSubject(null)}
              >
                <Plus className="size-4" aria-hidden="true" />
                Nova matéria
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => openCreateGroup()}
              >
                <FolderPlus className="size-4" aria-hidden="true" />
                Novo grupo
              </Button>
            </div>
          }
        />
      ) : !hasGroups ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ungrouped.map((subject) => (
            <SubjectCard
              key={subject.id}
              subject={subject}
              groups={groups}
              onEdit={openEditSubject}
              onDelete={setDeletingSubject}
              onToggleArchive={(target) => void toggleArchive(target)}
              onMoveToGroup={(target, groupId) =>
                void moveSubjectToGroup(target, groupId)
              }
              onCreateGroupForSubject={(target) =>
                openCreateGroup([target.id])
              }
            />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map((bucket) => {
            const isCollapsed = Boolean(collapsedGroupIds[bucket.group.id]);
            return (
              <section
                key={bucket.group.id}
                aria-label={`Grupo ${bucket.group.name}`}
                className="rounded-2xl border border-border bg-surface-subtle/35 p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    aria-expanded={!isCollapsed}
                    onClick={() => toggleGroupCollapsed(bucket.group.id)}
                    className="flex min-w-0 cursor-pointer items-center gap-2.5 rounded-lg py-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {isCollapsed ? (
                      <ChevronRight
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronDown
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    )}
                    <FolderOpen
                      className="size-5 shrink-0 text-focus-strong"
                      aria-hidden="true"
                    />
                    <span className="truncate font-heading text-lg font-semibold text-foreground">
                      {bucket.group.name}
                    </span>
                    <span className="font-timer rounded-full border border-border bg-card px-2 py-0.5 text-xs font-medium text-muted-foreground">
                      {bucket.subjects.length}
                    </span>
                    {bucket.totalWeeklyGoalMinutes > 0 ? (
                      <span className="font-timer hidden text-xs text-muted-foreground sm:inline">
                        · {formatDuration(bucket.totalWeeklyGoalMinutes)} / semana
                      </span>
                    ) : null}
                  </button>

                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => openCreateSubject(bucket.group.id)}
                      aria-label={`Adicionar matéria em ${bucket.group.name}`}
                      title={`Adicionar matéria em ${bucket.group.name}`}
                    >
                      <Plus className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => openRenameGroup(bucket.group)}
                      aria-label={`Renomear grupo ${bucket.group.name}`}
                      title="Renomear grupo"
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => void deleteGroup(bucket.group)}
                      aria-label={`Desempacotar e excluir grupo ${bucket.group.name}`}
                      title="Excluir grupo (as matérias são mantidas)"
                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                {!isCollapsed ? (
                  bucket.subjects.length === 0 ? (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border bg-card/60 px-4 py-5 text-sm text-muted-foreground">
                      <span>
                        Nenhuma matéria neste grupo ainda. Mova uma matéria existente ou adicione uma nova.
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openCreateSubject(bucket.group.id)}
                      >
                        <Plus className="size-3.5" aria-hidden="true" />
                        Adicionar matéria
                      </Button>
                    </div>
                  ) : (
                    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {bucket.subjects.map((subject) => (
                        <SubjectCard
                          key={subject.id}
                          subject={subject}
                          groups={groups}
                          onEdit={openEditSubject}
                          onDelete={setDeletingSubject}
                          onToggleArchive={(target) =>
                            void toggleArchive(target)
                          }
                          onMoveToGroup={(target, groupId) =>
                            void moveSubjectToGroup(target, groupId)
                          }
                          onCreateGroupForSubject={(target) =>
                            openCreateGroup([target.id])
                          }
                        />
                      ))}
                    </div>
                  )
                ) : null}
              </section>
            );
          })}

          {ungrouped.length > 0 ? (
            <section
              aria-label="Matérias sem grupo"
              className="space-y-3"
            >
              <div className="flex items-center gap-2 border-b border-border/80 pb-2">
                <h2 className="font-heading text-base font-semibold text-muted-foreground">
                  Sem grupo
                </h2>
                <span className="font-timer rounded-full bg-surface-subtle px-2 py-0.5 text-xs text-muted-foreground">
                  {ungrouped.length}
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {ungrouped.map((subject) => (
                  <SubjectCard
                    key={subject.id}
                    subject={subject}
                    groups={groups}
                    onEdit={openEditSubject}
                    onDelete={setDeletingSubject}
                    onToggleArchive={(target) => void toggleArchive(target)}
                    onMoveToGroup={(target, groupId) =>
                      void moveSubjectToGroup(target, groupId)
                    }
                    onCreateGroupForSubject={(target) =>
                      openCreateGroup([target.id])
                    }
                  />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}

      <SubjectFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        subject={editingSubject}
        groups={groups}
        defaultGroupId={defaultGroupId}
        onSubmit={async (values) => {
          if (editingSubject) {
            await update(editingSubject.id, values);
          } else {
            await create(values);
          }
        }}
      />

      <SubjectGroupDialog
        open={groupDialogOpen}
        onOpenChange={setGroupDialogOpen}
        group={editingGroup}
        availableSubjects={activeSubjects}
        initialSelectedSubjectIds={initialGroupSubjectIds}
        onCreate={async (name, selectedIds) => {
          await createGroup(name, selectedIds);
        }}
        onRename={async (groupId, name) => {
          await renameGroup(groupId, name);
        }}
      />

      <DeleteSubjectDialog
        subject={deletingSubject}
        onOpenChange={(open) => {
          if (!open) setDeletingSubject(null);
        }}
        onArchive={(target) => void toggleArchive(target)}
        onConfirmDelete={remove}
      />
    </div>
  );
}
