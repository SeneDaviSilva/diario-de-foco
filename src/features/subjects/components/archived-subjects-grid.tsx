"use client";

import { Archive, SearchX } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import type { Subject, SubjectGroup } from "@/types/database";
import { SubjectCard } from "./subject-card";

interface ArchivedSubjectsGridProps {
  totalArchivedCount: number;
  subjects: Subject[];
  groups: SubjectGroup[];
  groupNameMap: Map<string, string>;
  onEdit: (subject: Subject) => void;
  onDelete: (subject: Subject) => void;
  onToggleArchive: (subject: Subject) => void;
  onMoveToGroup: (subject: Subject, groupId: string | null) => void;
  onClearFilters: () => void;
}

export function ArchivedSubjectsGrid({
  totalArchivedCount,
  subjects,
  groups,
  groupNameMap,
  onEdit,
  onDelete,
  onToggleArchive,
  onMoveToGroup,
  onClearFilters,
}: ArchivedSubjectsGridProps) {
  if (totalArchivedCount === 0) {
    return (
      <EmptyState
        icon={Archive}
        title="Nenhuma matéria arquivada"
        description="Quando concluir um curso ou disciplina, arquive a matéria para limpar sua visão sem perder o histórico de estudos."
      />
    );
  }

  if (subjects.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title="Nenhuma matéria arquivada encontrada"
        description="Ajuste a busca ou o filtro de grupo para ver suas matérias arquivadas."
        action={
          <Button type="button" variant="outline" onClick={onClearFilters}>
            Limpar filtros
          </Button>
        }
      />
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {subjects.map((subject) => (
        <SubjectCard
          key={subject.id}
          subject={subject}
          groups={groups}
          groupName={
            subject.group_id ? groupNameMap.get(subject.group_id) : undefined
          }
          onEdit={onEdit}
          onDelete={onDelete}
          onToggleArchive={onToggleArchive}
          onMoveToGroup={onMoveToGroup}
        />
      ))}
    </div>
  );
}
