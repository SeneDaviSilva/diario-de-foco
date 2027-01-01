import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { createClient } from "@supabase/supabase-js";

const DEFAULT_VAULT_PATH = "C:\\ObisidianProjects\\Estudos_Vault";
const PROJECT_ROOT = process.cwd();
const SESSION_FILE = path.join(PROJECT_ROOT, ".obsidian-sync-session.json");

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const result = {};
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

function loadEnv() {
  const envLocal = parseEnvFile(path.join(PROJECT_ROOT, ".env.local"));
  const envBase = parseEnvFile(path.join(PROJECT_ROOT, ".env"));
  return {
    supabaseUrl:
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      envLocal.NEXT_PUBLIC_SUPABASE_URL ||
      envBase.NEXT_PUBLIC_SUPABASE_URL,
    supabaseAnonKey:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      envLocal.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      envBase.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
}

function resolveVaultPath() {
  const arg = process.argv.find((item) => item.startsWith("--vault="));
  if (arg) {
    const value = arg.slice("--vault=".length).trim().replace(/^"|"$/g, "");
    if (value) return path.resolve(value);
  }
  return DEFAULT_VAULT_PATH;
}

function askText(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function askPassword(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });
    const origWrite = rl._writeToOutput;
    rl._writeToOutput = (stringToWrite) => {
      if (stringToWrite === "\r\n" || stringToWrite === "\n") {
        origWrite.call(rl, stringToWrite);
      } else if (stringToWrite.startsWith(question)) {
        origWrite.call(rl, stringToWrite);
      }
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

function saveSession(session) {
  if (!session?.access_token || !session?.refresh_token) return;
  fs.writeFileSync(
    SESSION_FILE,
    JSON.stringify(
      {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      },
      null,
      2,
    ),
    "utf8",
  );
}

async function authenticate(supabase) {
  if (fs.existsSync(SESSION_FILE)) {
    try {
      const stored = JSON.parse(fs.readFileSync(SESSION_FILE, "utf8"));
      if (stored?.access_token && stored?.refresh_token) {
        const { data, error } = await supabase.auth.setSession({
          access_token: stored.access_token,
          refresh_token: stored.refresh_token,
        });
        if (!error && data.session) {
          saveSession(data.session);
          return data.session.user;
        }
      }
    } catch {
      // sessão inválida ou corrompida; pede login novamente
    }
  }

  console.log(
    "Entre com o mesmo e-mail e senha que você usa para entrar no Diário de Foco:",
  );
  const email = await askText("E-mail: ");
  const password = await askPassword("Senha: ");

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.session) {
    throw new Error(error?.message || "Falha ao autenticar no Supabase.");
  }

  saveSession(data.session);
  return data.session.user;
}

function escapeYamlString(value) {
  return `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function toSafeObsidianSegment(name) {
  const cleaned = String(name)
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, "_");
  return cleaned || "Materia";
}

function getSubjectMocPaths(subjectName) {
  const safeName = toSafeObsidianSegment(subjectName);
  const folderPath = `01_Materias/${safeName}`;
  const topicsFolderPath = `${folderPath}/Topicos`;
  const mocLinkName = `_${safeName}_MOC`;
  const mocPath = `${folderPath}/${mocLinkName}.md`;
  return { safeName, folderPath, topicsFolderPath, mocPath, mocLinkName };
}

function toTagSlug(name) {
  const slug = String(name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!slug || /^[0-9-]+$/.test(slug)) return null;
  return slug;
}

function getLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDuration(minutes) {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest}min`;
  if (rest === 0) return `${hours}h`;
  return `${hours}h ${rest}min`;
}

function formatTime(isoString) {
  const d = new Date(isoString);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function getSessionTypeLabel(type) {
  if (type === "pomodoro") return "Pomodoro";
  if (type === "stopwatch") return "Cronômetro";
  return "Manual";
}

function mergeFrontmatterPreservingBody(existingMarkdown, nextFrontmatterYaml) {
  const normalizedNext = nextFrontmatterYaml.trim();
  const normalizedExisting = existingMarkdown.replace(/\r\n/g, "\n");
  const match = /^---[ \t]*\n[\s\S]*?\n---[ \t]*(?:\n|$)/.exec(
    normalizedExisting,
  );
  if (!match) {
    if (!normalizedExisting.trim()) return `${normalizedNext}\n`;
    return `${normalizedNext}\n\n${normalizedExisting}`;
  }
  const body = normalizedExisting.slice(match[0].length);
  return body ? `${normalizedNext}\n${body}` : `${normalizedNext}\n`;
}

function buildSubjectMocFrontmatter(subject, groupName) {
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

function buildSubjectMocMarkdown(subject, groupName) {
  const { topicsFolderPath } = getSubjectMocPaths(subject.name);
  const frontmatter = buildSubjectMocFrontmatter(subject, groupName);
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
    `    name: "Tópicos de ${String(subject.name).replace(/"/g, "'")}"`,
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

function buildDayNote(dateKey, daySessions, subjectMap, taskMap) {
  const sorted = [...daySessions].sort((a, b) =>
    a.started_at.localeCompare(b.started_at),
  );
  const totalSeconds = sorted.reduce((sum, s) => sum + s.duration_seconds, 0);
  const totalMinutes = Math.round(totalSeconds / 60);
  const rated = sorted.filter((s) => s.focus_rating !== null);
  const avgRating =
    rated.length > 0
      ? Number(
          (
            rated.reduce((sum, s) => sum + s.focus_rating, 0) / rated.length
          ).toFixed(1),
        )
      : null;

  const uniqueSubjectNames = Array.from(
    new Set(sorted.map((s) => subjectMap.get(s.subject_id)?.name ?? "Matéria")),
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
    .map((name) => `[[${getSubjectMocPaths(name).mocLinkName}|${name}]]`)
    .join(", ");

  const summaryParts = [
    `**Tempo focado:** ${formatDuration(totalMinutes)}`,
    `**Sessões:** ${sorted.length}`,
    ...(avgRating !== null ? [`**Média de foco:** ${avgRating}/5`] : []),
  ];

  const sessionBlocks = sorted.map((session) => {
    const subjectName = subjectMap.get(session.subject_id)?.name ?? "Matéria";
    const taskTitle = session.task_id
      ? (taskMap.get(session.task_id)?.title ?? null)
      : null;
    const durationMinutes = Math.max(1, Math.round(session.duration_seconds / 60));
    const lines = [
      `### ${formatTime(session.started_at)} – ${formatTime(session.ended_at)} · ${subjectName} (${formatDuration(durationMinutes)} · ${getSessionTypeLabel(session.session_type)})`,
    ];
    if (taskTitle) lines.push(`- **Tarefa:** ${taskTitle}`);
    if (session.focus_rating !== null) {
      lines.push(`- **Nota de foco:** ${session.focus_rating}/5`);
    }
    if (session.notes?.trim()) {
      lines.push(
        `- **O que estudei:** ${session.notes.trim().replace(/\r?\n/g, "\n  ")}`,
      );
    }
    if (session.difficulties?.trim()) {
      lines.push(
        `- **Dificuldades:** ${session.difficulties.trim().replace(/\r?\n/g, "\n  ")}`,
      );
    }
    return lines.join("\n");
  });

  return [
    ...yamlLines,
    "",
    `# Diário de Estudo — ${dateKey}`,
    "",
    "> [!summary] Resumo do dia",
    `> ${summaryParts.join(" · ")}`,
    ...(mocLinks ? [`> **Matérias:** ${mocLinks}`] : []),
    "",
    "## Sessões",
    "",
    sessionBlocks.join("\n\n"),
    "",
  ].join("\n");
}

function buildDifficultyErrorMarkdown(session, subjectName, taskTitle, dateKey) {
  const { mocLinkName } = getSubjectMocPaths(subjectName);
  const difficultyText = session.difficulties.trim();
  const noteText = session.notes?.trim() ?? "";

  const lines = [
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
    "",
    `# Dificuldade em ${subjectName} — ${dateKey}`,
    "",
    ...(taskTitle?.trim() ? [`**Tarefa vinculada:** ${taskTitle.trim()}`] : []),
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
  ];
  return lines.join("\n");
}

function buildBookMarkdown(book, subjectName) {
  const statusMap = {
    completed: { yaml: "lido", label: "Lido" },
    reading: { yaml: "lendo", label: "Lendo" },
    to_read: { yaml: "quero-ler", label: "Quero ler" },
  };
  const statusInfo = statusMap[book.status] ?? statusMap.to_read;
  const cleanAuthor = book.author?.trim() || null;
  const cleanSubject = subjectName?.trim() || null;
  const cleanSummary = book.summary?.trim() || null;
  const takeaways = book.key_takeaways
    ? book.key_takeaways
        .split(/\r?\n/)
        .map((line) => line.trim().replace(/^[-*•]\s+/, ""))
        .filter((line) => line.length > 0)
    : [];
  const quotes = book.favorite_quotes
    ? book.favorite_quotes
        .split(/\r?\n\s*\r?\n|\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
    : [];

  const yamlLines = [
    "---",
    "tipo: livro",
    `titulo: ${escapeYamlString(book.title)}`,
    ...(cleanAuthor ? [`autor: ${escapeYamlString(cleanAuthor)}`] : []),
    `status: ${statusInfo.yaml}`,
    ...(cleanSubject
      ? [`materia: "[[${getSubjectMocPaths(cleanSubject).mocLinkName}]]"`]
      : []),
    ...(book.rating !== null ? [`nota: ${book.rating}`] : []),
    ...(book.total_pages && book.total_pages > 0
      ? [`paginas: ${book.total_pages}`]
      : []),
    ...(book.started_at ? [`iniciado_em: ${book.started_at}`] : []),
    ...(book.finished_at ? [`concluido_em: ${book.finished_at}`] : []),
    `diario_de_foco_id: ${escapeYamlString(book.id)}`,
    "tags:",
    "  - livro",
    "---",
  ];

  const metaParts = [
    ...(cleanAuthor ? [`**Autor:** ${cleanAuthor}`] : []),
    `**Status:** ${statusInfo.label}`,
    ...(book.rating !== null ? [`**Nota:** ${book.rating}/5`] : []),
    ...(cleanSubject
      ? [
          `**Matéria:** [[${getSubjectMocPaths(cleanSubject).mocLinkName}|${cleanSubject}]]`,
        ]
      : []),
  ];

  const bodyLines = [
    "",
    `# ${book.title}`,
    "",
    "> [!info] Ficha de leitura",
    `> ${metaParts.join(" · ")}`,
    "",
    "Voltar para [[Home_Estudos|Painel de Estudos]].",
  ];

  if (cleanSummary) {
    bodyLines.push("", "## O que eu entendi", "", cleanSummary);
  }
  if (takeaways.length > 0) {
    bodyLines.push(
      "",
      "## Principais aprendizados",
      "",
      ...takeaways.map((item) => `- ${item}`),
    );
  }
  if (quotes.length > 0) {
    bodyLines.push(
      "",
      "## Trechos marcantes",
      "",
      ...quotes.flatMap((quote) => [`> ${quote}`, ""]),
    );
  } else {
    bodyLines.push("");
  }

  return [...yamlLines, ...bodyLines].join("\n");
}

async function fetchAllRows(fetchPage, pageSize = 1000) {
  const allRows = [];
  for (let from = 0; ; from += pageSize) {
    const to = from + pageSize - 1;
    const { data, error } = await fetchPage(from, to);
    if (error) throw error;
    const rows = data ?? [];
    allRows.push(...rows);
    if (rows.length < pageSize) break;
  }
  return allRows;
}

async function main() {
  const { supabaseUrl, supabaseAnonKey } = loadEnv();
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY não encontrados em .env.local.",
    );
  }

  const vaultPath = resolveVaultPath();
  if (!fs.existsSync(vaultPath)) {
    throw new Error(`Pasta do cofre não encontrada: ${vaultPath}`);
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const user = await authenticate(supabase);
  console.log(`Autenticado como ${user.email}. Buscando dados...`);

  const [subjects, groups, tasks, sessions, books] = await Promise.all([
    fetchAllRows((from, to) =>
      supabase
        .from("subjects")
        .select("*")
        .order("name", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to),
    ),
    fetchAllRows((from, to) =>
      supabase
        .from("subject_groups")
        .select("*")
        .order("position", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to),
    ),
    fetchAllRows((from, to) =>
      supabase
        .from("tasks")
        .select("*")
        .is("deleted_at", null)
        .order("id", { ascending: true })
        .range(from, to),
    ),
    fetchAllRows((from, to) =>
      supabase
        .from("study_sessions")
        .select("*")
        .is("deleted_at", null)
        .order("started_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to),
    ),
    fetchAllRows((from, to) =>
      supabase
        .from("books")
        .select("*")
        .is("deleted_at", null)
        .order("id", { ascending: true })
        .range(from, to),
    ).catch(() => []),
  ]);

  const groupNameMap = new Map(groups.map((g) => [g.id, g.name]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const taskMap = new Map(tasks.map((t) => [t.id, t]));

  const ops = [];

  for (const subject of subjects) {
    const groupName = subject.group_id
      ? (groupNameMap.get(subject.group_id) ?? "")
      : "";
    const { folderPath, topicsFolderPath, mocPath } = getSubjectMocPaths(
      subject.name,
    );
    ops.push({
      path: mocPath,
      frontmatter: buildSubjectMocFrontmatter(subject, groupName),
      content: buildSubjectMocMarkdown(subject, groupName),
      mode: "merge-frontmatter",
      ensureFolders: [folderPath, topicsFolderPath],
    });
  }

  const sessionsByDay = new Map();
  for (const session of sessions) {
    const dateKey = getLocalDateKey(new Date(session.started_at));
    const list = sessionsByDay.get(dateKey);
    if (list) list.push(session);
    else sessionsByDay.set(dateKey, [session]);
  }

  for (const [dateKey, daySessions] of Array.from(sessionsByDay.entries()).sort(
    ([a], [b]) => a.localeCompare(b),
  )) {
    ops.push({
      path: `03_Diario_de_Foco/${dateKey}.md`,
      content: buildDayNote(dateKey, daySessions, subjectMap, taskMap),
      mode: "overwrite",
    });
  }

  for (const session of sessions) {
    if (!session.difficulties?.trim()) continue;
    const dateKey = getLocalDateKey(new Date(session.started_at));
    const subjectName = subjectMap.get(session.subject_id)?.name ?? "Materia";
    const taskTitle = session.task_id
      ? (taskMap.get(session.task_id)?.title ?? null)
      : null;
    const shortId =
      (session.id || session.client_id || "sessao")
        .replace(/[^a-zA-Z0-9]/g, "")
        .slice(0, 8) || "sessao";
    ops.push({
      path: `04_Caderno_de_Erros/Dificuldade_${dateKey}_${shortId}.md`,
      content: buildDifficultyErrorMarkdown(
        session,
        subjectName,
        taskTitle,
        dateKey,
      ),
      mode: "create-only",
    });
  }

  for (const book of books) {
    const subjectName = book.subject_id
      ? (subjectMap.get(book.subject_id)?.name ?? null)
      : null;
    const safeTitle = toSafeObsidianSegment(book.title);
    ops.push({
      path: `06_Biblioteca/${safeTitle}.md`,
      content: buildBookMarkdown(book, subjectName),
      mode: "overwrite",
    });
  }

  let written = 0;
  let skipped = 0;

  for (const op of ops) {
    if (op.ensureFolders) {
      for (const folder of op.ensureFolders) {
        fs.mkdirSync(path.join(vaultPath, folder), { recursive: true });
      }
    }

    const fullPath = path.join(vaultPath, op.path);
    const exists = fs.existsSync(fullPath);

    if (op.mode === "create-only" && exists) {
      skipped += 1;
      continue;
    }

    const existing = exists ? fs.readFileSync(fullPath, "utf8") : null;
    const nextContent =
      op.mode === "merge-frontmatter" && existing !== null
        ? mergeFrontmatterPreservingBody(existing, op.frontmatter)
        : op.content;

    if (existing === nextContent) {
      skipped += 1;
      continue;
    }

    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, nextContent, "utf8");
    written += 1;
  }

  console.log("");
  console.log(`Sincronização concluída em: ${vaultPath}`);
  console.log(`- Matérias (MOCs): ${subjects.length}`);
  console.log(`- Diários diários: ${sessionsByDay.size}`);
  console.log(
    `- Cards de dificuldade: ${ops.filter((o) => o.mode === "create-only").length}`,
  );
  console.log(`- Livros (06_Biblioteca): ${books.length}`);
  console.log(`- Arquivos gravados: ${written} | Já atualizados: ${skipped}`);
}

main().catch((err) => {
  console.error("Erro na sincronização:", err.message || err);
  process.exit(1);
});
