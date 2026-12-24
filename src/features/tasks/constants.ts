import type { TaskPriority, TaskStatus } from "@/types/database";

export const TASK_STATUS_ORDER: readonly TaskStatus[] = [
  "pending",
  "in_progress",
  "completed",
] as const;

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  pending: "Pendente",
  in_progress: "Em andamento",
  completed: "Concluído",
};

export const TASK_PRIORITY_META: Record<
  TaskPriority,
  { label: string; badgeClassName: string; dotClassName: string }
> = {
  low: {
    label: "Baixa",
    badgeClassName:
      "border-border bg-surface-subtle text-muted-foreground",
    dotClassName: "bg-muted-foreground",
  },
  medium: {
    label: "Média",
    badgeClassName:
      "border-amber-600/25 bg-amber-500/10 text-amber-800 dark:text-amber-300",
    dotClassName: "bg-amber-500",
  },
  high: {
    label: "Alta",
    badgeClassName:
      "border-focus-strong/30 bg-focus-soft text-focus-strong",
    dotClassName: "bg-focus-strong",
  },
};

export const DUE_FILTER_OPTIONS = [
  { value: "all", label: "Qualquer prazo" },
  { value: "overdue", label: "Atrasadas" },
  { value: "today", label: "Vencem hoje" },
  { value: "week", label: "Esta semana" },
  { value: "no_due_date", label: "Sem prazo" },
] as const;
