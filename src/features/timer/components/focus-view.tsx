"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  Maximize2,
  Pause,
  Play,
  SlidersHorizontal,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { sortSubjects } from "@/features/subjects/domain/subject-helpers";
import { listSubjects } from "@/features/subjects/services/subjects-service";
import { listTasks } from "@/features/tasks/services/tasks-service";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";
import type { Subject, Task } from "@/types/database";
import { useTimer } from "../context/timer-provider";
import { getPhaseLabel } from "../domain/timer-engine";
import type { TimerMode } from "../domain/types";
import { FocusFullscreenOverlay } from "./focus-fullscreen-overlay";
import { PostFocusDialog } from "./post-focus-dialog";
import { TimerQuickSettingsDialog } from "./timer-quick-settings-dialog";
import { TimerRing } from "./timer-ring";

export function FocusView() {
  const searchParams = useSearchParams();
  const queryTaskId = searchParams.get("tarefa");
  const querySubjectId = searchParams.get("materia");
  const configured = isSupabaseConfigured();

  const timer = useTimer();
  const [subjects, setSubjects] = React.useState<Subject[]>([]);
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [loadingData, setLoadingData] = React.useState<boolean>(configured);
  const [fullscreenOpen, setFullscreenOpen] = React.useState(false);
  const [settingsOpen, setSettingsOpen] = React.useState(false);

  const appliedQueryRef = React.useRef<string | null>(null);

  // Carrega matérias e tarefas ativas
  React.useEffect(() => {
    if (!configured) {
      return;
    }

    let active = true;
    const supabase = createClient();

    Promise.all([listSubjects(supabase), listTasks(supabase)])
      .then(([subjectsData, tasksData]) => {
        if (!active) return;
        const sorted = sortSubjects(subjectsData);
        setSubjects(sorted);
        setTasks(tasksData);
        setLoadingData(false);
      })
      .catch(() => {
        if (!active) return;
        setLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [configured]);

  const activeSubjects = React.useMemo(
    () => subjects.filter((item) => !item.archived),
    [subjects],
  );

  // Aplica ?tarefa= / ?materia= vindos de "Estudar agora" quando o timer está idle
  React.useEffect(() => {
    if (loadingData || activeSubjects.length === 0) {
      return;
    }

    const querySignature = `${queryTaskId ?? ""}|${querySubjectId ?? ""}`;
    if (
      timer.isIdle &&
      (queryTaskId || querySubjectId) &&
      appliedQueryRef.current !== querySignature
    ) {
      appliedQueryRef.current = querySignature;
      const foundTask = queryTaskId
        ? tasks.find((item) => item.id === queryTaskId) ?? null
        : null;
      const resolvedSubjectId =
        foundTask?.subject_id ??
        (querySubjectId && activeSubjects.some((item) => item.id === querySubjectId)
          ? querySubjectId
          : activeSubjects[0].id);

      timer.setTarget(resolvedSubjectId, foundTask?.id ?? null);
      return;
    }

    // Se ainda não há matéria selecionada no timer, pré-seleciona a primeira ativa
    if (!timer.state.subjectId && activeSubjects[0]) {
      timer.setTarget(activeSubjects[0].id, null);
    }
  }, [
    loadingData,
    activeSubjects,
    tasks,
    queryTaskId,
    querySubjectId,
    timer,
  ]);

  // Atalho de teclado: Espaço inicia/pausa (ignora campos de formulário e modais abertos)
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) {
        return;
      }

      if (settingsOpen || Boolean(timer.pendingReflection)) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          tag === "BUTTON" ||
          tag === "A" ||
          target.isContentEditable
        ) {
          return;
        }
      }

      event.preventDefault();
      timer.toggleStartPause();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [settingsOpen, timer]);

  const currentSubject = React.useMemo(
    () => subjects.find((item) => item.id === timer.state.subjectId) ?? null,
    [subjects, timer.state.subjectId],
  );

  const availableTasks = React.useMemo(
    () =>
      tasks.filter(
        (item) =>
          item.subject_id === timer.state.subjectId &&
          (item.status !== "completed" || item.id === timer.state.taskId),
      ),
    [tasks, timer.state.subjectId, timer.state.taskId],
  );

  const currentTask = React.useMemo(
    () => tasks.find((item) => item.id === timer.state.taskId) ?? null,
    [tasks, timer.state.taskId],
  );

  const reflectionSubject = React.useMemo(
    () =>
      timer.pendingReflection
        ? subjects.find((item) => item.id === timer.pendingReflection?.subjectId)
        : undefined,
    [subjects, timer.pendingReflection],
  );

  const reflectionTask = React.useMemo(
    () =>
      timer.pendingReflection?.taskId
        ? tasks.find((item) => item.id === timer.pendingReflection?.taskId)
        : undefined,
    [tasks, timer.pendingReflection],
  );

  const isBreak =
    timer.state.mode === "pomodoro" && timer.state.phase !== "focus";
  const phaseLabel = getPhaseLabel(timer.state.mode, timer.state.phase);
  const currentCycleNumber = Math.min(
    timer.config.cyclesBeforeLongBreak,
    timer.state.completedFocusCycles + 1,
  );

  const openFullscreen = () => {
    setFullscreenOpen(true);
    if (
      typeof document !== "undefined" &&
      document.documentElement.requestFullscreen &&
      !document.fullscreenElement
    ) {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    }
  };

  const closeFullscreen = () => {
    setFullscreenOpen(false);
    if (typeof document !== "undefined" && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    }
  };

  const handleToggleSound = () => {
    void timer
      .updateConfig({
        ...timer.config,
        soundEnabled: !timer.config.soundEnabled,
      })
      .then(() => {
        toast.success(
          !timer.config.soundEnabled
            ? "Som ativado."
            : "Som silenciado.",
        );
      })
      .catch(() => {
        toast.error("Não foi possível salvar a preferência de som.");
      });
  };

  const handleModeSwitch = (mode: TimerMode) => {
    if (!timer.isIdle) {
      toast.info("Encerre a sessão atual antes de trocar o modo.");
      return;
    }
    timer.setMode(mode);
  };

  const targetLocked = !timer.isIdle;
  const noActiveSubjects = !loadingData && configured && activeSubjects.length === 0;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Foco"
        description="Ambiente calmo para seus blocos de Pomodoro e sessões no cronômetro livre."
        action={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={handleToggleSound}
              aria-label={
                timer.config.soundEnabled ? "Silenciar alerta sonoro" : "Ativar alerta sonoro"
              }
              title={
                timer.config.soundEnabled ? "Som ativado" : "Som silenciado"
              }
            >
              {timer.config.soundEnabled ? (
                <Volume2 className="size-4" aria-hidden="true" />
              ) : (
                <VolumeX className="size-4 text-muted-foreground" aria-hidden="true" />
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSettingsOpen(true)}
            >
              <SlidersHorizontal className="size-4" aria-hidden="true" />
              Ajustar tempos
            </Button>
          </div>
        }
      />

      {noActiveSubjects ? (
        <EmptyState
          icon={BookOpen}
          title="Crie uma matéria para começar a focar"
          description="Toda sessão de estudo fica vinculada a uma matéria para alimentar suas metas semanais e o diário."
          action={
            <Button asChild variant="focus">
              <Link href="/materias">Ir para matérias</Link>
            </Button>
          }
        />
      ) : (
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
                aria-pressed={timer.state.mode === "pomodoro"}
                onClick={() => handleModeSwitch("pomodoro")}
                className={cn(
                  "cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                  timer.state.mode === "pomodoro"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                  !timer.isIdle && "cursor-not-allowed opacity-70",
                )}
              >
                Pomodoro
              </button>
              <button
                type="button"
                aria-pressed={timer.state.mode === "stopwatch"}
                onClick={() => handleModeSwitch("stopwatch")}
                className={cn(
                  "cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                  timer.state.mode === "stopwatch"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                  !timer.isIdle && "cursor-not-allowed opacity-70",
                )}
              >
                Cronômetro livre
              </button>
            </div>

            {/* Indicador de fase e ciclo */}
            <Badge variant={isBreak ? "break" : "focus"}>
              {timer.state.mode === "pomodoro"
                ? timer.state.phase === "focus"
                  ? `${phaseLabel} · Ciclo ${currentCycleNumber} de ${timer.config.cyclesBeforeLongBreak}`
                  : phaseLabel
                : "Cronômetro livre"}
            </Badge>

            {/* Anel SVG animado */}
            <TimerRing
              seconds={timer.displaySeconds}
              progressRatio={timer.progressRatio}
              mode={timer.state.mode}
              phase={timer.state.phase}
              status={timer.state.status}
            />

            {/* Seleção de matéria e tarefa */}
            <div className="grid w-full max-w-md gap-3 rounded-2xl border border-border bg-card/90 p-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="focus-subject" className="text-xs text-muted-foreground">
                  Matéria
                </Label>
                <Select
                  id="focus-subject"
                  value={timer.state.subjectId ?? ""}
                  disabled={targetLocked || loadingData}
                  onChange={(event) => {
                    const nextSubjectId = event.target.value || null;
                    timer.setTarget(nextSubjectId, null);
                  }}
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
                  value={timer.state.taskId ?? ""}
                  disabled={targetLocked || loadingData}
                  onChange={(event) => {
                    const nextTaskId = event.target.value || null;
                    timer.setTarget(timer.state.subjectId, nextTaskId);
                  }}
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
                onClick={timer.stop}
                disabled={timer.isIdle}
                aria-label="Encerrar sessão"
                title="Encerrar sessão"
              >
                <Square className="size-4 fill-current" aria-hidden="true" />
              </Button>

              <Button
                type="button"
                variant={isBreak ? "break" : "focus"}
                size="lg"
                onClick={timer.toggleStartPause}
                className="min-w-44"
              >
                {timer.isRunning ? (
                  <>
                    <Pause className="size-5" aria-hidden="true" />
                    Pausar
                  </>
                ) : (
                  <>
                    <Play className="size-5 fill-current" aria-hidden="true" />
                    {timer.isPaused
                      ? "Retomar"
                      : isBreak
                        ? "Iniciar pausa"
                        : "Iniciar foco"}
                  </>
                )}
              </Button>

              {timer.state.mode === "pomodoro" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={timer.skip}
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
                onClick={openFullscreen}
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
      )}

      <FocusFullscreenOverlay
        open={fullscreenOpen}
        onClose={closeFullscreen}
        displaySeconds={timer.displaySeconds}
        progressRatio={timer.progressRatio}
        mode={timer.state.mode}
        phase={timer.state.phase}
        status={timer.state.status}
        subjectName={currentSubject?.name}
        subjectColor={currentSubject?.color}
        taskTitle={currentTask?.title}
        onToggleStartPause={timer.toggleStartPause}
        onStop={timer.stop}
      />

      <PostFocusDialog
        target={timer.pendingReflection}
        subjectName={reflectionSubject?.name}
        taskTitle={reflectionTask?.title}
        onSkip={timer.clearPendingReflection}
        onSave={timer.saveReflection}
      />

      <TimerQuickSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        config={timer.config}
        onSave={timer.updateConfig}
      />
    </div>
  );
}
