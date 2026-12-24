"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatSupabaseError } from "@/lib/supabase/errors";
import type { Subject, Task, TaskStatus } from "@/types/database";
import { TASK_STATUS_LABELS, TASK_STATUS_ORDER } from "../constants";
import { taskFormSchema, type TaskFormInput } from "../schemas";

interface TaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: Task | null;
  subjects: Subject[];
  defaultSubjectId?: string;
  defaultStatus?: TaskStatus;
  onSubmit: (values: TaskFormInput) => Promise<void>;
}

interface InnerFormProps {
  task: Task | null;
  subjects: Subject[];
  defaultSubjectId?: string;
  defaultStatus?: TaskStatus;
  onCancel: () => void;
  onSubmit: (values: TaskFormInput) => Promise<void>;
}

function TaskFormInner({
  task,
  subjects,
  defaultSubjectId,
  defaultStatus,
  onCancel,
  onSubmit,
}: InnerFormProps) {
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const initialSubjectId =
    task?.subject_id ??
    (defaultSubjectId && subjects.some((s) => s.id === defaultSubjectId)
      ? defaultSubjectId
      : (subjects[0]?.id ?? ""));

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormInput>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      subjectId: initialSubjectId,
      title: task?.title ?? "",
      description: task?.description ?? "",
      priority: task?.priority ?? "medium",
      status: task?.status ?? defaultStatus ?? "pending",
      dueDate: task?.due_date ?? "",
      estimatedPomodoros: task?.estimated_pomodoros ?? 2,
    },
  });

  const handleValidSubmit = async (values: TaskFormInput) => {
    setSubmitError(null);
    try {
      await onSubmit(values);
    } catch (err) {
      console.error("[task-form]", err);
      setSubmitError(
        formatSupabaseError(
          err,
          "Não foi possível salvar a tarefa. Tente novamente.",
        ),
      );
    }
  };

  return (
    <form onSubmit={handleSubmit(handleValidSubmit)} className="space-y-4" noValidate>
      {submitError ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {submitError}
        </p>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="task-title">Título</Label>
        <Input
          id="task-title"
          placeholder="Ex.: Resolver lista de derivadas"
          aria-invalid={Boolean(errors.title)}
          autoFocus
          {...register("title")}
        />
        {errors.title ? (
          <p className="text-xs text-destructive">{errors.title.message}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="task-subject">Matéria</Label>
        <Select
          id="task-subject"
          aria-invalid={Boolean(errors.subjectId)}
          {...register("subjectId")}
        >
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.name}
              {subject.archived ? " (arquivada)" : ""}
            </option>
          ))}
        </Select>
        {errors.subjectId ? (
          <p className="text-xs text-destructive">{errors.subjectId.message}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="task-description">Descrição (opcional)</Label>
        <Textarea
          id="task-description"
          placeholder="Capítulos, páginas, links ou critérios para concluir..."
          aria-invalid={Boolean(errors.description)}
          {...register("description")}
        />
        {errors.description ? (
          <p className="text-xs text-destructive">{errors.description.message}</p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="task-priority">Prioridade</Label>
          <Select id="task-priority" {...register("priority")}>
            <option value="low">Baixa</option>
            <option value="medium">Média</option>
            <option value="high">Alta</option>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="task-status">Status</Label>
          <Select id="task-status" {...register("status")}>
            {TASK_STATUS_ORDER.map((statusKey) => (
              <option key={statusKey} value={statusKey}>
                {TASK_STATUS_LABELS[statusKey]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="task-due-date">Prazo (opcional)</Label>
          <Input
            id="task-due-date"
            type="date"
            aria-invalid={Boolean(errors.dueDate)}
            {...register("dueDate")}
          />
          {errors.dueDate ? (
            <p className="text-xs text-destructive">{errors.dueDate.message}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="task-pomodoros">Pomodoros estimados</Label>
          <Input
            id="task-pomodoros"
            type="number"
            min={0}
            max={100}
            step={1}
            inputMode="numeric"
            aria-invalid={Boolean(errors.estimatedPomodoros)}
            {...register("estimatedPomodoros", { valueAsNumber: true })}
          />
          {errors.estimatedPomodoros ? (
            <p className="text-xs text-destructive">
              {errors.estimatedPomodoros.message}
            </p>
          ) : null}
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" variant="focus" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Salvando...
            </>
          ) : task ? (
            "Salvar alterações"
          ) : (
            "Criar tarefa"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function TaskFormDialog({
  open,
  onOpenChange,
  task,
  subjects,
  defaultSubjectId,
  defaultStatus,
  onSubmit,
}: TaskFormDialogProps) {
  const formKey = task
    ? task.id
    : `new-${defaultStatus ?? "pending"}-${defaultSubjectId ?? "first"}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{task ? "Editar tarefa" : "Nova tarefa"}</DialogTitle>
          <DialogDescription>
            Vincule a tarefa a uma matéria, defina prioridade, prazo e quantos pomodoros estima precisar.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <TaskFormInner
            key={formKey}
            task={task}
            subjects={subjects}
            defaultSubjectId={defaultSubjectId}
            defaultStatus={defaultStatus}
            onCancel={() => onOpenChange(false)}
            onSubmit={async (values) => {
              await onSubmit(values);
              onOpenChange(false);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
