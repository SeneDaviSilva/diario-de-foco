import { describe, expect, it } from "vitest";
import type {
  Book,
  StudySession,
  Subject,
  SubjectGroup,
  Task,
} from "@/types/database";
import {
  buildObsidianOpenUri,
  buildObsidianVaultSyncPlan,
  getSubjectMocPaths,
  mergeFrontmatterPreservingBody,
  toSafeObsidianSegment,
} from "./obsidian-sync-plan";

const GROUPS: SubjectGroup[] = [
  {
    id: "g-1",
    user_id: "u-1",
    name: "Back-End",
    position: 0,
    created_at: "",
    updated_at: "",
  },
];

const SUBJECTS: Subject[] = [
  {
    id: "sub-java",
    user_id: "u-1",
    group_id: "g-1",
    name: "Java",
    color: "#E5533D",
    icon: "code",
    weekly_goal_minutes: 240,
    position: 0,
    archived: false,
    created_at: "",
    updated_at: "",
  },
  {
    id: "sub-sql",
    user_id: "u-1",
    group_id: null,
    name: "SQL: Banco de Dados",
    color: "#2F9E7A",
    icon: "database",
    weekly_goal_minutes: 90,
    position: 0,
    archived: true,
    created_at: "",
    updated_at: "",
  },
];

const TASKS: Task[] = [
  {
    id: "t-1",
    user_id: "u-1",
    subject_id: "sub-java",
    title: "Streams e Lambdas",
    description: null,
    priority: "high",
    status: "in_progress",
    due_date: null,
    estimated_pomodoros: 3,
    position: 0,
    completed_at: null,
    deleted_at: null,
    created_at: "",
    updated_at: "",
  },
];

const SESSIONS: StudySession[] = [
  {
    id: "abcdef12-3456-7890-aaaa-bbbbbbbbbbbb",
    user_id: "u-1",
    client_id: null,
    subject_id: "sub-java",
    task_id: "t-1",
    session_type: "pomodoro",
    started_at: new Date(2026, 11, 27, 9, 0).toISOString(),
    ended_at: new Date(2026, 11, 27, 9, 25).toISOString(),
    duration_seconds: 1500,
    notes: "Pratiquei filter e collectors",
    difficulties: "Confundi groupingBy com partitioningBy",
    focus_rating: 4,
    deleted_at: null,
    created_at: "",
    updated_at: "",
  },
  {
    id: "11112222-3333-4444-5555-666666666666",
    user_id: "u-1",
    client_id: null,
    subject_id: "sub-java",
    task_id: null,
    session_type: "stopwatch",
    started_at: new Date(2026, 11, 27, 11, 0).toISOString(),
    ended_at: new Date(2026, 11, 27, 11, 30).toISOString(),
    duration_seconds: 1800,
    notes: "Revisão rápida",
    difficulties: null,
    focus_rating: 5,
    deleted_at: null,
    created_at: "",
    updated_at: "",
  },
  {
    id: "deleted-session-id",
    user_id: "u-1",
    client_id: null,
    subject_id: "sub-java",
    task_id: null,
    session_type: "manual",
    started_at: new Date(2026, 11, 26, 10, 0).toISOString(),
    ended_at: new Date(2026, 11, 26, 10, 20).toISOString(),
    duration_seconds: 1200,
    notes: "Ignorar",
    difficulties: "Ignorar também",
    focus_rating: 3,
    deleted_at: new Date(2026, 11, 26, 11, 0).toISOString(),
    created_at: "",
    updated_at: "",
  },
];

describe("obsidian-sync-plan", () => {
  it("sanitizes folder segments and computes MOC paths", () => {
    expect(toSafeObsidianSegment('SQL: Banco / "Pro"')).toBe("SQL_Banco_Pro");
    expect(toSafeObsidianSegment("   ")).toBe("Materia");

    expect(getSubjectMocPaths("SQL: Banco de Dados")).toEqual({
      safeName: "SQL_Banco_de_Dados",
      folderPath: "01_Materias/SQL_Banco_de_Dados",
      topicsFolderPath: "01_Materias/SQL_Banco_de_Dados/Topicos",
      mocPath: "01_Materias/SQL_Banco_de_Dados/_SQL_Banco_de_Dados_MOC.md",
      mocLinkName: "_SQL_Banco_de_Dados_MOC",
    });
  });

  it("builds valid obsidian://open URIs with encoded vault and file", () => {
    expect(
      buildObsidianOpenUri("Estudos_Vault", "00_Dashboard/Home_Estudos.md"),
    ).toBe(
      "obsidian://open?vault=Estudos_Vault&file=00_Dashboard%2FHome_Estudos",
    );

    expect(buildObsidianOpenUri("Meu Cofre")).toBe(
      "obsidian://open?vault=Meu%20Cofre",
    );
  });

  it("merges frontmatter while preserving the note body verbatim", () => {
    const existing = [
      "---",
      "tipo: materia-moc",
      "materia: Java",
      "status: ativa",
      "---",
      "",
      "# Minhas anotações pessoais",
      "",
      "- [x] Streams",
      "- [ ] JUnit",
      "",
    ].join("\r\n");

    const nextFrontmatter = [
      "---",
      "tipo: materia-moc",
      'materia: "Java"',
      'grupo: "Back-End"',
      "status: ativa",
      "meta_semanal_horas: 4",
      "---",
    ].join("\n");

    const merged = mergeFrontmatterPreservingBody(existing, nextFrontmatter);
    expect(merged).toContain('grupo: "Back-End"');
    expect(merged).toContain("meta_semanal_horas: 4");
    expect(merged).toContain("# Minhas anotações pessoais\n\n- [x] Streams\n- [ ] JUnit\n");
    expect(merged).not.toContain("\r\n");
  });

  it("prepends frontmatter when existing markdown has none", () => {
    const merged = mergeFrontmatterPreservingBody(
      "# Nota sem YAML\n\nConteúdo.",
      "tipo: materia-moc\nstatus: ativa",
    );
    expect(merged).toBe(
      "---\ntipo: materia-moc\nstatus: ativa\n---\n\n# Nota sem YAML\n\nConteúdo.",
    );
  });

  it("builds complete sync plan with merge-frontmatter MOCs, overwrite daily logs, create-only error cards, and library notes", () => {
    const books: Book[] = [
      {
        id: "book-1",
        user_id: "u-1",
        subject_id: "sub-java",
        title: "Código Limpo",
        author: "Robert Martin",
        status: "completed",
        cover_color: "#E5533D",
        cover_url: null,
        google_volume_id: null,
        external_url: null,
        last_synced_at: null,
        last_read_at: null,
        total_pages: 425,
        current_page: 425,
        rating: 5,
        started_at: "2026-11-01",
        finished_at: "2026-12-10",
        summary: "Funções pequenas e nomes claros.",
        key_takeaways: "- Nomes importam",
        favorite_quotes: null,
        deleted_at: null,
        created_at: "",
        updated_at: "",
      },
    ];

    const plan = buildObsidianVaultSyncPlan({
      subjects: SUBJECTS,
      groups: GROUPS,
      tasks: TASKS,
      sessions: SESSIONS,
      books,
    });

    expect(plan.summary).toEqual({
      mocs: 2,
      dailyLogs: 1,
      errorCards: 1,
      books: 1,
    });

    const bookNote = plan.ops.find(
      (op) => op.path === "06_Biblioteca/Código_Limpo.md",
    );
    expect(bookNote?.mode).toBe("overwrite");
    expect(bookNote?.content).toContain("tipo: livro");
    expect(bookNote?.content).toContain('materia: "[[_Java_MOC]]"');

    const javaMoc = plan.ops.find(
      (op) => op.path === "01_Materias/Java/_Java_MOC.md",
    );
    expect(javaMoc).toBeDefined();
    expect(javaMoc?.mode).toBe("merge-frontmatter");
    expect(javaMoc?.ensureFolders).toEqual([
      "01_Materias/Java",
      "01_Materias/Java/Topicos",
    ]);
    expect(javaMoc?.frontmatter).toContain('grupo: "Back-End"');
    expect(javaMoc?.frontmatter).toContain("status: ativa");
    expect(javaMoc?.frontmatter).toContain("meta_semanal_horas: 4");

    const sqlMoc = plan.ops.find(
      (op) => op.path === "01_Materias/SQL_Banco_de_Dados/_SQL_Banco_de_Dados_MOC.md",
    );
    expect(sqlMoc?.frontmatter).toContain("status: arquivada");
    expect(sqlMoc?.frontmatter).toContain("meta_semanal_horas: 1.5");

    const dailyLog = plan.ops.find(
      (op) => op.path === "03_Diario_de_Foco/2026-12-27.md",
    );
    expect(dailyLog?.mode).toBe("overwrite");
    expect(dailyLog?.content).toContain("minutos_foco: 55");
    expect(dailyLog?.content).toContain("sessoes: 2");
    expect(dailyLog?.content).not.toContain("2026-12-26");

    const errorCard = plan.ops.find(
      (op) => op.path === "04_Caderno_de_Erros/Dificuldade_2026-12-27_abcdef12.md",
    );
    expect(errorCard?.mode).toBe("create-only");
    expect(errorCard?.content).toContain('materia: "[[_Java_MOC]]"');
    expect(errorCard?.content).toContain('topico: "Streams e Lambdas"');
    expect(errorCard?.content).toContain("resolvido: false");
    expect(errorCard?.content).toContain("Confundi groupingBy com partitioningBy");
  });
});
