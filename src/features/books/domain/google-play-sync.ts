import type { Book, BookStatus, Database } from "@/types/database";
import type { GoogleBooksVolumeResult } from "./google-books";

export interface GooglePlayShelfDefinition {
  id: number;
  label: string;
  status: BookStatus;
}

export const GOOGLE_PLAY_SHELVES: ReadonlyArray<GooglePlayShelfDefinition> = [
  { id: 3, label: "Lendo agora", status: "reading" },
  { id: 4, label: "Lidos", status: "completed" },
  { id: 2, label: "Quero ler", status: "to_read" },
  { id: 7, label: "Meus e-books", status: "to_read" },
  { id: 0, label: "Favoritos", status: "to_read" },
];

export interface MergedGooglePlayVolume extends GoogleBooksVolumeResult {
  shelfStatus: BookStatus;
}

export interface ParsedReadingPosition {
  lastReadAt: string | null;
  approxPage: number | null;
  hasEpubPosition: boolean;
}

export type BookSyncAction =
  | {
      kind: "insert";
      payload: Omit<Database["public"]["Tables"]["books"]["Insert"], "user_id">;
    }
  | {
      kind: "update";
      bookId: string;
      payload: Database["public"]["Tables"]["books"]["Update"];
    }
  | {
      kind: "noop";
    };

const STATUS_PRECEDENCE: Record<BookStatus, number> = {
  to_read: 1,
  completed: 2,
  reading: 3,
};

const MAX_PAGE_COUNT = 20000;

export function mergeShelfVolumes(
  shelfResponses: ReadonlyArray<{
    shelfStatus: BookStatus;
    volumes: ReadonlyArray<GoogleBooksVolumeResult>;
  }>,
): MergedGooglePlayVolume[] {
  const byId = new Map<string, MergedGooglePlayVolume>();

  for (const { shelfStatus, volumes } of shelfResponses) {
    for (const volume of volumes) {
      const current = byId.get(volume.googleVolumeId);
      if (!current) {
        byId.set(volume.googleVolumeId, {
          ...volume,
          shelfStatus,
        });
        continue;
      }

      const nextStatus =
        STATUS_PRECEDENCE[shelfStatus] > STATUS_PRECEDENCE[current.shelfStatus]
          ? shelfStatus
          : current.shelfStatus;

      byId.set(volume.googleVolumeId, {
        googleVolumeId: current.googleVolumeId,
        title: current.title || volume.title,
        author: current.author || volume.author,
        totalPages: current.totalPages ?? volume.totalPages,
        coverUrl: current.coverUrl ?? volume.coverUrl,
        externalUrl: current.externalUrl ?? volume.externalUrl,
        publishedYear: current.publishedYear ?? volume.publishedYear,
        shelfStatus: nextStatus,
      });
    }
  }

  return Array.from(byId.values());
}

function parseIsoTimestamp(raw: unknown): string | null {
  if (typeof raw !== "string") {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) {
    return null;
  }
  return new Date(ms).toISOString();
}

function extractApproxPageFromMarker(raw: unknown): number | null {
  if (typeof raw !== "string") {
    return null;
  }
  const match = raw.match(/GBS\.PA(\d+)/i);
  if (!match) {
    return null;
  }
  const page = Number(match[1]);
  if (!Number.isInteger(page) || page <= 0 || page > MAX_PAGE_COUNT) {
    return null;
  }
  return page;
}

export function parseReadingPosition(payload: unknown): ParsedReadingPosition {
  if (!payload || typeof payload !== "object") {
    return { lastReadAt: null, approxPage: null, hasEpubPosition: false };
  }

  const record = payload as {
    updated?: unknown;
    gbImagePosition?: unknown;
    gbTextPosition?: unknown;
    epubCfiPosition?: unknown;
  };

  const lastReadAt = parseIsoTimestamp(record.updated);
  const approxPage =
    extractApproxPageFromMarker(record.gbImagePosition) ??
    extractApproxPageFromMarker(record.gbTextPosition);
  const hasEpubPosition =
    typeof record.epubCfiPosition === "string" &&
    record.epubCfiPosition.trim().length > 0;

  return { lastReadAt, approxPage, hasEpubPosition };
}

function isoToDateKey(iso: string | null, fallbackDateKey: string): string {
  if (!iso) {
    return fallbackDateKey;
  }
  const match = iso.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : fallbackDateKey;
}

function isNewerTimestamp(
  candidateIso: string | null,
  currentIso: string | null,
): boolean {
  if (!candidateIso) {
    return false;
  }
  if (!currentIso) {
    return true;
  }
  const candidateMs = Date.parse(candidateIso);
  const currentMs = Date.parse(currentIso);
  if (!Number.isFinite(candidateMs)) {
    return false;
  }
  if (!Number.isFinite(currentMs)) {
    return true;
  }
  return candidateMs > currentMs;
}

export function computeBookSyncAction(params: {
  existing: Book | undefined;
  incoming: MergedGooglePlayVolume;
  readingPosition?: ParsedReadingPosition | null;
  syncedAtIso: string;
  todayDateKey: string;
  defaultCoverColor: string;
}): BookSyncAction {
  const {
    existing,
    incoming,
    readingPosition,
    syncedAtIso,
    todayDateKey,
    defaultCoverColor,
  } = params;

  const hasReadActivity = Boolean(
    readingPosition?.lastReadAt &&
      (readingPosition.approxPage !== null || readingPosition.hasEpubPosition),
  );

  if (!existing) {
    const effectiveStatus: BookStatus =
      incoming.shelfStatus === "to_read" && hasReadActivity
        ? "reading"
        : incoming.shelfStatus;

    const totalPages = incoming.totalPages;
    const rawCurrentPage =
      effectiveStatus === "completed" && totalPages !== null && totalPages > 0
        ? totalPages
        : readingPosition?.approxPage ?? 0;
    const currentPage =
      totalPages !== null && totalPages > 0
        ? Math.min(totalPages, Math.max(0, rawCurrentPage))
        : Math.max(0, rawCurrentPage);

    return {
      kind: "insert",
      payload: {
        title: incoming.title,
        author: incoming.author || null,
        status: effectiveStatus,
        cover_color: defaultCoverColor,
        cover_url: incoming.coverUrl,
        google_volume_id: incoming.googleVolumeId,
        external_url: incoming.externalUrl,
        total_pages: totalPages,
        current_page: currentPage,
        started_at:
          effectiveStatus === "reading"
            ? isoToDateKey(readingPosition?.lastReadAt ?? null, todayDateKey)
            : null,
        finished_at: effectiveStatus === "completed" ? todayDateKey : null,
        last_read_at: readingPosition?.lastReadAt ?? null,
        last_synced_at: syncedAtIso,
      },
    };
  }

  // Preserva sempre: summary, key_takeaways, favorite_quotes, rating, subject_id e cover_color.
  const patch: Database["public"]["Tables"]["books"]["Update"] = {};
  let hasRealChange = false;

  if (!existing.cover_url && incoming.coverUrl) {
    patch.cover_url = incoming.coverUrl;
    hasRealChange = true;
  }

  if (incoming.externalUrl && existing.external_url !== incoming.externalUrl) {
    patch.external_url = incoming.externalUrl;
    hasRealChange = true;
  }

  const effectiveTotalPages = existing.total_pages ?? incoming.totalPages;
  if (existing.total_pages === null && incoming.totalPages !== null) {
    patch.total_pages = incoming.totalPages;
    hasRealChange = true;
  }

  if (!existing.author && incoming.author) {
    patch.author = incoming.author;
    hasRealChange = true;
  }

  let nextStatus: BookStatus = existing.status;
  if (existing.status === "to_read") {
    if (incoming.shelfStatus === "completed") {
      nextStatus = "completed";
    } else if (incoming.shelfStatus === "reading" || hasReadActivity) {
      nextStatus = "reading";
    }
  } else if (
    existing.status === "reading" &&
    incoming.shelfStatus === "completed"
  ) {
    nextStatus = "completed";
  }

  if (nextStatus !== existing.status) {
    patch.status = nextStatus;
    hasRealChange = true;
    if (nextStatus === "reading" && !existing.started_at) {
      patch.started_at = isoToDateKey(
        readingPosition?.lastReadAt ?? null,
        todayDateKey,
      );
    }
    if (nextStatus === "completed" && !existing.finished_at) {
      patch.finished_at = todayDateKey;
    }
  }

  if (
    nextStatus === "completed" &&
    effectiveTotalPages !== null &&
    effectiveTotalPages > 0 &&
    existing.current_page < effectiveTotalPages
  ) {
    patch.current_page = effectiveTotalPages;
    hasRealChange = true;
  } else if (
    readingPosition?.approxPage !== null &&
    readingPosition?.approxPage !== undefined
  ) {
    const clampedPage =
      effectiveTotalPages !== null && effectiveTotalPages > 0
        ? Math.min(effectiveTotalPages, readingPosition.approxPage)
        : readingPosition.approxPage;
    if (clampedPage > existing.current_page) {
      patch.current_page = clampedPage;
      hasRealChange = true;
    }
  }

  if (
    readingPosition?.lastReadAt &&
    isNewerTimestamp(readingPosition.lastReadAt, existing.last_read_at)
  ) {
    patch.last_read_at = readingPosition.lastReadAt;
    hasRealChange = true;
  }

  if (!hasRealChange) {
    return { kind: "noop" };
  }

  patch.last_synced_at = syncedAtIso;
  return {
    kind: "update",
    bookId: existing.id,
    payload: patch,
  };
}
