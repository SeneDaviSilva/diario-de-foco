import { formatDuration } from "@/lib/utils";
import type { Subject } from "@/types/database";

export function hoursToMinutes(hours: number): number {
  if (!Number.isFinite(hours) || hours <= 0) {
    return 0;
  }
  return Math.round(hours * 60);
}

export function minutesToHours(minutes: number): number {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return 0;
  }
  return Number((minutes / 60).toFixed(2));
}

export function formatWeeklyGoal(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return "Sem meta semanal";
  }
  return `${formatDuration(minutes)} / semana`;
}

export function sortSubjects(subjects: readonly Subject[]): Subject[] {
  return [...subjects].sort((a, b) => {
    if (a.archived !== b.archived) {
      return a.archived ? 1 : -1;
    }
    return a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" });
  });
}
