import { NextResponse, type NextRequest } from "next/server";
import {
  buildGoogleAuthorizeUrl,
  GOOGLE_OAUTH_STATE_COOKIE,
  isGooglePlayOAuthConfigured,
} from "@/features/books/lib/google-oauth-server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/login?erro=link_invalido`);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(`${origin}/login?next=%2Fmaterias`);
  }

  if (!isGooglePlayOAuthConfigured()) {
    return NextResponse.redirect(
      `${origin}/materias?tab=livros&google_books=unconfigured`,
    );
  }

  const state = crypto.randomUUID();
  const authorizeUrl = buildGoogleAuthorizeUrl({ origin, state });
  const response = NextResponse.redirect(authorizeUrl);

  response.cookies.set(GOOGLE_OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/google-books",
    maxAge: 600,
  });

  return response;
}
