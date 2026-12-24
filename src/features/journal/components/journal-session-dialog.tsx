"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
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
import { cn } from "@/lib/utils";
import type { StudySession, Subject, Task } from "@/types/database";
import { extractLocalDateAndTime } from "../domain/journal-rules";
import { journalSessionSchema, type JournalSessionInput } from "../schemas";

interface JournalSessionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  session: StudySession | null;
  subjects: Subject[];
  tasks: Task[];
  onSubmit: (values: JournalSessionInput) => Promise<void>;
}

const FOCUS_RATINGS = [
  { value: 1, label: "Muito baixo" },
  { value: 2, label: "Baixo" },
  { value: 3, label: "Bom" },
  { value: 4, label: "Alto" },
  { value: 5, label: "Excelente" },
] as const;

function getDefaultValues(
  session: StudySession | null,
  subjects: Subject[],
): JournalSessionInput {
  if (session) {
    const { dateKey, timeValue } = extractLocalDateAndTime(session.started_at);
    return {
      subjectId: session.subject_id,
      taskId: session.task_id ?? "",
      date: dateKey,
      startTime: timeValue,
      durationMinutes: Math.max(1, Math.round(session.duration_seconds / 60)),
      notes: session.notes ?? "",
      difficulties: session.difficulties ?? "",
      focusRating: session.focus_rating,
    };
  }

  const now = new Date();
  const { dateKey, timeValue } = extractLocalDateAndTime(now.toISOString());
  return {
    subjectId: subjects[0]?.id ?? "",
    taskId: "",
    date: dateKey,
    startTime: timeValue,
    durationMinutes: 25,
    notes: "",
    difficulties: "",
    focusRating: null,
  };
}

function SessionFormInner({
  session,
  subjects,
  tasks,
  onCancel,
  onSubmit,
}: {
  session: StudySession | null;
  subjects: Subject[];
  tasks: Task[];
  onCancel: () => void;
  onSubmit: (values: JournalSessionInput) => Promise<void>;
}) {
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<JournalSessionInput>({
    resolver: zodResolver(journalSessionSchema),
    defaultValues: getDefaultValues(session, subjects),
  });

  const selectedSubjectId = useWatch({ control, name: "subjectId" });
  const selectedRating = useWatch({ control, name: "focusRating" });
  const selectedTaskId = useWatch({ control, name: "taskId" });

  const subjectTasks = React.useMemo(
    () => tasks.filter((item) => item.subject_id === selectedSubjectId),
    [tasks, selectedSubjectId],
  );

  const handleValidSubmit = async (values: JournalSessionInput) => {
    setSubmitError(null);
    try {
      const normalizedTaskId =
        values.taskId && subjectTasks.some((t) => t.id === values.taskId)
          ? values.taskId
          : "";
      await onSubmit({
        ...values,
        taskId: normalizedTaskId,
      });
    } catch (err) {
      console.error("[journal-form]", err);
      setSubmitError(
        formatSupabaseError(
          err,
          "Não foi possível salvar a sessão. Tente novamente.",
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

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="journal-subject">Matéria</Label>
          <Select
            id="journal-subject"
            aria-invalid={Boolean(errors.subjectId)}
            {...register("subjectId", {
              onChange: () => {
                if (selectedTaskId) {
                  setValue("taskId", "");
                }
              },
            })}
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

        <div className="space-y-1.5">
          <Label htmlFor="journal-task">Tarefa (opcional)</Label>
          <Select id="journal-task" {...register("taskId")}>
            <option value="">Sem tarefa específica</option>
            {subjectTasks.map((task) => (
              <option key={task.id} value={task.id}>
                {task.title}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="journal-date">Data</Label>
          <Input
            id="journal-date"
            type="date"
            aria-invalid={Boolean(errors.date)}
            {...register("date")}
          />
          {errors.date ? (
            <p className="text-xs text-destructive">{errors.date.message}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="journal-start-time">Início</Label>
          <Input
            id="journal-start-time"
            type="time"
            aria-invalid={Boolean(errors.startTime)}
            {...register("startTime")}
          />
          {errors.startTime ? (
            <p className="text-xs text-destructive">{errors.startTime.message}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="journal-duration">Duração (min)</Label>
          <Input
            id="journal-duration"
            type="number"
            min={1}
            max={1440}
            step={1}
            inputMode="numeric"
            aria-invalid={Boolean(errors.durationMinutes)}
            {...register("durationMinutes", { valueAsNumber: true })}
          />
          {errors.durationMinutes ? (
            <p className="text-xs text-destructive">
              {errors.durationMinutes.message}
            </p>
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="journal-notes">O que estudei? (opcional)</Label>
        <Textarea
          id="journal-notes"
          placeholder="Resumo do conteúdo, exercícios feitos, capítulos lidos..."
          aria-invalid={Boolean(errors.notes)}
          {...register("notes")}
        />
        {errors.notes ? (
          <p className="text-xs text-destructive">{errors.notes.message}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="journal-difficulties">Dificuldades (opcional)</Label>
        <Textarea
          id="journal-difficulties"
          placeholder="Pontos que geraram dúvida ou precisam de revisão..."
          className="min-h-[72px]"
          aria-invalid={Boolean(errors.difficulties)}
          {...register("difficulties")}
        />
        {errors.difficulties ? (
          <p className="text-xs text-destructive">
            {errors.difficulties.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label>Nota de foco (opcional)</Label>
        <div
          role="radiogroup"
          aria-label="Nota de foco de 1 a 5"
          className="grid grid-cols-5 gap-2"
        >
          {FOCUS_RATINGS.map((option) => {
            const active = selectedRating === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={`${option.value} de 5 — ${option.label}`}
                title={option.label}
                onClick={() =>
                  setValue("focusRating", active ? null : option.value)
                }
                className={cn(
                  "font-timer flex h-10 cursor-pointer items-center justify-center rounded-xl border text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  active
                    ? "border-focus-strong bg-focus-button text-focus-foreground shadow-xs"
                    : "border-border bg-background text-foreground hover:bg-surface-subtle",
                )}
              >
                {option.value}
              </button>
            );
          })}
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
          ) : session ? (
            "Salvar alterações"
          ) : (
            "Registrar sessão"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function JournalSessionDialog({
  open,
  onOpenChange,
  session,
  subjects,
  tasks,
  onSubmit,
}: JournalSessionDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {session ? "Editar sessão de foco" : "Registrar sessão manual"}
          </DialogTitle>
          <DialogDescription>
            {session
              ? "Atualize horário, duração, anotações, dificuldades ou nota de foco."
              : "Lance um período de estudo concluído fora do timer para manter seu diário e métricas completos."}
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <SessionFormInner
            key={session?.id ?? "new-manual"}
            session={session}
            subjects={subjects}
            tasks={tasks}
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
