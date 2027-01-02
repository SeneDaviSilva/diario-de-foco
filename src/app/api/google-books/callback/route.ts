import { NextResponse, type NextRequest } from "next/server";
import {
  exchangeGoogleAuthCode,
  GOOGLE_OAUTH_STATE_COOKIE,
  isGooglePlayOAuthConfigured,
} from "@/features/books/lib/google-oauth-server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

function redirectWithClearedState(url: string): NextResponse {
  const response = NextResponse.redirect(url);
  response.cookies.set(GOOGLE_OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/google-books",
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const errorParam = searchParams.get("error");
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const cookieState = request.cookies.get(GOOGLE_OAUTH_STATE_COOKIE)?.value;

  if (!isSupabaseConfigured()) {
    return redirectWithClearedState(`${origin}/login?erro=link_invalido`);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirectWithClearedState(`${origin}/login?next=%2Fmaterias`);
  }

  if (!isGooglePlayOAuthConfigured()) {
    return redirectWithClearedState(
      `${origin}/materias?tab=livros&google_books=unconfigured`,
    );
  }

  if (errorParam) {
    return redirectWithClearedState(
      `${origin}/materias?tab=livros&google_books=cancelled`,
    );
  }

  if (!code || !state || !cookieState || state !== cookieState) {
    return redirectWithClearedState(
      `${origin}/materias?tab=livros&google_books=error`,
    );
  }

  try {
    const tokens = await exchangeGoogleAuthCode({ code, origin });

    const { data: existing } = await supabase
      .from("google_books_connections")
      .select("refresh_token")
      .eq("user_id", user.id)
      .maybeSingle();

    const { error: upsertError } = await supabase
      .from("google_books_connections")
      .upsert(
        {
          user_id: user.id,
          access_token: tokens.accessToken,
          refresh_token: tokens.refreshToken ?? existing?.refresh_token ?? null,
          expires_at: tokens.expiresAtIso,
          scope: tokens.scope,
        },
        { onConflict: "user_id" },
      );

    if (upsertError) {
      console.error("[google-books-callback-upsert]", upsertError);
      return redirectWithClearedState(
        `${origin}/materias?tab=livros&google_books=error`,
      );
    }

    return redirectWithClearedState(
      `${origin}/materias?tab=livros&google_books=connected`,
    );
  } catch (err) {
    console.error("[google-books-callback]", err);
    return redirectWithClearedState(
      `${origin}/materias?tab=livros&google_books=error`,
    );
  }
}
