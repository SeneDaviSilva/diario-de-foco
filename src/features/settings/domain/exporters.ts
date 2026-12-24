import {
  extractLocalDateAndTime,
  getSessionTypeLabel,
} from "@/features/journal/domain/journal-rules";
import type {
  StudySession,
  Subject,
  Task,
  UserSettings,
} from "@/types/database";

export function escapeCsvField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildSessionsCsv(
  sessions: readonly StudySession[],
  subjectMap: Map<string, Subject>,
  taskMap: Map<string, Task>,
): string {
  const header = [
    "Data",
    "Início",
    "Fim",
    "Duração (min)",
    "Tipo",
    "Matéria",
    "Tarefa",
    "Nota de foco",
    "O que estudei",
    "Dificuldades",
  ];

  const rows = sessions.map((session) => {
    const start = extractLocalDateAndTime(session.started_at);
    const end = extractLocalDateAndTime(session.ended_at);
    const durationMinutes = Math.max(1, Math.round(session.duration_seconds / 60));
    const subjectName = subjectMap.get(session.subject_id)?.name ?? "";
    const taskTitle = session.task_id
      ? (taskMap.get(session.task_id)?.title ?? "")
      : "";

    return [
      start.dateKey,
      start.timeValue,
      end.timeValue,
      String(durationMinutes),
      getSessionTypeLabel(session.session_type),
      subjectName,
      taskTitle,
      session.focus_rating !== null ? String(session.focus_rating) : "",
      session.notes ?? "",
      session.difficulties ?? "",
    ]
      .map(escapeCsvField)
      .join(",");
  });

  // Prefixo UTF-8 BOM para abrir com acentuação correta no Excel Windows
  return `\uFEFF${[header.map(escapeCsvField).join(","), ...rows].join("\r\n")}`;
}

export interface BackupPayload {
  exportedAt: string;
  settings: UserSettings | null;
  subjects: Subject[];
  tasks: Task[];
  sessions: StudySession[];
}

export function buildBackupJson(payload: BackupPayload): string {
  return JSON.stringify(payload, null, 2);
}

export function triggerFileDownload(
  content: string,
  filename: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
