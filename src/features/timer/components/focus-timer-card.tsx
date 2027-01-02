"use client";

import { Maximize2, Pause, Play, SkipForward, Square } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Subject, Task } from "@/types/database";
import { useTimerClock } from "../context/timer-provider";
import { getPhaseLabel } from "../domain/timer-engine";
import type { TimerMode, TimerPhase, TimerStatus } from "../domain/types";
import { TimerRing } from "./timer-ring";

interface FocusTimerCardProps {
  mode: TimerMode;
  phase: TimerPhase;
  status: TimerStatus;
  subjectId: string | null;
  taskId: string | null;
  completedFocusCycles: number;
  cyclesBeforeLongBreak: number;
  isIdle: boolean;
  isRunning: boolean;
  isPaused: boolean;
  loadingData: boolean;
  activeSubjects: Subject[];
  availableTasks: Task[];
  onModeSwitch: (mode: TimerMode) => void;
  onSelectSubject: (subjectId: string | null) => void;
  onSelectTask: (taskId: string | null) => void;
  onToggleStartPause: () => void;
  onStop: () => void;
  onSkip: () => void;
  onOpenFullscreen: () => void;
}

function FocusTimerRing({
  mode,
  phase,
  status,
}: {
  mode: TimerMode;
  phase: TimerPhase;
  status: TimerStatus;
}) {
  const clock = useTimerClock();
  return (
    <TimerRing
      seconds={clock.displaySeconds}
      progressRatio={clock.progressRatio}
      mode={mode}
      phase={phase}
      status={status}
    />
  );
}

export function FocusTimerCard({
  mode,
  phase,
  status,
  subjectId,
  taskId,
  completedFocusCycles,
  cyclesBeforeLongBreak,
  isIdle,
  isRunning,
  isPaused,
  loadingData,
  activeSubjects,
  availableTasks,
  onModeSwitch,
  onSelectSubject,
  onSelectTask,
  onToggleStartPause,
  onStop,
  onSkip,
  onOpenFullscreen,
}: FocusTimerCardProps) {
  const isBreak = mode === "pomodoro" && phase !== "focus";
  const phaseLabel = getPhaseLabel(mode, phase);
  const currentCycleNumber = Math.min(
    cyclesBeforeLongBreak,
    completedFocusCycles + 1,
  );
  const targetLocked = !isIdle;

  return (
    <Card className="paper-grid mx-auto max-w-2xl border-border">
      <CardContent className="flex flex-col items-center gap-7 px-5 py-8 sm:px-10 sm:py-10">
        {/* Alternador Pomodoro × Cronômetro livre */}
        <div
          role="group"
          aria-label="Modo do cronômetro"
          className="inline-flex rounded-full border border-border bg-surface-subtle p-1"
        >
          <button
            type="button"
            aria-pressed={mode === "pomodoro"}
            onClick={() => onModeSwitch("pomodoro")}
            className={cn(
              "cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              mode === "pomodoro"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
              !isIdle && "cursor-not-allowed opacity-70",
            )}
          >
            Pomodoro
          </button>
          <button
            type="button"
            aria-pressed={mode === "stopwatch"}
            onClick={() => onModeSwitch("stopwatch")}
            className={cn(
              "cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              mode === "stopwatch"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
              !isIdle && "cursor-not-allowed opacity-70",
            )}
          >
            Cronômetro livre
          </button>
        </div>

        {/* Indicador de fase e ciclo */}
        <Badge variant={isBreak ? "break" : "focus"}>
          {mode === "pomodoro"
            ? phase === "focus"
              ? `${phaseLabel} · Ciclo ${currentCycleNumber} de ${cyclesBeforeLongBreak}`
              : phaseLabel
            : "Cronômetro livre"}
        </Badge>

        {/* Anel SVG animado (isolado no TimerClockContext) */}
        <FocusTimerRing mode={mode} phase={phase} status={status} />

        {/* Seleção de matéria e tarefa */}
        <div className="grid w-full max-w-md gap-3 rounded-2xl border border-border bg-card/90 p-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="focus-subject" className="text-xs text-muted-foreground">
              Matéria
            </Label>
            <Select
              id="focus-subject"
              value={subjectId ?? ""}
              disabled={targetLocked || loadingData}
              onChange={(event) => onSelectSubject(event.target.value || null)}
            >
              {activeSubjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="focus-task" className="text-xs text-muted-foreground">
              Tarefa (opcional)
            </Label>
            <Select
              id="focus-task"
              value={taskId ?? ""}
              disabled={targetLocked || loadingData}
              onChange={(event) => onSelectTask(event.target.value || null)}
            >
              <option value="">Sem tarefa específica</option>
              {availableTasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.title}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {/* Controles principais */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onStop}
            disabled={isIdle}
            aria-label="Encerrar sessão"
            title="Encerrar sessão"
          >
            <Square className="size-4 fill-current" aria-hidden="true" />
          </Button>

          <Button
            type="button"
            variant={isBreak ? "break" : "focus"}
            size="lg"
            onClick={onToggleStartPause}
            className="min-w-44"
          >
            {isRunning ? (
              <>
                <Pause className="size-5" aria-hidden="true" />
                Pausar
              </>
            ) : (
              <>
                <Play className="size-5 fill-current" aria-hidden="true" />
                {isPaused
                  ? "Retomar"
                  : isBreak
                    ? "Iniciar pausa"
                    : "Iniciar foco"}
              </>
            )}
          </Button>

          {mode === "pomodoro" ? (
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={onSkip}
              aria-label="Pular fase"
              title="Pular fase"
            >
              <SkipForward className="size-4" aria-hidden="true" />
            </Button>
          ) : null}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onOpenFullscreen}
            aria-label="Abrir modo foco em tela cheia"
            title="Modo tela cheia"
          >
            <Maximize2 className="size-4" aria-hidden="true" />
          </Button>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          Pressione{" "}
          <kbd className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-foreground">
            Espaço
          </kbd>{" "}
          para iniciar ou pausar. Pausas não entram no tempo de estudo; sessões encerradas antes do fim contam a partir de 1 min.
        </p>
      </CardContent>
    </Card>
  );
}
