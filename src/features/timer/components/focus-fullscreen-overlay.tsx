"use client";

import * as React from "react";
import { Minimize2, Pause, Play, Square } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useTimerClock } from "../context/timer-provider";
import { getPhaseLabel } from "../domain/timer-engine";
import type { TimerMode, TimerPhase, TimerStatus } from "../domain/types";
import { TimerRing } from "./timer-ring";

interface FocusFullscreenOverlayProps {
  open: boolean;
  onClose: () => void;
  mode: TimerMode;
  phase: TimerPhase;
  status: TimerStatus;
  subjectName?: string;
  subjectColor?: string;
  taskTitle?: string;
  onToggleStartPause: () => void;
  onStop: () => void;
}

function FullscreenTimerRing({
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
      size="large"
    />
  );
}

export function FocusFullscreenOverlay({
  open,
  onClose,
  mode,
  phase,
  status,
  subjectName,
  subjectColor,
  taskTitle,
  onToggleStartPause,
  onStop,
}: FocusFullscreenOverlayProps) {
  React.useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const isBreak = mode === "pomodoro" && phase !== "focus";
  const phaseLabel = getPhaseLabel(mode, phase);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Modo foco em tela cheia"
      className="paper-grid fixed inset-0 z-50 flex flex-col items-center justify-between bg-background p-6 sm:p-10"
    >
      <div className="flex w-full max-w-4xl items-center justify-between">
        <Badge variant={isBreak ? "break" : "focus"}>{phaseLabel}</Badge>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onClose}
        >
          <Minimize2 className="size-4" aria-hidden="true" />
          Sair da tela cheia
        </Button>
      </div>

      <div className="flex flex-col items-center gap-6">
        <FullscreenTimerRing mode={mode} phase={phase} status={status} />

        {(subjectName || taskTitle) ? (
          <div className="text-center">
            {subjectName ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground">
                {subjectColor ? (
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: subjectColor }}
                    aria-hidden="true"
                  />
                ) : null}
                {subjectName}
              </span>
            ) : null}
            {taskTitle ? (
              <p className="mt-2 font-heading text-lg font-semibold text-foreground sm:text-xl">
                {taskTitle}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="flex items-center gap-3 pt-2">
          <Button
            type="button"
            variant={isBreak ? "break" : "focus"}
            size="lg"
            onClick={onToggleStartPause}
            className="min-w-44"
          >
            {status === "running" ? (
              <>
                <Pause className="size-5" aria-hidden="true" />
                Pausar
              </>
            ) : (
              <>
                <Play className="size-5 fill-current" aria-hidden="true" />
                {status === "paused" ? "Retomar" : "Iniciar"}
              </>
            )}
          </Button>
          {status !== "idle" ? (
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={onStop}
              aria-label="Encerrar sessão"
            >
              <Square className="size-4 fill-current" aria-hidden="true" />
              Encerrar
            </Button>
          ) : null}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Pressione{" "}
        <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] text-foreground">
          Espaço
        </kbd>{" "}
        para iniciar/pausar ou{" "}
        <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] text-foreground">
          Esc
        </kbd>{" "}
        para sair.
      </p>
    </div>
  );
}
