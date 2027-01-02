import type { Book, BookStatus, Subject } from "@/types/database";
import type { BookSortOption } from "../constants";

export interface BookProgress {
  currentPage: number;
  totalPages: number;
  percentage: number;
}

export interface BookStats {
  total: number;
  completed: number;
  reading: number;
  toRead: number;
  totalPagesRead: number;
  withReflection: number;
}

function normalizeForSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function compareNaturalPtBr(a: string, b: string): number {
  return a.localeCompare(b, "pt-BR", { numeric: true, sensitivity: "base" });
}

function escapeYamlString(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function toMocFileName(subjectName: string): string {
  const cleaned = subjectName
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, "_");
  return `_${cleaned || "Materia"}_MOC`;
}

export function toSafeBookFileName(title: string): string {
  const cleaned = title
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, "_");
  return cleaned || "Livro";
}

export function getBookProgress(book: Book): BookProgress | null {
  if (!book.total_pages || book.total_pages <= 0) {
    return null;
  }
  const totalPages = book.total_pages;
  if (book.status === "completed") {
    return {
      currentPage: totalPages,
      totalPages,
      percentage: 100,
    };
  }
  const currentPage = Math.max(0, Math.min(totalPages, book.current_page));
  const percentage = Math.round((currentPage / totalPages) * 100);
  return {
    currentPage,
    totalPages,
    percentage,
  };
}

export function hasBookReflection(book: Book): boolean {
  return Boolean(
    book.summary?.trim() ||
      book.key_takeaways?.trim() ||
      book.favorite_quotes?.trim(),
  );
}

export function parseTakeawaysList(text: string | null): string[] {
  if (!text) {
    return [];
  }
  return text
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[-*•]\s+/, ""))
    .filter((line) => line.length > 0);
}

export function formatBookDateLabel(dateKey: string | null): string | null {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return null;
  }
  const [year, month, day] = dateKey.split("-");
  return `${day}/${month}/${year}`;
}

export function formatBookTimestampLabel(iso: string | null): string | null {
  if (!iso) {
    return null;
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

export function calculateBookStats(books: readonly Book[]): BookStats {
  let completed = 0;
  let reading = 0;
  let toRead = 0;
  let totalPagesRead = 0;
  let withReflection = 0;

  for (const book of books) {
    if (book.status === "completed") {
      completed += 1;
      totalPagesRead += Math.max(0, book.total_pages ?? book.current_page);
    } else if (book.status === "reading") {
      reading += 1;
      totalPagesRead += Math.max(0, book.current_page);
    } else {
      toRead += 1;
      totalPagesRead += Math.max(0, book.current_page);
    }

    if (hasBookReflection(book)) {
      withReflection += 1;
    }
  }

  return {
    total: books.length,
    completed,
    reading,
    toRead,
    totalPagesRead,
    withReflection,
  };
}

export function filterBooks(
  books: readonly Book[],
  subjectMap: ReadonlyMap<string, Subject>,
  filters: {
    search: string;
    status: "all" | BookStatus;
    subjectId: string;
  },
): Book[] {
  const query = normalizeForSearch(filters.search.trim());

  return books.filter((book) => {
    if (filters.status !== "all" && book.status !== filters.status) {
      return false;
    }

    if (filters.subjectId === "none") {
      if (book.subject_id) {
        return false;
      }
    } else if (
      filters.subjectId !== "all" &&
      book.subject_id !== filters.subjectId
    ) {
      return false;
    }

    if (!query) {
      return true;
    }

    const subjectName = book.subject_id
      ? (subjectMap.get(book.subject_id)?.name ?? "")
      : "";

    const haystack = normalizeForSearch(
      [
        book.title,
        book.author ?? "",
        book.summary ?? "",
        book.key_takeaways ?? "",
        book.favorite_quotes ?? "",
        subjectName,
      ].join(" "),
    );

    return haystack.includes(query);
  });
}

export function sortBooks(
  books: readonly Book[],
  sortBy: BookSortOption = "recent",
): Book[] {
  return [...books].sort((a, b) => {
    switch (sortBy) {
      case "alpha_asc":
        return compareNaturalPtBr(a.title, b.title);
      case "finished_desc": {
        const dateA = a.finished_at ?? "";
        const dateB = b.finished_at ?? "";
        if (Boolean(dateA) !== Boolean(dateB)) {
          return dateA ? -1 : 1;
        }
        const diff = dateB.localeCompare(dateA);
        return diff !== 0 ? diff : compareNaturalPtBr(a.title, b.title);
      }
      case "rating_desc": {
        const ratingDiff = (b.rating ?? 0) - (a.rating ?? 0);
        return ratingDiff !== 0
          ? ratingDiff
          : compareNaturalPtBr(a.title, b.title);
      }
      case "progress_desc": {
        const pctA = getBookProgress(a)?.percentage ?? (a.status === "completed" ? 100 : -1);
        const pctB = getBookProgress(b)?.percentage ?? (b.status === "completed" ? 100 : -1);
        return pctB !== pctA ? pctB - pctA : compareNaturalPtBr(a.title, b.title);
      }
      case "recent":
      default: {
        const diff = b.updated_at.localeCompare(a.updated_at);
        return diff !== 0 ? diff : compareNaturalPtBr(a.title, b.title);
      }
    }
  });
}

function getObsidianBookStatus(status: BookStatus): string {
  if (status === "completed") return "lido";
  if (status === "reading") return "lendo";
  return "quero-ler";
}

function getStatusDisplayLabel(status: BookStatus): string {
  if (status === "completed") return "Lido";
  if (status === "reading") return "Lendo";
  return "Quero ler";
}

export function buildBookObsidianMarkdown(
  book: Book,
  subjectName?: string | null,
): string {
  const cleanAuthor = book.author?.trim() || null;
  const cleanSubject = subjectName?.trim() || null;
  const cleanSummary = book.summary?.trim() || null;
  const takeaways = parseTakeawaysList(book.key_takeaways);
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
    `status: ${getObsidianBookStatus(book.status)}`,
    ...(cleanSubject
      ? [`materia: "[[${toMocFileName(cleanSubject)}]]"`]
      : []),
    ...(book.rating !== null ? [`nota: ${book.rating}`] : []),
    ...(book.total_pages && book.total_pages > 0
      ? [`paginas: ${book.total_pages}`]
      : []),
    ...(book.cover_url ? [`capa: ${escapeYamlString(book.cover_url)}`] : []),
    ...(book.external_url
      ? [`google_books_url: ${escapeYamlString(book.external_url)}`]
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
    `**Status:** ${getStatusDisplayLabel(book.status)}`,
    ...(book.rating !== null ? [`**Nota:** ${book.rating}/5`] : []),
    ...(cleanSubject
      ? [`**Matéria:** [[${toMocFileName(cleanSubject)}|${cleanSubject}]]`]
      : []),
  ];

  const bodyLines = [
    "",
    `# ${book.title}`,
    "",
    "> [!info] Ficha de leitura",
    `> ${metaParts.join(" · ")}`,
    ...(book.external_url
      ? [`> [Abrir no Google Livros](${book.external_url})`]
      : []),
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
