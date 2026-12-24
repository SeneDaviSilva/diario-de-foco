"use client";

import { formatTimerClock } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { TimerMode, TimerPhase, TimerStatus } from "../domain/types";

interface TimerRingProps {
  seconds: number;
  progressRatio: number;
  mode: TimerMode;
  phase: TimerPhase;
  status: TimerStatus;
  size?: "default" | "large";
}

const RING_RADIUS = 112;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function TimerRing({
  seconds,
  progressRatio,
  mode,
  phase,
  status,
  size = "default",
}: TimerRingProps) {
  const isBreak = mode === "pomodoro" && phase !== "focus";
  const clampedProgress = Math.min(1, Math.max(0, progressRatio));
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - clampedProgress);
  const strokeColor = isBreak ? "var(--break)" : "var(--focus)";

  const statusCaption =
    status === "running"
      ? isBreak
        ? "Em pausa"
        : "Em foco"
      : status === "paused"
        ? "Pausado"
        : mode === "stopwatch"
          ? "Pronto"
          : isBreak
            ? "Pausa pronta"
            : "Pronto para focar";

  return (
    <div
      className={cn(
        "relative flex items-center justify-center",
        size === "large" ? "size-72 sm:size-88" : "size-64 sm:size-72",
      )}
    >
      <svg
        viewBox="0 0 260 260"
        className="size-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="130"
          cy="130"
          r={RING_RADIUS}
          fill="none"
          stroke="var(--border)"
          strokeWidth="12"
        />
        <circle
          cx="130"
          cy="130"
          r={RING_RADIUS}
          fill="none"
          stroke={strokeColor}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={strokeDashoffset}
          className="transition-[stroke-dashoffset] duration-200 ease-linear"
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5">
        <span
          className={cn(
            "font-timer font-semibold tracking-tight text-foreground",
            size === "large" ? "text-6xl sm:text-7xl" : "text-5xl sm:text-6xl",
          )}
          aria-live="off"
        >
          {formatTimerClock(seconds)}
        </span>
        <span
          className={cn(
            "text-xs font-medium uppercase tracking-wider",
            status === "running"
              ? isBreak
                ? "text-break-strong"
                : "text-focus-strong"
              : "text-muted-foreground",
          )}
        >
          {statusCaption}
        </span>
      </div>
    </div>
  );
}
