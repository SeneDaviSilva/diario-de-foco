import { describe, expect, it } from "vitest";
import type { Book, Subject } from "@/types/database";
import { bookFormSchema, parseOptionalPageCount } from "../schemas";
import {
  buildBookObsidianMarkdown,
  calculateBookStats,
  filterBooks,
  formatBookDateLabel,
  formatBookTimestampLabel,
  getBookProgress,
  hasBookReflection,
  parseTakeawaysList,
  sortBooks,
  toSafeBookFileName,
} from "./book-helpers";

function makeBook(overrides: Partial<Book>): Book {
  return {
    id: overrides.id ?? "b-1",
    user_id: "u-1",
    subject_id: overrides.subject_id ?? null,
    title: overrides.title ?? "Livro",
    author: overrides.author ?? null,
    status: overrides.status ?? "to_read",
    cover_color: overrides.cover_color ?? "#E5533D",
    cover_url: overrides.cover_url ?? null,
    google_volume_id: overrides.google_volume_id ?? null,
    external_url: overrides.external_url ?? null,
    last_synced_at: overrides.last_synced_at ?? null,
    last_read_at: overrides.last_read_at ?? null,
    total_pages: overrides.total_pages ?? null,
    current_page: overrides.current_page ?? 0,
    rating: overrides.rating ?? null,
    started_at: overrides.started_at ?? null,
    finished_at: overrides.finished_at ?? null,
    summary: overrides.summary ?? null,
    key_takeaways: overrides.key_takeaways ?? null,
    favorite_quotes: overrides.favorite_quotes ?? null,
    deleted_at: overrides.deleted_at ?? null,
    created_at: overrides.created_at ?? "2026-12-01T10:00:00.000Z",
    updated_at: overrides.updated_at ?? "2026-12-01T10:00:00.000Z",
  };
}

const SUBJECT_MAP = new Map<string, Subject>([
  [
    "java",
    {
      id: "java",
      user_id: "u-1",
      group_id: null,
      name: "Java",
      color: "#475569",
      icon: "code",
      weekly_goal_minutes: 240,
      position: 0,
      archived: false,
      created_at: "",
      updated_at: "",
    },
  ],
]);

describe("book-helpers", () => {
  it("computes reading progress safely", () => {
    expect(getBookProgress(makeBook({ total_pages: null }))).toBeNull();
    expect(getBookProgress(makeBook({ total_pages: 0 }))).toBeNull();

    expect(
      getBookProgress(
        makeBook({ status: "reading", total_pages: 200, current_page: 50 }),
      ),
    ).toEqual({ currentPage: 50, totalPages: 200, percentage: 25 });

    expect(
      getBookProgress(
        makeBook({ status: "reading", total_pages: 100, current_page: 180 }),
      ),
    ).toEqual({ currentPage: 100, totalPages: 100, percentage: 100 });

    expect(
      getBookProgress(
        makeBook({ status: "completed", total_pages: 320, current_page: 12 }),
      ),
    ).toEqual({ currentPage: 320, totalPages: 320, percentage: 100 });
  });

  it("detects reflections, parses takeaways list, and formats date labels", () => {
    expect(hasBookReflection(makeBook({}))).toBe(false);
    expect(hasBookReflection(makeBook({ summary: "   " }))).toBe(false);
    expect(hasBookReflection(makeBook({ summary: "Muito bom" }))).toBe(true);
    expect(hasBookReflection(makeBook({ favorite_quotes: "Frase" }))).toBe(true);

    expect(
      parseTakeawaysList("- Ponto 1\n* Ponto 2\n• Ponto 3\n\nPonto 4"),
    ).toEqual(["Ponto 1", "Ponto 2", "Ponto 3", "Ponto 4"]);

    expect(formatBookDateLabel("2027-01-01")).toBe("01/01/2027");
    expect(formatBookDateLabel(null)).toBeNull();
    expect(
      formatBookTimestampLabel(new Date(2027, 0, 1, 14, 30).toISOString()),
    ).toBe("01/01/2027");
    expect(formatBookTimestampLabel("invalid")).toBeNull();
    expect(formatBookTimestampLabel(null)).toBeNull();
    expect(toSafeBookFileName('Clean Code: "Pro"')).toBe("Clean_Code_Pro");
  });

  it("calculates library stats deterministically", () => {
    const stats = calculateBookStats([
      makeBook({
        id: "1",
        status: "completed",
        total_pages: 300,
        current_page: 50,
        summary: "Resumo",
      }),
      makeBook({
        id: "2",
        status: "reading",
        total_pages: 200,
        current_page: 80,
      }),
      makeBook({
        id: "3",
        status: "to_read",
        total_pages: 150,
        current_page: 0,
        key_takeaways: "Quero aprender grafos",
      }),
    ]);

    expect(stats).toEqual({
      total: 3,
      completed: 1,
      reading: 1,
      toRead: 1,
      totalPagesRead: 380,
      withReflection: 2,
    });
  });

  it("filters books by accent-insensitive search, status, and subject", () => {
    const books = [
      makeBook({
        id: "1",
        title: "Entendendo Algoritmos",
        author: "Aditya",
        status: "completed",
        subject_id: "java",
        summary: "Busca binária e grafos",
      }),
      makeBook({
        id: "2",
        title: "Hábitos Atômicos",
        author: "James Clear",
        status: "reading",
        subject_id: null,
      }),
    ];

    expect(
      filterBooks(books, SUBJECT_MAP, {
        search: "binaria",
        status: "all",
        subjectId: "all",
      }).map((b) => b.id),
    ).toEqual(["1"]);

    expect(
      filterBooks(books, SUBJECT_MAP, {
        search: "atomicos",
        status: "reading",
        subjectId: "none",
      }).map((b) => b.id),
    ).toEqual(["2"]);

    expect(
      filterBooks(books, SUBJECT_MAP, {
        search: "java",
        status: "all",
        subjectId: "all",
      }).map((b) => b.id),
    ).toEqual(["1"]);
  });

  it("sorts books across all sort modes", () => {
    const books = [
      makeBook({
        id: "a",
        title: "Zebra",
        status: "reading",
        total_pages: 100,
        current_page: 20,
        rating: 3,
        updated_at: "2026-12-01T10:00:00.000Z",
      }),
      makeBook({
        id: "b",
        title: "Alfa",
        status: "completed",
        total_pages: 200,
        current_page: 200,
        rating: 5,
        finished_at: "2026-12-20",
        updated_at: "2026-12-05T10:00:00.000Z",
      }),
      makeBook({
        id: "c",
        title: "Beta",
        status: "reading",
        total_pages: 100,
        current_page: 60,
        rating: 4,
        updated_at: "2026-12-03T10:00:00.000Z",
      }),
    ];

    expect(sortBooks(books, "recent").map((b) => b.id)).toEqual(["b", "c", "a"]);
    expect(sortBooks(books, "alpha_asc").map((b) => b.id)).toEqual([
      "b",
      "c",
      "a",
    ]);
    expect(sortBooks(books, "rating_desc").map((b) => b.id)).toEqual([
      "b",
      "c",
      "a",
    ]);
    expect(sortBooks(books, "finished_desc").map((b) => b.id)).toEqual([
      "b",
      "c",
      "a",
    ]);
    expect(sortBooks(books, "progress_desc").map((b) => b.id)).toEqual([
      "b",
      "c",
      "a",
    ]);
  });

  it("builds valid Obsidian markdown for a book with reflection", () => {
    const md = buildBookObsidianMarkdown(
      makeBook({
        id: "book-123",
        title: "Código Limpo",
        author: "Robert Martin",
        status: "completed",
        rating: 5,
        total_pages: 425,
        cover_url: "https://books.google.com/books/content?id=clean&zoom=1",
        external_url: "https://books.google.com/books?id=clean",
        started_at: "2026-11-01",
        finished_at: "2026-12-10",
        summary: "Aprendi a escrever funções curtas e nomes claros.",
        key_takeaways: "- Nomes revelam intenção\n- Funções fazem uma só coisa",
        favorite_quotes: "Código limpo parece ter sido escrito por alguém que se importa.",
      }),
      "Java",
    );

    expect(md).toContain("tipo: livro");
    expect(md).toContain("status: lido");
    expect(md).toContain('materia: "[[_Java_MOC]]"');
    expect(md).toContain("nota: 5");
    expect(md).toContain("paginas: 425");
    expect(md).toContain(
      'capa: "https://books.google.com/books/content?id=clean&zoom=1"',
    );
    expect(md).toContain(
      'google_books_url: "https://books.google.com/books?id=clean"',
    );
    expect(md).toContain(
      "[Abrir no Google Livros](https://books.google.com/books?id=clean)",
    );
    expect(md).toContain("## O que eu entendi");
    expect(md).toContain("- Nomes revelam intenção");
    expect(md).toContain(
      "> Código limpo parece ter sido escrito por alguém que se importa.",
    );
  });
});

describe("bookFormSchema", () => {
  it("validates minimal and complete book payloads and rejects invalid fields", () => {
    expect(parseOptionalPageCount("")).toBeNull();
    expect(parseOptionalPageCount("264")).toBe(264);

    expect(
      bookFormSchema.safeParse({
        title: "Entendendo Algoritmos",
        author: "",
        subjectId: "",
        status: "reading",
        coverColor: "#E5533D",
        coverUrl: "https://books.google.com/books/content?id=123",
        googleVolumeId: "vol-123",
        externalUrl: "https://books.google.com/books?id=123",
        totalPages: "",
        currentPage: "",
        rating: null,
        startedAt: "",
        finishedAt: "",
        summary: "",
        keyTakeaways: "",
        favoriteQuotes: "",
      }).success,
    ).toBe(true);

    expect(
      bookFormSchema.safeParse({
        title: "   ",
        author: "",
        subjectId: "",
        status: "reading",
        coverColor: "red",
        coverUrl: "http://insecure.example/cover.jpg",
        googleVolumeId: "",
        externalUrl: "javascript:alert(1)",
        totalPages: "abc",
        currentPage: "-5",
        rating: 6,
        startedAt: "01/01/2027",
        finishedAt: "",
        summary: "",
        keyTakeaways: "",
        favoriteQuotes: "",
      }).success,
    ).toBe(false);

    expect(
      bookFormSchema.safeParse({
        title: "Entendendo Algoritmos",
        author: "",
        subjectId: "",
        status: "reading",
        coverColor: "#E5533D",
        coverUrl: "javascript:alert(1)",
        googleVolumeId: "",
        externalUrl: "",
        totalPages: "",
        currentPage: "",
        rating: null,
        startedAt: "",
        finishedAt: "",
        summary: "",
        keyTakeaways: "",
        favoriteQuotes: "",
      }).success,
    ).toBe(false);
  });
});
