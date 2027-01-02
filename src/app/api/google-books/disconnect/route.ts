import { NextResponse } from "next/server";
import { revokeGoogleToken } from "@/features/books/lib/google-oauth-server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export async function DELETE() {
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

  const { data: connection } = await supabase
    .from("google_books_connections")
    .select("access_token, refresh_token")
    .eq("user_id", user.id)
    .maybeSingle();

  const tokenToRevoke = connection?.refresh_token ?? connection?.access_token;
  if (tokenToRevoke) {
    await revokeGoogleToken(tokenToRevoke);
  }

  const { error } = await supabase
    .from("google_books_connections")
    .delete()
    .eq("user_id", user.id);

  if (error) {
    console.error("[google-books-disconnect]", error);
    return NextResponse.json(
      { error: "Não foi possível desconectar sua conta Google agora." },
      { status: 500 },
    );
  }

  return NextResponse.json({ disconnected: true });
}
