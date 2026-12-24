"use client";

import Link from "next/link";
import { Archive, ArchiveRestore, ArrowRight, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Subject } from "@/types/database";
import { formatWeeklyGoal } from "../domain/subject-helpers";
import { SubjectIcon } from "./subject-icon";

interface SubjectCardProps {
  subject: Subject;
  onEdit: (subject: Subject) => void;
  onToggleArchive: (subject: Subject) => void;
}

export function SubjectCard({
  subject,
  onEdit,
  onToggleArchive,
}: SubjectCardProps) {
  return (
    <Card
      className={cn(
        "relative flex flex-col overflow-hidden transition-shadow hover:shadow-md",
        subject.archived && "opacity-80",
      )}
    >
      <div
        className="h-1.5 w-full"
        style={{ backgroundColor: subject.color }}
        aria-hidden="true"
      />
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <SubjectIcon icon={subject.icon} color={subject.color} size="md" />
          <div className="min-w-0">
            <h3 className="truncate font-heading text-base font-semibold text-foreground">
              {subject.name}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {formatWeeklyGoal(subject.weekly_goal_minutes)}
            </p>
          </div>
        </div>
        {subject.archived ? <Badge variant="outline">Arquivada</Badge> : null}
      </CardHeader>

      <CardContent className="flex-1 pb-4">
        <p className="text-xs text-muted-foreground">
          O progresso semanal desta matéria aparecerá automaticamente no Dashboard após registrar sessões de foco.
        </p>
      </CardContent>

      <CardFooter className="justify-between gap-2 border-t border-border/70 bg-surface-subtle/40 px-5 py-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href={`/tarefas?materia=${subject.id}`}>
            Ver tarefas
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </Button>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onEdit(subject)}
            aria-label={`Editar ${subject.name}`}
            title="Editar"
          >
            <Pencil className="size-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onToggleArchive(subject)}
            aria-label={
              subject.archived
                ? `Restaurar ${subject.name}`
                : `Arquivar ${subject.name}`
            }
            title={subject.archived ? "Restaurar" : "Arquivar"}
          >
            {subject.archived ? (
              <ArchiveRestore className="size-4" aria-hidden="true" />
            ) : (
              <Archive className="size-4" aria-hidden="true" />
            )}
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
