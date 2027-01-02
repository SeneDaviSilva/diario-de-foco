import { NextResponse, type NextRequest } from "next/server";
import { parseGoogleBooksSearchResponse } from "@/features/books/domain/google-books";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

const GOOGLE_BOOKS_API_URL = "https://www.googleapis.com/books/v1/volumes";
const MAX_QUERY_LENGTH = 120;
const REQUEST_TIMEOUT_MS = 8000;

export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase não configurado." },
      { status: 503 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Sessão necessária para buscar livros." },
      { status: 401 },
    );
  }

  const rawQuery = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (rawQuery.length < 2) {
    return NextResponse.json({ items: [] });
  }

  const query = rawQuery.slice(0, MAX_QUERY_LENGTH);
  const endpoint = new URL(GOOGLE_BOOKS_API_URL);
  endpoint.searchParams.set("q", query);
  endpoint.searchParams.set("maxResults", "8");
  endpoint.searchParams.set("printType", "books");
  endpoint.searchParams.set("projection", "lite");

  const apiKey = process.env.GOOGLE_BOOKS_API_KEY?.trim();
  if (apiKey) {
    endpoint.searchParams.set("key", apiKey);
  }

  try {
    const response = await fetch(endpoint, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });

    if (!response.ok) {
      if (response.status === 429) {
        return NextResponse.json(
          {
            error:
              "Limite temporário da busca do Google Books atingido. Tente em instantes.",
          },
          { status: 429 },
        );
      }

      return NextResponse.json(
        {
          error:
            "Não foi possível consultar o Google Books agora. Tente novamente.",
        },
        { status: 502 },
      );
    }

    const payload: unknown = await response.json();
    const items = parseGoogleBooksSearchResponse(payload);
    return NextResponse.json({ items });
  } catch (err) {
    console.error("[google-books-search]", err);
    return NextResponse.json(
      {
        error:
          "Tempo esgotado ou falha ao consultar o Google Books. Tente novamente.",
      },
      { status: 502 },
    );
  }
}
