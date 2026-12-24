"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn, formatTimerClock } from "@/lib/utils";
import { useOptionalTimer } from "../context/timer-provider";
import { getPhaseLabel } from "../domain/timer-engine";

interface ActiveTimerPillProps {
  compact?: boolean;
}

export function ActiveTimerPill({ compact = false }: ActiveTimerPillProps) {
  const pathname = usePathname();
  const timer = useOptionalTimer();

  if (!timer || timer.isIdle || pathname === "/foco") {
    return null;
  }

  const isBreak =
    timer.state.mode === "pomodoro" && timer.state.phase !== "focus";
  const label = getPhaseLabel(timer.state.mode, timer.state.phase);
  const clock = formatTimerClock(timer.displaySeconds);

  return (
    <Link
      href="/foco"
      aria-label={`Voltar ao timer (${label}, ${clock})`}
      className={cn(
        "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
        isBreak
          ? "border-break-strong/30 bg-break-soft text-break-strong hover:bg-break-soft/80"
          : "border-focus-strong/30 bg-focus-soft text-focus-strong hover:bg-focus-soft/80",
        compact ? "px-2.5 py-1" : "w-full justify-between rounded-xl px-3 py-2",
      )}
    >
      <span className="flex items-center gap-2">
        <span
          className={cn(
            "size-2 rounded-full",
            isBreak ? "bg-break-strong" : "bg-focus-strong",
            timer.isRunning && "animate-pulse",
          )}
          aria-hidden="true"
        />
        {compact ? null : <span>{label}</span>}
      </span>
      <span className="font-timer">{clock}</span>
    </Link>
  );
}
