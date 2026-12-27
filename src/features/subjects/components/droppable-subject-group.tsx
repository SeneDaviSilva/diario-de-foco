"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy } from "@dnd-kit/sortable";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, formatDuration } from "@/lib/utils";
import type { Subject, SubjectGroup } from "@/types/database";
import type { SubjectGroupBucket } from "../domain/subject-helpers";
import { SortableSubjectCard } from "./sortable-subject-card";

export const GROUP_DROPPABLE_PREFIX = "group-";
export const UNGROUPED_DROPPABLE_ID = "group-ungrouped";

interface DroppableSubjectGroupProps {
  bucket: SubjectGroupBucket;
  groups: SubjectGroup[];
  isCollapsed: boolean;
  onToggleCollapsed: (groupId: string) => void;
  dragEnabled: boolean;
  canReorderGroups: boolean;
  isFirst: boolean;
  isLast: boolean;
  onMoveGroup: (groupId: string, direction: "up" | "down") => void;
  onCreateSubjectInGroup: (groupId: string) => void;
  onRenameGroup: (group: SubjectGroup) => void;
  onDeleteGroup: (group: SubjectGroup) => void;
  onEditSubject: (subject: Subject) => void;
  onDeleteSubject: (subject: Subject) => void;
  onToggleArchive: (subject: Subject) => void;
  onMoveSubjectToGroup: (subject: Subject, groupId: string | null) => void;
  onCreateGroupForSubject: (subject: Subject) => void;
}

export function DroppableSubjectGroup({
  bucket,
  groups,
  isCollapsed,
  onToggleCollapsed,
  dragEnabled,
  canReorderGroups,
  isFirst,
  isLast,
  onMoveGroup,
  onCreateSubjectInGroup,
  onRenameGroup,
  onDeleteGroup,
  onEditSubject,
  onDeleteSubject,
  onToggleArchive,
  onMoveSubjectToGroup,
  onCreateGroupForSubject,
}: DroppableSubjectGroupProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `${GROUP_DROPPABLE_PREFIX}${bucket.group.id}`,
    data: { type: "group", groupId: bucket.group.id },
    disabled: !dragEnabled,
  });

  return (
    <section
      ref={setNodeRef}
      aria-label={`Grupo ${bucket.group.name}`}
      className={cn(
        "rounded-2xl border p-4 transition-colors sm:p-5",
        isOver
          ? "border-focus-strong/60 bg-focus-soft/25"
          : "border-border bg-surface-subtle/35",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          aria-expanded={!isCollapsed}
          onClick={() => onToggleCollapsed(bucket.group.id)}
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
          {canReorderGroups ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={isFirst}
                onClick={() => onMoveGroup(bucket.group.id, "up")}
                aria-label={`Mover grupo ${bucket.group.name} para cima`}
                title="Subir grupo"
              >
                <ArrowUp className="size-4" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={isLast}
                onClick={() => onMoveGroup(bucket.group.id, "down")}
                aria-label={`Mover grupo ${bucket.group.name} para baixo`}
                title="Descer grupo"
              >
                <ArrowDown className="size-4" aria-hidden="true" />
              </Button>
            </>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onCreateSubjectInGroup(bucket.group.id)}
            aria-label={`Adicionar matéria em ${bucket.group.name}`}
            title={`Adicionar matéria em ${bucket.group.name}`}
          >
            <Plus className="size-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onRenameGroup(bucket.group)}
            aria-label={`Renomear grupo ${bucket.group.name}`}
            title="Renomear grupo"
          >
            <Pencil className="size-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onDeleteGroup(bucket.group)}
            aria-label={`Desempacotar e excluir grupo ${bucket.group.name}`}
            title="Excluir grupo (as matérias são mantidas)"
            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {!isCollapsed ? (
        <SortableContext
          items={bucket.subjects.map((subject) => subject.id)}
          strategy={rectSortingStrategy}
        >
          {bucket.subjects.length === 0 ? (
            <div
              className={cn(
                "mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-5 text-sm text-muted-foreground transition-colors",
                isOver
                  ? "border-focus-strong/60 bg-card text-foreground"
                  : "border-border bg-card/60",
              )}
            >
              <span>
                {dragEnabled
                  ? "Arraste uma matéria para cá ou adicione uma nova."
                  : "Nenhuma matéria neste grupo ainda. Mova uma matéria existente ou adicione uma nova."}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onCreateSubjectInGroup(bucket.group.id)}
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Adicionar matéria
              </Button>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {bucket.subjects.map((subject) => (
                <SortableSubjectCard
                  key={subject.id}
                  subject={subject}
                  groups={groups}
                  dragDisabled={!dragEnabled}
                  onEdit={onEditSubject}
                  onDelete={onDeleteSubject}
                  onToggleArchive={onToggleArchive}
                  onMoveToGroup={onMoveSubjectToGroup}
                  onCreateGroupForSubject={onCreateGroupForSubject}
                />
              ))}
            </div>
          )}
        </SortableContext>
      ) : null}
    </section>
  );
}

interface DroppableUngroupedSectionProps {
  subjects: Subject[];
  groups: SubjectGroup[];
  showHeader: boolean;
  dragEnabled: boolean;
  isDraggingAny: boolean;
  onEditSubject: (subject: Subject) => void;
  onDeleteSubject: (subject: Subject) => void;
  onToggleArchive: (subject: Subject) => void;
  onMoveSubjectToGroup: (subject: Subject, groupId: string | null) => void;
  onCreateGroupForSubject: (subject: Subject) => void;
}

export function DroppableUngroupedSection({
  subjects,
  groups,
  showHeader,
  dragEnabled,
  isDraggingAny,
  onEditSubject,
  onDeleteSubject,
  onToggleArchive,
  onMoveSubjectToGroup,
  onCreateGroupForSubject,
}: DroppableUngroupedSectionProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: UNGROUPED_DROPPABLE_ID,
    data: { type: "group", groupId: null },
    disabled: !dragEnabled,
  });

  if (subjects.length === 0 && !(dragEnabled && isDraggingAny)) {
    return null;
  }

  return (
    <section
      ref={setNodeRef}
      aria-label="Matérias sem grupo"
      className={cn(
        "space-y-3 rounded-2xl transition-colors",
        showHeader && isOver && "bg-focus-soft/25 p-3 ring-1 ring-focus-strong/50",
      )}
    >
      {showHeader ? (
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <h2 className="font-heading text-base font-semibold text-muted-foreground">
            Sem grupo
          </h2>
          <span className="font-timer rounded-full bg-surface-subtle px-2 py-0.5 text-xs text-muted-foreground">
            {subjects.length}
          </span>
        </div>
      ) : null}

      <SortableContext
        items={subjects.map((subject) => subject.id)}
        strategy={rectSortingStrategy}
      >
        {subjects.length === 0 ? (
          <div className="flex items-center justify-center rounded-xl border border-dashed border-border bg-surface-subtle/40 px-4 py-6 text-center text-sm text-muted-foreground">
            Solte aqui para remover a matéria do grupo.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {subjects.map((subject) => (
              <SortableSubjectCard
                key={subject.id}
                subject={subject}
                groups={groups}
                dragDisabled={!dragEnabled}
                onEdit={onEditSubject}
                onDelete={onDeleteSubject}
                onToggleArchive={onToggleArchive}
                onMoveToGroup={onMoveSubjectToGroup}
                onCreateGroupForSubject={onCreateGroupForSubject}
              />
            ))}
          </div>
        )}
      </SortableContext>
    </section>
  );
}
