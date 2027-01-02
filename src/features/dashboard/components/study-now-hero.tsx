"use client";

import Link from "next/link";
import { Play, Sparkles, Timer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  useOptionalTimer,
  useOptionalTimerClock,
} from "@/features/timer/context/timer-provider";
import { getPhaseLabel } from "@/features/timer/domain/timer-engine";
import { formatTimerClock } from "@/lib/utils";
import type { Subject, Task } from "@/types/database";

interface StudyNowHeroProps {
  subjects: Subject[];
  tasks: Task[];
  latestSubjectId: string | null;
}

function ActiveTimerClockDisplay() {
  const clock = useOptionalTimerClock();
  return (
    <p className="font-timer text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
      {formatTimerClock(clock?.displaySeconds ?? 0)}
    </p>
  );
}

export function StudyNowHero({
  subjects,
  tasks,
  latestSubjectId,
}: StudyNowHeroProps) {
  const timer = useOptionalTimer();
  const subjectMap = new Map(subjects.map((item) => [item.id, item]));
  const taskMap = new Map(tasks.map((item) => [item.id, item]));

  const hasActiveTimer = Boolean(timer && !timer.isIdle);

  if (hasActiveTimer && timer) {
    const isBreak =
      timer.state.mode === "pomodoro" && timer.state.phase !== "focus";
    const phaseLabel = getPhaseLabel(timer.state.mode, timer.state.phase);
    const activeSubject = timer.state.subjectId
      ? subjectMap.get(timer.state.subjectId)
      : undefined;
    const activeTask = timer.state.taskId
      ? taskMap.get(timer.state.taskId)
      : undefined;

    return (
      <Card className="paper-grid border-border bg-card">
        <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="space-y-3">
            <Badge variant={isBreak ? "break" : "focus"}>
              <Timer className="size-3.5" aria-hidden="true" />
              {timer.isRunning ? `${phaseLabel} em andamento` : `${phaseLabel} pausado`}
            </Badge>

            <div className="space-y-1">
              <ActiveTimerClockDisplay />
              <p className="text-sm text-muted-foreground">
                {activeSubject ? activeSubject.name : "Estudo ativo"}
                {activeTask ? ` · ${activeTask.title}` : ""}
              </p>
            </div>
          </div>

          <Button
            asChild
            variant={isBreak ? "break" : "focus"}
            size="lg"
            className="sm:min-w-[220px]"
          >
            <Link href="/foco">
              <Play className="size-5 fill-current" aria-hidden="true" />
              Voltar ao foco
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Sugere a primeira tarefa em andamento, senão a última matéria estudada
  const inProgressTask = tasks.find((task) => task.status === "in_progress");
  const suggestedSubject = inProgressTask
    ? subjectMap.get(inProgressTask.subject_id)
    : latestSubjectId
      ? subjectMap.get(latestSubjectId)
      : subjects.find((s) => !s.archived);

  const focusHref = inProgressTask
    ? `/foco?tarefa=${inProgressTask.id}&materia=${inProgressTask.subject_id}`
    : suggestedSubject
      ? `/foco?materia=${suggestedSubject.id}`
      : "/foco";

  return (
    <Card className="paper-grid relative overflow-hidden border-border bg-card">
      <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="space-y-3">
          <Badge variant="focus">
            <Sparkles className="size-3.5" aria-hidden="true" />
            {inProgressTask ? "Retomar tarefa" : "Estudando agora"}
          </Badge>

          <div className="space-y-1.5">
            <h2 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {inProgressTask
                ? inProgressTask.title
                : suggestedSubject
                  ? `Pronto para focar em ${suggestedSubject.name}?`
                  : "Pronto para o seu primeiro bloco de foco?"}
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              {suggestedSubject ? (
                <>
                  Matéria sugerida:{" "}
                  <strong className="font-medium text-foreground">
                    {suggestedSubject.name}
                  </strong>
                  . Um clique para abrir o timer já preparado.
                </>
              ) : (
                "Crie sua primeira matéria ou abra o Pomodoro diretamente para começar a acompanhar seu progresso."
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:min-w-[220px]">
          <Button asChild variant="focus" size="lg" className="w-full">
            <Link href={focusHref}>
              <Play className="size-5 fill-current" aria-hidden="true" />
              Começar a focar
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link href={suggestedSubject ? "/tarefas" : "/materias"}>
              {suggestedSubject ? "Escolher outra tarefa" : "Organizar matérias"}
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
