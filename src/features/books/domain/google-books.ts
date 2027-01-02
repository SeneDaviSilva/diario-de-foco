export interface GoogleBooksVolumeResult {
  googleVolumeId: string;
  title: string;
  author: string;
  totalPages: number | null;
  coverUrl: string | null;
  externalUrl: string | null;
  publishedYear: string | null;
}

interface RawGoogleImageLinks {
  thumbnail?: unknown;
  smallThumbnail?: unknown;
  medium?: unknown;
  large?: unknown;
}

interface RawGoogleVolumeInfo {
  title?: unknown;
  authors?: unknown;
  pageCount?: unknown;
  publishedDate?: unknown;
  imageLinks?: RawGoogleImageLinks;
  infoLink?: unknown;
  canonicalVolumeLink?: unknown;
  previewLink?: unknown;
}

interface RawGoogleVolumeItem {
  id?: unknown;
  volumeInfo?: RawGoogleVolumeInfo;
}

const MAX_URL_LENGTH = 1000;
const MAX_TITLE_LENGTH = 160;
const MAX_AUTHOR_LENGTH = 120;
const MAX_VOLUME_ID_LENGTH = 120;
const MAX_PAGE_COUNT = 20000;

const UPGRADEABLE_HTTP_HOSTS = new Set([
  "books.google.com",
  "books.google.com.br",
  "books.googleusercontent.com",
  "play.google.com",
]);

function truncateText(value: string, maxLength: number): string {
  const normalized = value.trim().replace(/\s+/g, " ");
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return normalized.slice(0, maxLength).trimEnd();
}

export function sanitizeExternalBookUrl(
  raw: string | null | undefined,
): string | null {
  if (typeof raw !== "string") {
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol === "http:") {
    if (!UPGRADEABLE_HTTP_HOSTS.has(parsed.hostname.toLowerCase())) {
      return null;
    }
    parsed.protocol = "https:";
  }

  if (parsed.protocol !== "https:") {
    return null;
  }

  const normalized = parsed.toString();
  if (normalized.length > MAX_URL_LENGTH) {
    return null;
  }

  return normalized;
}

export function normalizeGoogleCoverUrl(imageLinks?: {
  thumbnail?: string;
  smallThumbnail?: string;
  medium?: string;
  large?: string;
}): string | null {
  if (!imageLinks) {
    return null;
  }

  const candidate =
    imageLinks.thumbnail ??
    imageLinks.smallThumbnail ??
    imageLinks.medium ??
    imageLinks.large;

  const sanitized = sanitizeExternalBookUrl(candidate);
  if (!sanitized) {
    return null;
  }

  try {
    const parsed = new URL(sanitized);
    parsed.searchParams.delete("edge");
    const finalUrl = parsed.toString();
    return finalUrl.length <= MAX_URL_LENGTH ? finalUrl : null;
  } catch {
    return null;
  }
}

function readOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function extractPublishedYear(raw: unknown): string | null {
  if (typeof raw !== "string") {
    return null;
  }
  const match = raw.trim().match(/^(\d{4})/);
  return match ? match[1] : null;
}

function extractPageCount(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return null;
  }
  const rounded = Math.round(raw);
  if (rounded <= 0 || rounded > MAX_PAGE_COUNT) {
    return null;
  }
  return rounded;
}

export function parseGoogleBooksSearchResponse(
  payload: unknown,
): GoogleBooksVolumeResult[] {
  if (!payload || typeof payload !== "object") {
    return [];
  }

  const rawItems = (payload as { items?: unknown }).items;
  if (!Array.isArray(rawItems)) {
    return [];
  }

  const seenIds = new Set<string>();
  const results: GoogleBooksVolumeResult[] = [];

  for (const entry of rawItems) {
    if (!entry || typeof entry !== "object") {
      continue;
    }

    const item = entry as RawGoogleVolumeItem;
    const rawId = readOptionalString(item.id);
    const info = item.volumeInfo;
    const rawTitle = readOptionalString(info?.title);

    if (!rawId || !rawTitle || !info) {
      continue;
    }

    const googleVolumeId = rawId.slice(0, MAX_VOLUME_ID_LENGTH);
    if (seenIds.has(googleVolumeId)) {
      continue;
    }
    seenIds.add(googleVolumeId);

    const authors = Array.isArray(info.authors)
      ? info.authors
          .filter((author): author is string => typeof author === "string")
          .map((author) => author.trim())
          .filter((author) => author.length > 0)
          .join(", ")
      : "";

    const rawImageLinks = info.imageLinks;
    const coverUrl = normalizeGoogleCoverUrl(
      rawImageLinks && typeof rawImageLinks === "object"
        ? {
            thumbnail: readOptionalString(rawImageLinks.thumbnail),
            smallThumbnail: readOptionalString(rawImageLinks.smallThumbnail),
            medium: readOptionalString(rawImageLinks.medium),
            large: readOptionalString(rawImageLinks.large),
          }
        : undefined,
    );

    const externalCandidate =
      readOptionalString(info.infoLink) ??
      readOptionalString(info.canonicalVolumeLink) ??
      readOptionalString(info.previewLink);

    results.push({
      googleVolumeId,
      title: truncateText(rawTitle, MAX_TITLE_LENGTH),
      author: truncateText(authors, MAX_AUTHOR_LENGTH),
      totalPages: extractPageCount(info.pageCount),
      coverUrl,
      externalUrl: sanitizeExternalBookUrl(externalCandidate),
      publishedYear: extractPublishedYear(info.publishedDate),
    });
  }

  return results;
}
