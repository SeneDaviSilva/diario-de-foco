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

export function sanitizeNextPath(next: string | null | undefined): string {
  if (!next) {
    return "/";
  }

  const trimmed = next.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return "/";
  }

  return trimmed;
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
