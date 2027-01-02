import { NextResponse } from "next/server";
import { isGooglePlayOAuthConfigured } from "@/features/books/lib/google-oauth-server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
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
      { error: "Sessão necessária." },
      { status: 401 },
    );
  }

  if (!isGooglePlayOAuthConfigured()) {
    return NextResponse.json({
      configured: false,
      connected: false,
      lastSyncedAt: null,
      needsReconnect: false,
    });
  }

  const { data, error } = await supabase
    .from("google_books_connections")
    .select("expires_at, refresh_token, last_synced_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("[google-books-status]", error);
    return NextResponse.json(
      {
        error:
          "Não foi possível verificar o status do Google Play Livros. Confira se a migration mais recente foi aplicada.",
      },
      { status: 500 },
    );
  }

  if (!data) {
    return NextResponse.json({
      configured: true,
      connected: false,
      lastSyncedAt: null,
      needsReconnect: false,
    });
  }

  const expiresMs = Date.parse(data.expires_at);
  const isExpired = !Number.isFinite(expiresMs) || expiresMs <= Date.now();
  const needsReconnect = !data.refresh_token && isExpired;

  return NextResponse.json({
    configured: true,
    connected: true,
    lastSyncedAt: data.last_synced_at,
    needsReconnect,
  });
}
