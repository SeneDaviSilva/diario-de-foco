"use client";

import type * as React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Subject, SubjectGroup } from "@/types/database";
import { SubjectCard } from "./subject-card";

interface SortableSubjectCardProps {
  subject: Subject;
  groups: SubjectGroup[];
  groupName?: string;
  dragDisabled: boolean;
  onEdit: (subject: Subject) => void;
  onDelete: (subject: Subject) => void;
  onToggleArchive: (subject: Subject) => void;
  onMoveToGroup: (subject: Subject, groupId: string | null) => void;
  onCreateGroupForSubject?: (subject: Subject) => void;
}

export function SortableSubjectCard({
  subject,
  groups,
  groupName,
  dragDisabled,
  onEdit,
  onDelete,
  onToggleArchive,
  onMoveToGroup,
  onCreateGroupForSubject,
}: SortableSubjectCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: subject.id,
    disabled: dragDisabled,
    data: {
      type: "subject",
      groupId: subject.group_id,
    },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const dragHandleProps = dragDisabled
    ? undefined
    : ({ ...attributes, ...listeners } as React.HTMLAttributes<HTMLElement>);

  return (
    <div ref={setNodeRef} style={style} className="h-full">
      <SubjectCard
        subject={subject}
        groups={groups}
        groupName={groupName}
        showDragHandle={!dragDisabled}
        dragHandleProps={dragHandleProps}
        isDragging={isDragging}
        onEdit={onEdit}
        onDelete={onDelete}
        onToggleArchive={onToggleArchive}
        onMoveToGroup={onMoveToGroup}
        onCreateGroupForSubject={onCreateGroupForSubject}
      />
    </div>
  );
}
