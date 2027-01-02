"use client";

import * as React from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { BookOpen, FolderPlus, Plus, SearchX } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import type { Subject, SubjectGroup } from "@/types/database";
import type { SubjectGroupBucket } from "../domain/subject-helpers";
import {
  DroppableSubjectGroup,
  DroppableUngroupedSection,
  GROUP_DROPPABLE_PREFIX,
  UNGROUPED_DROPPABLE_ID,
} from "./droppable-subject-group";
import { SubjectCard } from "./subject-card";

interface ActiveSubjectsBoardProps {
  activeSubjects: Subject[];
  groups: SubjectGroup[];
  visibleGrouped: SubjectGroupBucket[];
  ungrouped: Subject[];
  hasGroups: boolean;
  dragEnabled: boolean;
  canReorderGroups: boolean;
  collapsedGroupIds: Record<string, boolean>;
  onToggleGroupCollapsed: (groupId: string) => void;
  onMoveGroup: (groupId: string, direction: "up" | "down") => void;
  onMoveAndReorderSubject: (
    activeId: string,
    targetGroupId: string | null,
    overSubjectId: string | null,
  ) => void;
  onCreateSubject: (groupId?: string | null) => void;
  onCreateGroup: (preselectedSubjectIds?: string[]) => void;
  onRenameGroup: (group: SubjectGroup) => void;
  onDeleteGroup: (group: SubjectGroup) => void;
  onEditSubject: (subject: Subject) => void;
  onDeleteSubject: (subject: Subject) => void;
  onToggleArchive: (subject: Subject) => void;
  onMoveSubjectToGroup: (subject: Subject, groupId: string | null) => void;
  onClearFilters: () => void;
}

export function ActiveSubjectsBoard({
  activeSubjects,
  groups,
  visibleGrouped,
  ungrouped,
  hasGroups,
  dragEnabled,
  canReorderGroups,
  collapsedGroupIds,
  onToggleGroupCollapsed,
  onMoveGroup,
  onMoveAndReorderSubject,
  onCreateSubject,
  onCreateGroup,
  onRenameGroup,
  onDeleteGroup,
  onEditSubject,
  onDeleteSubject,
  onToggleArchive,
  onMoveSubjectToGroup,
  onClearFilters,
}: ActiveSubjectsBoardProps) {
  const [activeDragId, setActiveDragId] = React.useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const activeDragSubject = React.useMemo(
    () => activeSubjects.find((item) => item.id === activeDragId) ?? null,
    [activeSubjects, activeDragId],
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragId(null);

    if (!over || !dragEnabled) {
      return;
    }

    const activeId = String(active.id);
    const overId = String(over.id);

    if (activeId === overId) {
      return;
    }

    if (overId === UNGROUPED_DROPPABLE_ID) {
      onMoveAndReorderSubject(activeId, null, null);
      return;
    }

    if (overId.startsWith(GROUP_DROPPABLE_PREFIX)) {
      const targetGroupId = overId.slice(GROUP_DROPPABLE_PREFIX.length);
      onMoveAndReorderSubject(activeId, targetGroupId, null);
      return;
    }

    const overSubject = activeSubjects.find((item) => item.id === overId);
    if (!overSubject) {
      return;
    }

    onMoveAndReorderSubject(activeId, overSubject.group_id, overSubject.id);
  };

  if (activeSubjects.length === 0 && !hasGroups) {
    return (
      <EmptyState
        icon={BookOpen}
        title="Crie sua primeira matéria"
        description="Organize seus estudos por disciplina, idioma ou projeto — e crie grupos para empacotar matérias relacionadas."
        action={
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              variant="focus"
              onClick={() => onCreateSubject(null)}
            >
              <Plus className="size-4" aria-hidden="true" />
              Nova matéria
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => onCreateGroup()}
            >
              <FolderPlus className="size-4" aria-hidden="true" />
              Novo grupo
            </Button>
          </div>
        }
      />
    );
  }

  if (visibleGrouped.length === 0 && ungrouped.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title="Nenhuma matéria encontrada"
        description="Não encontramos matérias com os filtros atuais. Limpe os filtros para ver tudo novamente."
        action={
          <Button type="button" variant="outline" onClick={onClearFilters}>
            Limpar filtros
          </Button>
        }
      />
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveDragId(null)}
    >
      <div className="space-y-6">
        {visibleGrouped.map((bucket, index) => (
          <DroppableSubjectGroup
            key={bucket.group.id}
            bucket={bucket}
            groups={groups}
            isCollapsed={Boolean(collapsedGroupIds[bucket.group.id])}
            onToggleCollapsed={onToggleGroupCollapsed}
            dragEnabled={dragEnabled}
            canReorderGroups={canReorderGroups}
            isFirst={index === 0}
            isLast={index === visibleGrouped.length - 1}
            onMoveGroup={onMoveGroup}
            onCreateSubjectInGroup={onCreateSubject}
            onRenameGroup={onRenameGroup}
            onDeleteGroup={onDeleteGroup}
            onEditSubject={onEditSubject}
            onDeleteSubject={onDeleteSubject}
            onToggleArchive={onToggleArchive}
            onMoveSubjectToGroup={onMoveSubjectToGroup}
            onCreateGroupForSubject={(target) => onCreateGroup([target.id])}
          />
        ))}

        <DroppableUngroupedSection
          subjects={ungrouped}
          groups={groups}
          showHeader={hasGroups}
          dragEnabled={dragEnabled}
          isDraggingAny={activeDragId !== null}
          onEditSubject={onEditSubject}
          onDeleteSubject={onDeleteSubject}
          onToggleArchive={onToggleArchive}
          onMoveSubjectToGroup={onMoveSubjectToGroup}
          onCreateGroupForSubject={(target) => onCreateGroup([target.id])}
        />
      </div>

      <DragOverlay>
        {activeDragSubject ? (
          <SubjectCard
            subject={activeDragSubject}
            groups={groups}
            isOverlay
            onEdit={() => undefined}
            onDelete={() => undefined}
            onToggleArchive={() => undefined}
            onMoveToGroup={() => undefined}
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
