import { describe, expect, it } from "vitest";
import type { Book } from "@/types/database";
import type { GoogleBooksVolumeResult } from "./google-books";
import {
  computeBookSyncAction,
  mergeShelfVolumes,
  parseReadingPosition,
} from "./google-play-sync";

function makeVolume(
  overrides: Partial<GoogleBooksVolumeResult>,
): GoogleBooksVolumeResult {
  return {
    googleVolumeId: overrides.googleVolumeId ?? "vol-1",
    title: overrides.title ?? "Entendendo Algoritmos",
    author: overrides.author ?? "",
    totalPages: overrides.totalPages ?? null,
    coverUrl: overrides.coverUrl ?? null,
    externalUrl: overrides.externalUrl ?? null,
    publishedYear: overrides.publishedYear ?? null,
  };
}

function makeBook(overrides: Partial<Book>): Book {
  return {
    id: overrides.id ?? "b-1",
    user_id: "u-1",
    subject_id: overrides.subject_id ?? null,
    title: overrides.title ?? "Entendendo Algoritmos",
    author: overrides.author ?? "Aditya Bhargava",
    status: overrides.status ?? "to_read",
    cover_color: overrides.cover_color ?? "#E5533D",
    cover_url: overrides.cover_url ?? null,
    google_volume_id: overrides.google_volume_id ?? "vol-1",
    external_url: overrides.external_url ?? null,
    last_synced_at: overrides.last_synced_at ?? null,
    last_read_at: overrides.last_read_at ?? null,
    total_pages: overrides.total_pages ?? 264,
    current_page: overrides.current_page ?? 0,
    rating: overrides.rating ?? null,
    started_at: overrides.started_at ?? null,
    finished_at: overrides.finished_at ?? null,
    summary: overrides.summary ?? null,
    key_takeaways: overrides.key_takeaways ?? null,
    favorite_quotes: overrides.favorite_quotes ?? null,
    deleted_at: null,
    created_at: "2026-12-01T10:00:00.000Z",
    updated_at: "2026-12-01T10:00:00.000Z",
  };
}

describe("google-play-sync domain", () => {
  it("merges duplicate shelf volumes using status precedence reading > completed > to_read", () => {
    const merged = mergeShelfVolumes([
      {
        shelfStatus: "to_read",
        volumes: [
          makeVolume({
            googleVolumeId: "vol-1",
            author: "Aditya Bhargava",
            totalPages: 264,
          }),
          makeVolume({
            googleVolumeId: "vol-2",
            title: "Clean Code",
          }),
        ],
      },
      {
        shelfStatus: "completed",
        volumes: [
          makeVolume({
            googleVolumeId: "vol-1",
            coverUrl: "https://books.google.com/cover-1",
          }),
          makeVolume({
            googleVolumeId: "vol-2",
            title: "Clean Code",
            externalUrl: "https://books.google.com/clean",
          }),
        ],
      },
      {
        shelfStatus: "reading",
        volumes: [
          makeVolume({
            googleVolumeId: "vol-1",
            externalUrl: "https://books.google.com/vol-1",
          }),
        ],
      },
    ]);

    expect(merged).toHaveLength(2);
    expect(merged[0]).toMatchObject({
      googleVolumeId: "vol-1",
      shelfStatus: "reading",
      author: "Aditya Bhargava",
      totalPages: 264,
      coverUrl: "https://books.google.com/cover-1",
      externalUrl: "https://books.google.com/vol-1",
    });
    expect(merged[1]).toMatchObject({
      googleVolumeId: "vol-2",
      shelfStatus: "completed",
      externalUrl: "https://books.google.com/clean",
    });
  });

  it("parses reading positions with GBS.PA markers and epub CFI safely", () => {
    expect(
      parseReadingPosition({
        updated: "2027-01-01T21:00:00.000Z",
        gbImagePosition: "GBS.PA42.w.1.2.3",
      }),
    ).toEqual({
      lastReadAt: "2027-01-01T21:00:00.000Z",
      approxPage: 42,
      hasEpubPosition: false,
    });

    expect(
      parseReadingPosition({
        updated: "2027-01-01T20:00:00.000Z",
        epubCfiPosition: "epubcfi(/6/4[chap01]!/4/2/1:0)",
      }),
    ).toEqual({
      lastReadAt: "2027-01-01T20:00:00.000Z",
      approxPage: null,
      hasEpubPosition: true,
    });

    expect(
      parseReadingPosition({
        updated: "invalid-date",
        gbTextPosition: "GBS.PA999999",
      }),
    ).toEqual({
      lastReadAt: null,
      approxPage: null,
      hasEpubPosition: false,
    });

    expect(parseReadingPosition(null)).toEqual({
      lastReadAt: null,
      approxPage: null,
      hasEpubPosition: false,
    });
  });

  it("inserts new books and promotes to_read to reading when recent read activity exists", () => {
    const action = computeBookSyncAction({
      existing: undefined,
      incoming: {
        ...makeVolume({
          googleVolumeId: "vol-new",
          title: "Designing Data-Intensive Applications",
          author: "Martin Kleppmann",
          totalPages: 616,
          coverUrl: "https://books.google.com/ddia",
          externalUrl: "https://books.google.com/books?id=vol-new",
        }),
        shelfStatus: "to_read",
      },
      readingPosition: {
        lastReadAt: "2026-12-30T15:30:00.000Z",
        approxPage: 88,
        hasEpubPosition: false,
      },
      syncedAtIso: "2027-01-01T22:00:00.000Z",
      todayDateKey: "2027-01-01",
      defaultCoverColor: "#2F9E7A",
    });

    expect(action).toEqual({
      kind: "insert",
      payload: {
        title: "Designing Data-Intensive Applications",
        author: "Martin Kleppmann",
        status: "reading",
        cover_color: "#2F9E7A",
        cover_url: "https://books.google.com/ddia",
        google_volume_id: "vol-new",
        external_url: "https://books.google.com/books?id=vol-new",
        total_pages: 616,
        current_page: 88,
        started_at: "2026-12-30",
        finished_at: null,
        last_read_at: "2026-12-30T15:30:00.000Z",
        last_synced_at: "2027-01-01T22:00:00.000Z",
      },
    });
  });

  it("preserves user reflections, rating, subject, cover color, and never regresses progress or completed status", () => {
    const existing = makeBook({
      id: "b-existing",
      subject_id: "sub-java",
      status: "completed",
      cover_color: "#475569",
      cover_url: "https://books.google.com/custom-keep",
      external_url: "https://books.google.com/books?id=vol-1",
      total_pages: 264,
      current_page: 264,
      rating: 5,
      summary: "Meu resumo pessoal",
      key_takeaways: "- Ponto chave",
      favorite_quotes: "Minha citação",
      last_read_at: "2027-01-01T10:00:00.000Z",
    });

    const action = computeBookSyncAction({
      existing,
      incoming: {
        ...makeVolume({
          googleVolumeId: "vol-1",
          coverUrl: "https://books.google.com/other",
          externalUrl: "https://books.google.com/books?id=vol-1",
          totalPages: 300,
        }),
        shelfStatus: "to_read",
      },
      readingPosition: {
        lastReadAt: "2026-12-20T10:00:00.000Z",
        approxPage: 50,
        hasEpubPosition: false,
      },
      syncedAtIso: "2027-01-01T22:00:00.000Z",
      todayDateKey: "2027-01-01",
      defaultCoverColor: "#E5533D",
    });

    expect(action).toEqual({ kind: "noop" });
  });

  it("advances reading book to completed and fills missing cover/external URL/last_read_at without touching summary", () => {
    const existing = makeBook({
      id: "b-reading",
      status: "reading",
      cover_url: null,
      external_url: null,
      total_pages: 200,
      current_page: 120,
      summary: "Anotações em andamento",
      last_read_at: null,
    });

    const action = computeBookSyncAction({
      existing,
      incoming: {
        ...makeVolume({
          googleVolumeId: "vol-1",
          coverUrl: "https://books.google.com/cover",
          externalUrl: "https://books.google.com/books?id=vol-1",
        }),
        shelfStatus: "completed",
      },
      readingPosition: {
        lastReadAt: "2027-01-01T21:30:00.000Z",
        approxPage: 150,
        hasEpubPosition: false,
      },
      syncedAtIso: "2027-01-01T22:00:00.000Z",
      todayDateKey: "2027-01-01",
      defaultCoverColor: "#E5533D",
    });

    expect(action).toEqual({
      kind: "update",
      bookId: "b-reading",
      payload: {
        cover_url: "https://books.google.com/cover",
        external_url: "https://books.google.com/books?id=vol-1",
        status: "completed",
        finished_at: "2027-01-01",
        current_page: 200,
        last_read_at: "2027-01-01T21:30:00.000Z",
        last_synced_at: "2027-01-01T22:00:00.000Z",
      },
    });
  });
});
