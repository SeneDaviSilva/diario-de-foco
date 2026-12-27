"use client";

import * as React from "react";
import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Check,
  ExternalLink,
  FolderInput,
  FolderPlus,
  GripVertical,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  buildObsidianOpenUri,
  getSubjectMocPaths,
} from "@/features/settings/domain/obsidian-sync-plan";
import {
  getSavedVaultName,
  subscribeObsidianVaultChange,
} from "@/features/settings/lib/obsidian-fs-sync";
import { cn } from "@/lib/utils";
import type { Subject, SubjectGroup } from "@/types/database";
import { formatWeeklyGoal } from "../domain/subject-helpers";
import { SubjectIcon } from "./subject-icon";

interface SubjectCardProps {
  subject: Subject;
  groups: SubjectGroup[];
  groupName?: string;
  onEdit: (subject: Subject) => void;
  onDelete: (subject: Subject) => void;
  onToggleArchive: (subject: Subject) => void;
  onMoveToGroup: (subject: Subject, groupId: string | null) => void;
  onCreateGroupForSubject?: (subject: Subject) => void;
  dragHandleProps?: React.HTMLAttributes<HTMLElement>;
  showDragHandle?: boolean;
  isDragging?: boolean;
  isOverlay?: boolean;
}

export function SubjectCard({
  subject,
  groups,
  groupName,
  onEdit,
  onDelete,
  onToggleArchive,
  onMoveToGroup,
  onCreateGroupForSubject,
  dragHandleProps,
  showDragHandle = false,
  isDragging = false,
  isOverlay = false,
}: SubjectCardProps) {
  const vaultName = React.useSyncExternalStore(
    subscribeObsidianVaultChange,
    getSavedVaultName,
    () => "Estudos_Vault",
  );
  const obsidianUri = buildObsidianOpenUri(
    vaultName,
    getSubjectMocPaths(subject.name).mocPath,
  );

  const draggable = showDragHandle || isOverlay;

  return (
    <Card
      className={cn(
        "relative flex h-full flex-col overflow-hidden transition-shadow hover:shadow-md",
        subject.archived && "opacity-80",
        isDragging && "opacity-40",
        isOverlay && "rotate-1 shadow-xl ring-2 ring-focus-strong/30",
      )}
    >
      <div
        className="h-1.5 w-full shrink-0"
        style={{ backgroundColor: subject.color }}
        aria-hidden="true"
      />

      <div
        className={cn(
          "flex flex-1 flex-col rounded-t-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
          draggable && "cursor-grab touch-none select-none active:cursor-grabbing",
        )}
        {...(showDragHandle && dragHandleProps ? dragHandleProps : {})}
        aria-label={
          showDragHandle
            ? `Arrastar ${subject.name} para reordenar ou mover de grupo`
            : undefined
        }
      >
        <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {draggable ? (
              <GripVertical
                className="-ml-1.5 size-4 shrink-0 text-muted-foreground/70"
                aria-hidden="true"
              />
            ) : null}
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
          <div className="flex shrink-0 flex-col items-end gap-1">
            {subject.archived ? <Badge variant="outline">Arquivada</Badge> : null}
            {subject.archived && groupName ? (
              <span className="text-[11px] text-muted-foreground">
                {groupName}
              </span>
            ) : null}
          </div>
        </CardHeader>

        <CardContent className="flex-1 pb-4">
          <p className="text-xs text-muted-foreground">
            O progresso semanal desta matéria aparece no Dashboard após registrar sessões de foco.
          </p>
        </CardContent>
      </div>

      <CardFooter className="justify-between gap-2 border-t border-border/70 bg-surface-subtle/40 px-5 py-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href={`/tarefas?materia=${subject.id}`}>
            Ver tarefas
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </Button>

        <div className="flex items-center gap-1">
          {!subject.archived ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Mover ${subject.name} para grupo`}
                  title="Mover para grupo"
                >
                  <FolderInput className="size-4" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Mover para grupo</DropdownMenuLabel>
                {groups.map((group) => {
                  const isCurrent = subject.group_id === group.id;
                  return (
                    <DropdownMenuItem
                      key={group.id}
                      onSelect={() => onMoveToGroup(subject, group.id)}
                    >
                      <Check
                        className={cn(
                          "size-4",
                          isCurrent ? "text-focus-strong" : "opacity-0",
                        )}
                        aria-hidden="true"
                      />
                      <span className="truncate">{group.name}</span>
                    </DropdownMenuItem>
                  );
                })}
                {subject.group_id ? (
                  <DropdownMenuItem
                    onSelect={() => onMoveToGroup(subject, null)}
                  >
                    <span className="size-4" aria-hidden="true" />
                    Sem grupo (soltar)
                  </DropdownMenuItem>
                ) : null}
                {onCreateGroupForSubject ? (
                  <>
                    {groups.length > 0 || subject.group_id ? (
                      <DropdownMenuSeparator />
                    ) : null}
                    <DropdownMenuItem
                      onSelect={() => onCreateGroupForSubject(subject)}
                    >
                      <FolderPlus
                        className="text-muted-foreground"
                        aria-hidden="true"
                      />
                      Novo grupo...
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}

          <Button
            asChild
            variant="ghost"
            size="icon-sm"
            aria-label={`Abrir ${subject.name} no Obsidian`}
            title="Abrir no Obsidian"
          >
            <a
              href={obsidianUri}
              onClick={() =>
                toast.info(`Abrindo "${subject.name}" no Obsidian...`, {
                  description:
                    "Se o Obsidian não abrir ou avisar que a nota não existe, sincronize o cofre primeiro.",
                })
              }
            >
              <ExternalLink className="size-4" aria-hidden="true" />
            </a>
          </Button>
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
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onDelete(subject)}
            aria-label={`Excluir ${subject.name}`}
            title="Excluir"
            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
