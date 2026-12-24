"use client";

import { ArrowRightLeft, MoreVertical, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Task, TaskStatus } from "@/types/database";
import { TASK_STATUS_LABELS, TASK_STATUS_ORDER } from "../constants";

interface TaskActionsMenuProps {
  task: Task;
  onEdit: (task: Task) => void;
  onMove: (task: Task, targetStatus: TaskStatus) => void;
  onDelete: (task: Task) => void;
}

export function TaskActionsMenu({
  task,
  onEdit,
  onMove,
  onDelete,
}: TaskActionsMenuProps) {
  const otherStatuses = TASK_STATUS_ORDER.filter(
    (status) => status !== task.status,
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Ações para ${task.title}`}
        >
          <MoreVertical className="size-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Mover para</DropdownMenuLabel>
        {otherStatuses.map((status) => (
          <DropdownMenuItem key={status} onSelect={() => onMove(task, status)}>
            <ArrowRightLeft className="text-muted-foreground" aria-hidden="true" />
            {TASK_STATUS_LABELS[status]}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => onEdit(task)}>
          <Pencil className="text-muted-foreground" aria-hidden="true" />
          Editar tarefa
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => onDelete(task)}
          className="text-destructive focus:bg-destructive/10 focus:text-destructive"
        >
          <Trash2 aria-hidden="true" />
          Excluir
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
