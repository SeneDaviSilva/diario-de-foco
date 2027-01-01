import {
  buildBookObsidianMarkdown,
  toSafeBookFileName,
} from "@/features/books/domain/book-helpers";
import { getLocalDateKey } from "@/lib/date";
import type {
  Book,
  StudySession,
  Subject,
  SubjectGroup,
  Task,
} from "@/types/database";
import { buildObsidianDayNote } from "./obsidian-exporter";

export interface SubjectMocPaths {
  safeName: string;
  folderPath: string;
  topicsFolderPath: string;
  mocPath: string;
  mocLinkName: string;
}

export interface ObsidianSyncOperation {
  path: string;
  content: string;
  frontmatter?: string;
  mode: "merge-frontmatter" | "overwrite" | "create-only";
  ensureFolders?: string[];
}

export interface ObsidianVaultSyncPlan {
  ops: ObsidianSyncOperation[];
  summary: {
    mocs: number;
    dailyLogs: number;
    errorCards: number;
    books: number;
  };
}

function escapeYamlString(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function toTagSlug(name: string): string | null {
  const slug = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!slug || /^[0-9-]+$/.test(slug)) {
    return null;
  }

  return slug;
}

function normalizeFrontmatterBlock(frontmatter: string): string {
  const trimmed = frontmatter.trim();
  if (trimmed.startsWith("---\n") && trimmed.endsWith("\n---")) {
    return trimmed;
  }
  if (trimmed === "---") {
    return "---\n---";
  }
  const inner = trimmed.replace(/^---\r?\n/, "").replace(/\r?\n---$/, "");
  return `---\n${inner}\n---`;
}

export function toSafeObsidianSegment(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, "_");
  return cleaned || "Materia";
}

export function getSubjectMocPaths(subjectName: string): SubjectMocPaths {
  const safeName = toSafeObsidianSegment(subjectName);
  const folderPath = `01_Materias/${safeName}`;
  const topicsFolderPath = `${folderPath}/Topicos`;
  const mocLinkName = `_${safeName}_MOC`;
  const mocPath = `${folderPath}/${mocLinkName}.md`;

  return {
    safeName,
    folderPath,
    topicsFolderPath,
    mocPath,
    mocLinkName,
  };
}

export function buildObsidianOpenUri(
  vaultName: string,
  filePath?: string,
): string {
  const normalizedVault = vaultName.trim() || "Estudos_Vault";
  const params = new URLSearchParams();
  params.set("vault", normalizedVault);

  if (filePath?.trim()) {
    const cleanPath = filePath
      .trim()
      .replace(/\\/g, "/")
      .replace(/^\/+/, "")
      .replace(/\.md$/i, "");
    params.set("file", cleanPath);
  }

  return `obsidian://open?${params.toString().replace(/\+/g, "%20")}`;
}

export function mergeFrontmatterPreservingBody(
  existingMarkdown: string,
  nextFrontmatterYaml: string,
): string {
  const normalizedNext = normalizeFrontmatterBlock(nextFrontmatterYaml);
  const normalizedExisting = existingMarkdown.replace(/\r\n/g, "\n");
  const match = /^---[ \t]*\n[\s\S]*?\n---[ \t]*(?:\n|$)/.exec(
    normalizedExisting,
  );

  if (!match) {
    if (!normalizedExisting.trim()) {
      return `${normalizedNext}\n`;
    }
    return `${normalizedNext}\n\n${normalizedExisting}`;
  }

  const bodyAfterFrontmatter = normalizedExisting.slice(match[0].length);
  if (!bodyAfterFrontmatter) {
    return `${normalizedNext}\n`;
  }

  return `${normalizedNext}\n${bodyAfterFrontmatter}`;
}

export interface BuildSubjectMocParams {
  subject: Subject;
  groupName?: string | null;
}

export function buildSubjectMocFrontmatter({
  subject,
  groupName,
}: BuildSubjectMocParams): string {
  const weeklyGoalHours =
    subject.weekly_goal_minutes > 0
      ? Number((subject.weekly_goal_minutes / 60).toFixed(2))
      : 0;
  const tagSlug = toTagSlug(subject.name);
  const tags = tagSlug ? ["materia", tagSlug] : ["materia"];

  return [
    "---",
    "tipo: materia-moc",
    `materia: ${escapeYamlString(subject.name)}`,
    `grupo: ${escapeYamlString(groupName?.trim() ?? "")}`,
    `status: ${subject.archived ? "arquivada" : "ativa"}`,
    `meta_semanal_horas: ${weeklyGoalHours}`,
    `diario_de_foco_id: ${escapeYamlString(subject.id)}`,
    "tags:",
    ...tags.map((tag) => `  - ${tag}`),
    "---",
  ].join("\n");
}

export function buildSubjectMocMarkdown(params: BuildSubjectMocParams): string {
  const { subject } = params;
  const { topicsFolderPath } = getSubjectMocPaths(subject.name);
  const frontmatter = buildSubjectMocFrontmatter(params);

  const body = [
    "",
    `# ${subject.name} — Mapa de Conteúdo`,
    "",
    "> [!abstract] Objetivo",
    `> Descreva em 1 ou 2 frases o que você quer dominar em **${subject.name}**.`,
    "",
    "Voltar para [[Home_Estudos|Painel de Estudos]].",
    "",
    "## Tópicos desta matéria",
    "",
    "```base",
    "filters:",
    "  and:",
    '    - \'tipo == "topico"\'',
    `    - 'file.inFolder("${topicsFolderPath}")'`,
    "views:",
    "  - type: table",
    `    name: "Tópicos de ${subject.name.replace(/"/g, "'")}"`,
    "    sort:",
    "      - property: dominio",
    "        direction: ASC",
    "    order:",
    "      - file.name",
    "      - note.status",
    "      - note.dominio",
    "      - note.proxima_revisao",
    "    summaries:",
    "      note.dominio: Average",
    "```",
    "",
    "## Trilha sugerida",
    "",
    "- [ ] Primeiro tópico",
    "- [ ] Segundo tópico",
    "",
  ].join("\n");

  return `${frontmatter}\n${body}`;
}

export interface BuildDifficultyErrorParams {
  session: StudySession;
  subjectName: string;
  taskTitle?: string | null;
  dateKey: string;
}

export function getDifficultyErrorPath(
  session: StudySession,
  dateKey: string,
): string {
  const rawId = session.id || session.client_id || "sessao";
  const shortId = rawId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8) || "sessao";
  return `04_Caderno_de_Erros/Dificuldade_${dateKey}_${shortId}.md`;
}

export function buildDifficultyErrorMarkdown({
  session,
  subjectName,
  taskTitle,
  dateKey,
}: BuildDifficultyErrorParams): string {
  const { mocLinkName } = getSubjectMocPaths(subjectName);
  const difficultyText = session.difficulties?.trim() ?? "";
  const noteText = session.notes?.trim() ?? "";

  const frontmatter = [
    "---",
    "tipo: erro-estudo",
    `materia: "[[${mocLinkName}]]"`,
    `topico: ${escapeYamlString(taskTitle?.trim() ?? "")}`,
    `data: ${dateKey}`,
    "resolvido: false",
    `diario_de_foco_id: ${escapeYamlString(session.id)}`,
    "tags:",
    "  - erro-estudo",
    "---",
  ];

  const body = [
    "",
    `# Dificuldade em ${subjectName} — ${dateKey}`,
    "",
    taskTitle?.trim() ? `**Tarefa vinculada:** ${taskTitle.trim()}` : null,
    `**Origem:** [[${dateKey}|Diário de ${dateKey}]] · [[Home_Estudos|Painel de Estudos]]`,
    "",
    "## O que travou",
    "",
    difficultyText,
    ...(noteText ? ["", "## Contexto da sessão", "", noteText] : []),
    "",
    "## Causa raiz",
    "",
    "- ",
    "",
    "## Como resolvi",
    "",
    "- ",
    "",
  ].filter((line): line is string => line !== null);

  return [...frontmatter, ...body].join("\n");
}

export interface BuildObsidianVaultSyncPlanParams {
  subjects: readonly Subject[];
  groups: readonly SubjectGroup[];
  tasks: readonly Task[];
  sessions: readonly StudySession[];
  books?: readonly Book[];
}

export function buildObsidianVaultSyncPlan({
  subjects,
  groups,
  tasks,
  sessions,
  books = [],
}: BuildObsidianVaultSyncPlanParams): ObsidianVaultSyncPlan {
  const groupNameMap = new Map(groups.map((group) => [group.id, group.name]));
  const subjectMap = new Map(subjects.map((subject) => [subject.id, subject]));
  const taskMap = new Map(tasks.map((task) => [task.id, task]));

  const ops: ObsidianSyncOperation[] = [];
  let mocs = 0;
  let dailyLogs = 0;
  let errorCards = 0;
  let syncedBooks = 0;

  for (const subject of subjects) {
    const groupName = subject.group_id
      ? (groupNameMap.get(subject.group_id) ?? "")
      : "";
    const { folderPath, topicsFolderPath, mocPath } = getSubjectMocPaths(
      subject.name,
    );

    ops.push({
      path: mocPath,
      frontmatter: buildSubjectMocFrontmatter({ subject, groupName }),
      content: buildSubjectMocMarkdown({ subject, groupName }),
      mode: "merge-frontmatter",
      ensureFolders: [folderPath, topicsFolderPath],
    });
    mocs += 1;
  }

  const activeSessions = sessions.filter((session) => !session.deleted_at);
  const sessionsByDay = new Map<string, StudySession[]>();

  for (const session of activeSessions) {
    const dateKey = getLocalDateKey(new Date(session.started_at));
    const list = sessionsByDay.get(dateKey);
    if (list) {
      list.push(session);
    } else {
      sessionsByDay.set(dateKey, [session]);
    }
  }

  const sortedDays = Array.from(sessionsByDay.keys()).sort((a, b) =>
    a.localeCompare(b),
  );

  for (const dateKey of sortedDays) {
    const daySessions = sessionsByDay.get(dateKey) ?? [];
    ops.push({
      path: `03_Diario_de_Foco/${dateKey}.md`,
      content: buildObsidianDayNote({
        dateKey,
        sessions: daySessions,
        subjectMap,
        taskMap,
      }),
      mode: "overwrite",
    });
    dailyLogs += 1;
  }

  for (const session of activeSessions) {
    if (!session.difficulties?.trim()) {
      continue;
    }
    const dateKey = getLocalDateKey(new Date(session.started_at));
    const subjectName = subjectMap.get(session.subject_id)?.name ?? "Materia";
    const taskTitle = session.task_id
      ? (taskMap.get(session.task_id)?.title ?? null)
      : null;

    ops.push({
      path: getDifficultyErrorPath(session, dateKey),
      content: buildDifficultyErrorMarkdown({
        session,
        subjectName,
        taskTitle,
        dateKey,
      }),
      mode: "create-only",
    });
    errorCards += 1;
  }

  const activeBooks = books.filter((book) => !book.deleted_at);
  for (const book of activeBooks) {
    const subjectName = book.subject_id
      ? (subjectMap.get(book.subject_id)?.name ?? null)
      : null;
    ops.push({
      path: `06_Biblioteca/${toSafeBookFileName(book.title)}.md`,
      content: buildBookObsidianMarkdown(book, subjectName),
      mode: "overwrite",
    });
    syncedBooks += 1;
  }

  return {
    ops,
    summary: { mocs, dailyLogs, errorCards, books: syncedBooks },
  };
}
