"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, SlidersHorizontal, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { sortSubjects } from "@/features/subjects/domain/subject-helpers";
import { listSubjects } from "@/features/subjects/services/subjects-service";
import { listTasks } from "@/features/tasks/services/tasks-service";
import { queryKeys } from "@/lib/query/query-keys";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Task } from "@/types/database";
import { useTimer } from "../context/timer-provider";
import type { TimerMode } from "../domain/types";
import { useFocusShortcuts } from "../hooks/use-focus-shortcuts";
import { FocusFullscreenOverlay } from "./focus-fullscreen-overlay";
import { FocusTimerCard } from "./focus-timer-card";
import { PostFocusDialog } from "./post-focus-dialog";
import { TimerQuickSettingsDialog } from "./timer-quick-settings-dialog";

const EMPTY_TASKS: Task[] = [];

export function FocusView() {
  const searchParams = useSearchParams();
  const queryTaskId = searchParams.get("tarefa");
  const querySubjectId = searchParams.get("materia");
  const configured = isSupabaseConfigured();

  const timer = useTimer();
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const appliedQueryRef = React.useRef<string | null>(null);

  const { fullscreenOpen, openFullscreen, closeFullscreen } = useFocusShortcuts(
    {
      disabled: settingsOpen || Boolean(timer.pendingReflection),
      onToggleStartPause: timer.toggleStartPause,
    },
  );

  const subjectsQuery = useQuery({
    queryKey: queryKeys.subjects.all,
    queryFn: () => listSubjects(createClient()),
    enabled: configured,
  });

  const tasksQuery = useQuery({
    queryKey: queryKeys.tasks.all,
    queryFn: () => listTasks(createClient()),
    enabled: configured,
  });

  const subjects = React.useMemo(
    () => sortSubjects(subjectsQuery.data ?? []),
    [subjectsQuery.data],
  );
  const tasks = tasksQuery.data ?? EMPTY_TASKS;
  const loadingData =
    configured && (subjectsQuery.isPending || tasksQuery.isPending);

  const activeSubjects = React.useMemo(
    () => subjects.filter((item) => !item.archived),
    [subjects],
  );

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
        (querySubjectId &&
        activeSubjects.some((item) => item.id === querySubjectId)
          ? querySubjectId
          : activeSubjects[0].id);

      timer.setTarget(resolvedSubjectId, foundTask?.id ?? null);
      return;
    }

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
        ? subjects.find(
            (item) => item.id === timer.pendingReflection?.subjectId,
          )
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

  const handleToggleSound = () => {
    void timer
      .updateConfig({
        ...timer.config,
        soundEnabled: !timer.config.soundEnabled,
      })
      .then(() => {
        toast.success(
          !timer.config.soundEnabled ? "Som ativado." : "Som silenciado.",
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

  const noActiveSubjects =
    !loadingData && configured && activeSubjects.length === 0;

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
                timer.config.soundEnabled
                  ? "Silenciar alerta sonoro"
                  : "Ativar alerta sonoro"
              }
              title={
                timer.config.soundEnabled ? "Som ativado" : "Som silenciado"
              }
            >
              {timer.config.soundEnabled ? (
                <Volume2 className="size-4" aria-hidden="true" />
              ) : (
                <VolumeX
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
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
        <FocusTimerCard
          mode={timer.state.mode}
          phase={timer.state.phase}
          status={timer.state.status}
          subjectId={timer.state.subjectId}
          taskId={timer.state.taskId}
          completedFocusCycles={timer.state.completedFocusCycles}
          cyclesBeforeLongBreak={timer.config.cyclesBeforeLongBreak}
          isIdle={timer.isIdle}
          isRunning={timer.isRunning}
          isPaused={timer.isPaused}
          loadingData={loadingData}
          activeSubjects={activeSubjects}
          availableTasks={availableTasks}
          onModeSwitch={handleModeSwitch}
          onSelectSubject={(nextSubjectId) =>
            timer.setTarget(nextSubjectId, null)
          }
          onSelectTask={(nextTaskId) =>
            timer.setTarget(timer.state.subjectId, nextTaskId)
          }
          onToggleStartPause={timer.toggleStartPause}
          onStop={timer.stop}
          onSkip={timer.skip}
          onOpenFullscreen={openFullscreen}
        />
      )}

      <FocusFullscreenOverlay
        open={fullscreenOpen}
        onClose={closeFullscreen}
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
