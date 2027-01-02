export const GOOGLE_BOOKS_SCOPE = "https://www.googleapis.com/auth/books";
export const GOOGLE_OAUTH_STATE_COOKIE = "df_google_books_state";

const GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const GOOGLE_REVOKE_ENDPOINT = "https://oauth2.googleapis.com/revoke";
const OAUTH_TIMEOUT_MS = 10000;

export class GoogleReconnectRequiredError extends Error {
  constructor(
    message = "Sua conexão com o Google Play Livros expirou. Reconecte sua conta.",
  ) {
    super(message);
    this.name = "GoogleReconnectRequiredError";
  }
}

export interface GoogleTokenPayload {
  accessToken: string;
  refreshToken: string | null;
  expiresAtIso: string;
  scope: string;
}

export function isGooglePlayOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim(),
  );
}

export function getGoogleOAuthConfig(): {
  clientId: string;
  clientSecret: string;
} {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    throw new Error(
      "GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET não estão configurados no servidor.",
    );
  }

  return { clientId, clientSecret };
}

export function getGoogleCallbackUrl(origin: string): string {
  return `${origin}/api/google-books/callback`;
}

export function buildGoogleAuthorizeUrl(params: {
  origin: string;
  state: string;
}): string {
  const { clientId } = getGoogleOAuthConfig();
  const url = new URL(GOOGLE_AUTH_ENDPOINT);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", getGoogleCallbackUrl(params.origin));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GOOGLE_BOOKS_SCOPE);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("state", params.state);
  return url.toString();
}

function parseTokenResponse(raw: unknown): GoogleTokenPayload {
  if (!raw || typeof raw !== "object") {
    throw new Error("Resposta inválida do servidor OAuth do Google.");
  }

  const record = raw as {
    access_token?: unknown;
    refresh_token?: unknown;
    expires_in?: unknown;
    scope?: unknown;
  };

  if (typeof record.access_token !== "string" || !record.access_token.trim()) {
    throw new Error("Token de acesso ausente na resposta do Google.");
  }

  const expiresInSeconds =
    typeof record.expires_in === "number" && Number.isFinite(record.expires_in)
      ? Math.max(60, Math.round(record.expires_in))
      : 3600;

  return {
    accessToken: record.access_token,
    refreshToken:
      typeof record.refresh_token === "string" && record.refresh_token.trim()
        ? record.refresh_token
        : null,
    expiresAtIso: new Date(Date.now() + expiresInSeconds * 1000).toISOString(),
    scope:
      typeof record.scope === "string" && record.scope.trim()
        ? record.scope
        : GOOGLE_BOOKS_SCOPE,
  };
}

export async function exchangeGoogleAuthCode(params: {
  code: string;
  origin: string;
}): Promise<GoogleTokenPayload> {
  const { clientId, clientSecret } = getGoogleOAuthConfig();

  const body = new URLSearchParams({
    code: params.code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: getGoogleCallbackUrl(params.origin),
    grant_type: "authorization_code",
  });

  const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(OAUTH_TIMEOUT_MS),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Falha ao concluir a autenticação com o Google.");
  }

  return parseTokenResponse(await response.json());
}

export async function refreshGoogleAccessToken(
  refreshToken: string,
): Promise<GoogleTokenPayload> {
  const { clientId, clientSecret } = getGoogleOAuthConfig();

  const body = new URLSearchParams({
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "refresh_token",
  });

  const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(OAUTH_TIMEOUT_MS),
    cache: "no-store",
  });

  const payload = (await response.json().catch(() => null)) as {
    error?: unknown;
  } | null;

  if (!response.ok) {
    const errorCode =
      typeof payload?.error === "string" ? payload.error : "";
    if (
      response.status === 400 ||
      response.status === 401 ||
      errorCode === "invalid_grant"
    ) {
      throw new GoogleReconnectRequiredError();
    }
    throw new Error("Não foi possível renovar a sessão do Google.");
  }

  return parseTokenResponse(payload);
}

export async function revokeGoogleToken(token: string): Promise<void> {
  try {
    const body = new URLSearchParams({ token });
    await fetch(GOOGLE_REVOKE_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
  } catch {
    // Revogação remota é melhor esforço; conexão local sempre será removida.
  }
}

export async function fetchGoogleBooksAuthorizedJson(
  url: string,
  accessToken: string,
): Promise<{ status: number; data: unknown | null }> {
  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(OAUTH_TIMEOUT_MS),
    cache: "no-store",
  });

  if (response.status === 401) {
    throw new GoogleReconnectRequiredError();
  }

  if (!response.ok) {
    return { status: response.status, data: null };
  }

  const data: unknown = await response.json().catch(() => null);
  return { status: response.status, data };
}
