import {
  formatSessionTimeRange,
  getSessionTypeLabel,
} from "@/features/journal/domain/journal-rules";
import { getLocalDateKey } from "@/lib/date";
import { formatDuration } from "@/lib/utils";
import type { StudySession, Subject, Task } from "@/types/database";

function toMocFileName(subjectName: string): string {
  const cleaned = subjectName
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, "_");
  return `_${cleaned || "Materia"}_MOC`;
}

function escapeYamlString(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function calculateAverageRating(sessions: readonly StudySession[]): number | null {
  const rated = sessions.filter((item) => item.focus_rating !== null);
  if (rated.length === 0) {
    return null;
  }
  const sum = rated.reduce((acc, item) => acc + (item.focus_rating ?? 0), 0);
  return Number((sum / rated.length).toFixed(1));
}

function formatSessionSection(
  session: StudySession,
  subjectMap: Map<string, Subject>,
  taskMap: Map<string, Task>,
): string {
  const subjectName = subjectMap.get(session.subject_id)?.name ?? "Matéria";
  const taskTitle = session.task_id
    ? (taskMap.get(session.task_id)?.title ?? null)
    : null;
  const durationMinutes = Math.max(1, Math.round(session.duration_seconds / 60));
  const timeRange = formatSessionTimeRange(session.started_at, session.ended_at);
  const typeLabel = getSessionTypeLabel(session.session_type);

  const lines = [
    `### ${timeRange} · ${subjectName} (${formatDuration(durationMinutes)} · ${typeLabel})`,
  ];

  if (taskTitle) {
    lines.push(`- **Tarefa:** ${taskTitle}`);
  }
  if (session.focus_rating !== null) {
    lines.push(`- **Nota de foco:** ${session.focus_rating}/5`);
  }
  if (session.notes?.trim()) {
    lines.push(`- **O que estudei:** ${session.notes.trim().replace(/\r?\n/g, "\n  ")}`);
  }
  if (session.difficulties?.trim()) {
    lines.push(
      `- **Dificuldades:** ${session.difficulties.trim().replace(/\r?\n/g, "\n  ")}`,
    );
  }

  return lines.join("\n");
}

export interface BuildObsidianDayNoteParams {
  dateKey: string;
  sessions: readonly StudySession[];
  subjectMap: Map<string, Subject>;
  taskMap: Map<string, Task>;
}

export function buildObsidianDayNote({
  dateKey,
  sessions,
  subjectMap,
  taskMap,
}: BuildObsidianDayNoteParams): string {
  const sorted = [...sessions].sort((a, b) =>
    a.started_at.localeCompare(b.started_at),
  );
  const totalSeconds = sorted.reduce(
    (sum, item) => sum + item.duration_seconds,
    0,
  );
  const totalMinutes = Math.round(totalSeconds / 60);
  const avgRating = calculateAverageRating(sorted);

  const uniqueSubjectNames = Array.from(
    new Set(
      sorted.map((item) => subjectMap.get(item.subject_id)?.name ?? "Matéria"),
    ),
  );

  const yamlLines = [
    "---",
    "tipo: diario-estudo",
    `data: ${dateKey}`,
    `minutos_foco: ${totalMinutes}`,
    `sessoes: ${sorted.length}`,
    ...(avgRating !== null ? [`nota_foco: ${avgRating}`] : []),
    uniqueSubjectNames.length > 0 ? "materias:" : "materias: []",
    ...uniqueSubjectNames.map((name) => `  - ${escapeYamlString(name)}`),
    "tags:",
    "  - diario-estudo",
    "---",
  ];

  const mocLinks = uniqueSubjectNames
    .map((name) => `[[${toMocFileName(name)}|${name}]]`)
    .join(", ");

  const summaryParts = [
    `**Tempo focado:** ${formatDuration(totalMinutes)}`,
    `**Sessões:** ${sorted.length}`,
    ...(avgRating !== null ? [`**Média de foco:** ${avgRating}/5`] : []),
  ];

  const bodyLines = [
    "",
    `# Diário de Estudo — ${dateKey}`,
    "",
    "> [!summary] Resumo do dia",
    `> ${summaryParts.join(" · ")}`,
    ...(mocLinks ? [`> **Matérias:** ${mocLinks}`] : []),
    "",
    "## Sessões",
    "",
    sorted
      .map((session) => formatSessionSection(session, subjectMap, taskMap))
      .join("\n\n"),
    "",
  ];

  return [...yamlLines, ...bodyLines].join("\n");
}

export interface BuildObsidianAllDaysParams {
  sessions: readonly StudySession[];
  subjectMap: Map<string, Subject>;
  taskMap: Map<string, Task>;
  exportedAt: string;
}

export function buildObsidianAllDaysMarkdown({
  sessions,
  subjectMap,
  taskMap,
  exportedAt,
}: BuildObsidianAllDaysParams): string {
  const byDay = new Map<string, StudySession[]>();

  for (const session of sessions) {
    const key = getLocalDateKey(new Date(session.started_at));
    const list = byDay.get(key);
    if (list) {
      list.push(session);
    } else {
      byDay.set(key, [session]);
    }
  }

  const sortedDays = Array.from(byDay.keys()).sort((a, b) =>
    b.localeCompare(a),
  );
  const totalMinutes = Math.round(
    sessions.reduce((sum, item) => sum + item.duration_seconds, 0) / 60,
  );
  const avgRating = calculateAverageRating(sessions);
  const uniqueSubjectNames = Array.from(
    new Set(
      sessions.map((item) => subjectMap.get(item.subject_id)?.name ?? "Matéria"),
    ),
  );

  const exportDateKey = exportedAt.slice(0, 10);

  const frontmatter = [
    "---",
    "tipo: diario-estudo",
    `data: ${exportDateKey}`,
    `minutos_foco: ${totalMinutes}`,
    `sessoes: ${sessions.length}`,
    ...(avgRating !== null ? [`nota_foco: ${avgRating}`] : []),
    uniqueSubjectNames.length > 0 ? "materias:" : "materias: []",
    ...uniqueSubjectNames.map((name) => `  - ${escapeYamlString(name)}`),
    "tags:",
    "  - diario-estudo",
    "  - exportacao",
    "---",
  ];

  const sections = sortedDays.map((dateKey) => {
    const daySessions = (byDay.get(dateKey) ?? []).sort((a, b) =>
      a.started_at.localeCompare(b.started_at),
    );
    const dayMinutes = Math.round(
      daySessions.reduce((sum, item) => sum + item.duration_seconds, 0) / 60,
    );
    return [
      `## ${dateKey} (${formatDuration(dayMinutes)})`,
      "",
      daySessions
        .map((session) => formatSessionSection(session, subjectMap, taskMap))
        .join("\n\n"),
    ].join("\n");
  });

  return [
    ...frontmatter,
    "",
    "# Histórico Completo — Diário de Foco",
    "",
    `> [!info] Exportado em ${exportDateKey}`,
    `> **Total acumulado:** ${formatDuration(totalMinutes)} · **Sessões:** ${sessions.length}`,
    "",
    sections.join("\n\n---\n\n"),
    "",
  ].join("\n");
}
