import { NextResponse } from "next/server";
import { BOOK_COVER_COLORS } from "@/features/books/constants";
import {
  parseGoogleBooksSearchResponse,
  type GoogleBooksVolumeResult,
} from "@/features/books/domain/google-books";
import {
  computeBookSyncAction,
  GOOGLE_PLAY_SHELVES,
  mergeShelfVolumes,
  parseReadingPosition,
  type MergedGooglePlayVolume,
  type ParsedReadingPosition,
} from "@/features/books/domain/google-play-sync";
import {
  fetchGoogleBooksAuthorizedJson,
  GoogleReconnectRequiredError,
  isGooglePlayOAuthConfigured,
  refreshGoogleAccessToken,
} from "@/features/books/lib/google-oauth-server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { Book } from "@/types/database";

const GOOGLE_BOOKS_MYLIBRARY_BASE = "https://www.googleapis.com/books/v1/mylibrary";
const SHELF_PAGE_SIZE = 40;
const MAX_PAGES_PER_SHELF = 10;
const MAX_READING_POSITIONS_PER_SYNC = 25;
const READING_POSITION_CONCURRENCY = 4;
const TOKEN_EXPIRY_BUFFER_MS = 60_000;

async function fetchAllShelfVolumes(
  shelfId: number,
  accessToken: string,
): Promise<GoogleBooksVolumeResult[]> {
  const volumes: GoogleBooksVolumeResult[] = [];

  for (let page = 0; page < MAX_PAGES_PER_SHELF; page += 1) {
    const startIndex = page * SHELF_PAGE_SIZE;
    const url = new URL(
      `${GOOGLE_BOOKS_MYLIBRARY_BASE}/bookshelves/${shelfId}/volumes`,
    );
    url.searchParams.set("maxResults", String(SHELF_PAGE_SIZE));
    url.searchParams.set("startIndex", String(startIndex));
    url.searchParams.set("projection", "full");

    const { status, data } = await fetchGoogleBooksAuthorizedJson(
      url.toString(),
      accessToken,
    );

    if (status === 404 || status === 403 || !data) {
      break;
    }

    const batch = parseGoogleBooksSearchResponse(data);
    volumes.push(...batch);

    const totalItems = Number(
      (data as { totalItems?: unknown }).totalItems ?? batch.length,
    );
    if (batch.length < SHELF_PAGE_SIZE || startIndex + batch.length >= totalItems) {
      break;
    }
  }

  return volumes;
}

function selectVolumesForReadingPosition(
  volumes: ReadonlyArray<MergedGooglePlayVolume>,
  existingByGoogleId: ReadonlyMap<string, Book>,
): MergedGooglePlayVolume[] {
  const prioritized = [...volumes].sort((a, b) => {
    const existingA = existingByGoogleId.get(a.googleVolumeId);
    const existingB = existingByGoogleId.get(b.googleVolumeId);

    const score = (
      vol: MergedGooglePlayVolume,
      existing: Book | undefined,
    ): number => {
      if (vol.shelfStatus === "reading" || existing?.status === "reading") {
        return 4;
      }
      if (!existing) {
        return 3;
      }
      if (!existing.last_read_at) {
        return 2;
      }
      if (vol.shelfStatus === "completed" || existing.status === "completed") {
        return 0;
      }
      return 1;
    };

    return score(b, existingB) - score(a, existingA);
  });

  return prioritized.slice(0, MAX_READING_POSITIONS_PER_SYNC);
}

async function fetchReadingPositionsWithLimit(
  volumes: ReadonlyArray<MergedGooglePlayVolume>,
  accessToken: string,
): Promise<Map<string, ParsedReadingPosition>> {
  const results = new Map<string, ParsedReadingPosition>();
  let cursor = 0;

  async function worker() {
    while (cursor < volumes.length) {
      const currentIndex = cursor;
      cursor += 1;
      const volume = volumes[currentIndex];
      const url = `${GOOGLE_BOOKS_MYLIBRARY_BASE}/readingpositions/${encodeURIComponent(volume.googleVolumeId)}`;

      const { data } = await fetchGoogleBooksAuthorizedJson(url, accessToken);
      if (data) {
        results.set(volume.googleVolumeId, parseReadingPosition(data));
      }
    }
  }

  const workerCount = Math.min(READING_POSITION_CONCURRENCY, volumes.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}

export async function POST() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase não configurado." },
      { status: 503 },
    );
  }

  if (!isGooglePlayOAuthConfigured()) {
    return NextResponse.json(
      {
        error:
          "Configure GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no servidor para sincronizar.",
      },
      { status: 503 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Sessão necessária para sincronizar livros." },
      { status: 401 },
    );
  }

  const { data: connection, error: connError } = await supabase
    .from("google_books_connections")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (connError) {
    console.error("[google-books-sync-conn]", connError);
    return NextResponse.json(
      { error: "Não foi possível ler sua conexão com o Google Play Livros." },
      { status: 500 },
    );
  }

  if (!connection) {
    return NextResponse.json(
      {
        error: "Conecte sua conta Google Play Livros antes de sincronizar.",
        needsReconnect: true,
      },
      { status: 400 },
    );
  }

  try {
    let accessToken = connection.access_token;
    const expiresMs = Date.parse(connection.expires_at);
    const shouldRefresh =
      !Number.isFinite(expiresMs) ||
      expiresMs - Date.now() <= TOKEN_EXPIRY_BUFFER_MS;

    if (shouldRefresh) {
      if (!connection.refresh_token) {
        throw new GoogleReconnectRequiredError();
      }

      const refreshed = await refreshGoogleAccessToken(connection.refresh_token);
      accessToken = refreshed.accessToken;

      await supabase
        .from("google_books_connections")
        .update({
          access_token: refreshed.accessToken,
          refresh_token: refreshed.refreshToken ?? connection.refresh_token,
          expires_at: refreshed.expiresAtIso,
          scope: refreshed.scope,
        })
        .eq("user_id", user.id);
    }

    const shelfResponses: Array<{
      shelfStatus: (typeof GOOGLE_PLAY_SHELVES)[number]["status"];
      volumes: GoogleBooksVolumeResult[];
    }> = [];

    for (const shelf of GOOGLE_PLAY_SHELVES) {
      const volumes = await fetchAllShelfVolumes(shelf.id, accessToken);
      shelfResponses.push({ shelfStatus: shelf.status, volumes });
    }

    const mergedVolumes = mergeShelfVolumes(shelfResponses);

    const { data: existingBooks, error: booksError } = await supabase
      .from("books")
      .select("*")
      .is("deleted_at", null);

    if (booksError) {
      throw booksError;
    }

    const existingByGoogleId = new Map<string, Book>();
    for (const book of existingBooks ?? []) {
      if (book.google_volume_id) {
        existingByGoogleId.set(book.google_volume_id, book);
      }
    }

    const positionTargets = selectVolumesForReadingPosition(
      mergedVolumes,
      existingByGoogleId,
    );
    const readingPositions = await fetchReadingPositionsWithLimit(
      positionTargets,
      accessToken,
    );

    const syncedAtIso = new Date().toISOString();
    const todayDateKey = syncedAtIso.slice(0, 10);

    let imported = 0;
    let updated = 0;
    let colorCursor = (existingBooks ?? []).length;

    for (const volume of mergedVolumes) {
      const existing = existingByGoogleId.get(volume.googleVolumeId);
      const readingPosition = readingPositions.get(volume.googleVolumeId) ?? null;
      const defaultCoverColor =
        BOOK_COVER_COLORS[colorCursor % BOOK_COVER_COLORS.length].hex;

      const action = computeBookSyncAction({
        existing,
        incoming: volume,
        readingPosition,
        syncedAtIso,
        todayDateKey,
        defaultCoverColor,
      });

      if (action.kind === "insert") {
        const { error: insertError } = await supabase.from("books").insert({
          user_id: user.id,
          ...action.payload,
        });

        if (!insertError) {
          imported += 1;
          colorCursor += 1;
        } else if (insertError.code !== "23505") {
          console.error("[google-books-sync-insert]", insertError);
        }
      } else if (action.kind === "update") {
        const { error: updateError } = await supabase
          .from("books")
          .update(action.payload)
          .eq("id", action.bookId);

        if (!updateError) {
          updated += 1;
        } else {
          console.error("[google-books-sync-update]", updateError);
        }
      }
    }

    await supabase
      .from("google_books_connections")
      .update({ last_synced_at: syncedAtIso })
      .eq("user_id", user.id);

    return NextResponse.json({
      imported,
      updated,
      totalFound: mergedVolumes.length,
      readingPositionsChecked: readingPositions.size,
      lastSyncedAt: syncedAtIso,
    });
  } catch (err) {
    if (err instanceof GoogleReconnectRequiredError) {
      return NextResponse.json(
        { error: err.message, needsReconnect: true },
        { status: 401 },
      );
    }

    console.error("[google-books-sync]", err);
    return NextResponse.json(
      {
        error:
          "Não foi possível sincronizar com o Google Play Livros agora. Tente novamente.",
      },
      { status: 502 },
    );
  }
}
