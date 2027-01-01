export const AUTH_ROUTES = [
  "/login",
  "/cadastro",
  "/esqueci-senha",
  "/redefinir-senha",
] as const;

const RESET_PASSWORD_ROUTE = "/redefinir-senha";
const AUTH_CALLBACK_ROUTE = "/auth/callback";

export function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

export function isPublicRoute(pathname: string): boolean {
  if (isAuthRoute(pathname)) {
    return true;
  }

  return (
    pathname === AUTH_CALLBACK_ROUTE ||
    pathname.startsWith(`${AUTH_CALLBACK_ROUTE}/`)
  );
}

const SAFE_ORIGIN = "https://diario-de-foco.invalid";
const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/;

export function sanitizeNextPath(next: string | null | undefined): string {
  if (!next || CONTROL_CHARS_REGEX.test(next)) {
    return "/";
  }

  const trimmed = next.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\")
  ) {
    return "/";
  }

  try {
    const parsed = new URL(trimmed, SAFE_ORIGIN);
    if (
      parsed.origin !== SAFE_ORIGIN ||
      !parsed.pathname.startsWith("/") ||
      parsed.pathname.startsWith("//")
    ) {
      return "/";
    }

    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/";
  }
}

export function getAuthRedirect(
  pathname: string,
  isAuthenticated: boolean,
): string | null {
  if (!isAuthenticated) {
    if (isPublicRoute(pathname)) {
      return null;
    }

    if (pathname === "/") {
      return "/login";
    }

    return `/login?next=${encodeURIComponent(pathname)}`;
  }

  if (
    pathname === RESET_PASSWORD_ROUTE ||
    pathname.startsWith(`${RESET_PASSWORD_ROUTE}/`)
  ) {
    return null;
  }

  if (isAuthRoute(pathname)) {
    return "/";
  }

  return null;
}
