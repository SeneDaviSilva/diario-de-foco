import { describe, expect, it } from "vitest";
import {
  normalizeGoogleCoverUrl,
  parseGoogleBooksSearchResponse,
  sanitizeExternalBookUrl,
} from "./google-books";

describe("google-books domain", () => {
  it("sanitizes external URLs and only upgrades trusted Google hosts from http", () => {
    expect(
      sanitizeExternalBookUrl("http://books.google.com/books?id=abc123"),
    ).toBe("https://books.google.com/books?id=abc123");

    expect(
      sanitizeExternalBookUrl("https://play.google.com/store/books/details?id=1"),
    ).toBe("https://play.google.com/store/books/details?id=1");

    expect(sanitizeExternalBookUrl("http://example.com/book")).toBeNull();
    expect(sanitizeExternalBookUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeExternalBookUrl("data:text/html,<script>1</script>")).toBeNull();
    expect(sanitizeExternalBookUrl(`https://books.google.com/${"a".repeat(1000)}`)).toBeNull();
    expect(sanitizeExternalBookUrl("")).toBeNull();
    expect(sanitizeExternalBookUrl(null)).toBeNull();
  });

  it("normalizes Google Books cover URLs to https without edge=curl", () => {
    expect(
      normalizeGoogleCoverUrl({
        thumbnail:
          "http://books.google.com/books/content?id=xyz&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api",
        smallThumbnail:
          "http://books.google.com/books/content?id=xyz&zoom=5&edge=curl",
      }),
    ).toBe(
      "https://books.google.com/books/content?id=xyz&printsec=frontcover&img=1&zoom=1&source=gbs_api",
    );

    expect(
      normalizeGoogleCoverUrl({
        smallThumbnail: "https://books.googleusercontent.com/cover?id=1&edge=curl",
      }),
    ).toBe("https://books.googleusercontent.com/cover?id=1");

    expect(
      normalizeGoogleCoverUrl({
        thumbnail: "http://evil.example/cover.jpg",
      }),
    ).toBeNull();

    expect(normalizeGoogleCoverUrl(undefined)).toBeNull();
  });

  it("parses, truncates, deduplicates, and defends against malformed search payloads", () => {
    const longTitle = `T${"a".repeat(200)}`;
    const longAuthor = `Autor ${"Sobrenome ".repeat(20)}`;

    const items = parseGoogleBooksSearchResponse({
      items: [
        {
          id: "vol-1",
          volumeInfo: {
            title: "  Entendendo   Algoritmos ",
            authors: ["Aditya Y. Bhargava", ""],
            pageCount: 264,
            publishedDate: "2017-04-01",
            imageLinks: {
              thumbnail:
                "http://books.google.com/books/content?id=vol-1&zoom=1&edge=curl",
            },
            infoLink: "http://books.google.com/books?id=vol-1",
          },
        },
        {
          id: "vol-1",
          volumeInfo: {
            title: "Duplicado",
          },
        },
        {
          id: "vol-2",
          volumeInfo: {
            title: longTitle,
            authors: [longAuthor],
            pageCount: 50000,
            publishedDate: "2024",
            previewLink: "javascript:alert(1)",
          },
        },
        {
          id: "",
          volumeInfo: { title: "Sem ID" },
        },
        {
          id: "vol-no-title",
          volumeInfo: {},
        },
        null,
      ],
    });

    expect(items).toHaveLength(2);
    expect(items[0]).toEqual({
      googleVolumeId: "vol-1",
      title: "Entendendo Algoritmos",
      author: "Aditya Y. Bhargava",
      totalPages: 264,
      coverUrl: "https://books.google.com/books/content?id=vol-1&zoom=1",
      externalUrl: "https://books.google.com/books?id=vol-1",
      publishedYear: "2017",
    });

    expect(items[1].googleVolumeId).toBe("vol-2");
    expect(items[1].title.length).toBe(160);
    expect(items[1].author.length).toBeLessThanOrEqual(120);
    expect(items[1].totalPages).toBeNull();
    expect(items[1].coverUrl).toBeNull();
    expect(items[1].externalUrl).toBeNull();
    expect(items[1].publishedYear).toBe("2024");

    expect(parseGoogleBooksSearchResponse(null)).toEqual([]);
    expect(parseGoogleBooksSearchResponse({})).toEqual([]);
    expect(parseGoogleBooksSearchResponse({ items: "invalid" })).toEqual([]);
  });
});
