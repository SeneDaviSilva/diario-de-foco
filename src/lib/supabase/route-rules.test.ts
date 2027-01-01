import { describe, expect, it } from "vitest";
import {
  getAuthRedirect,
  isAuthRoute,
  isPublicRoute,
  sanitizeNextPath,
} from "./route-rules";

describe("isAuthRoute", () => {
  it("identifies auth routes and subpaths", () => {
    expect(isAuthRoute("/login")).toBe(true);
    expect(isAuthRoute("/cadastro")).toBe(true);
    expect(isAuthRoute("/esqueci-senha")).toBe(true);
    expect(isAuthRoute("/redefinir-senha")).toBe(true);
    expect(isAuthRoute("/login/ajuda")).toBe(true);
  });

  it("returns false for protected routes", () => {
    expect(isAuthRoute("/")).toBe(false);
    expect(isAuthRoute("/tarefas")).toBe(false);
    expect(isAuthRoute("/auth/callback")).toBe(false);
  });
});

describe("isPublicRoute", () => {
  it("includes auth routes and callback route", () => {
    expect(isPublicRoute("/login")).toBe(true);
    expect(isPublicRoute("/auth/callback")).toBe(true);
    expect(isPublicRoute("/foco")).toBe(false);
  });
});

describe("sanitizeNextPath", () => {
  it("allows safe relative paths including query strings and hashes", () => {
    expect(sanitizeNextPath("/tarefas")).toBe("/tarefas");
    expect(sanitizeNextPath("/foco?tarefa=123")).toBe("/foco?tarefa=123");
    expect(sanitizeNextPath("/foco?tarefa=123#topo")).toBe(
      "/foco?tarefa=123#topo",
    );
    expect(sanitizeNextPath("  /diario  ")).toBe("/diario");
  });

  it("falls back to root for missing, external, backslash, or control-char URLs", () => {
    expect(sanitizeNextPath(null)).toBe("/");
    expect(sanitizeNextPath(undefined)).toBe("/");
    expect(sanitizeNextPath("")).toBe("/");
    expect(sanitizeNextPath("//evil.com")).toBe("/");
    expect(sanitizeNextPath("///evil.com")).toBe("/");
    expect(sanitizeNextPath("/\\evil.com")).toBe("/");
    expect(sanitizeNextPath("/\\@evil.com")).toBe("/");
    expect(sanitizeNextPath("/foo\\bar")).toBe("/");
    expect(sanitizeNextPath("/ok\r\nSet-Cookie: a=1")).toBe("/");
    expect(sanitizeNextPath("/ok\t/path")).toBe("/");
    expect(sanitizeNextPath("/ok\u0000")).toBe("/");
    expect(sanitizeNextPath("https://evil.com")).toBe("/");
    expect(sanitizeNextPath("tarefas")).toBe("/");
  });
});

describe("getAuthRedirect", () => {
  it("redirects unauthenticated users from protected routes to login", () => {
    expect(getAuthRedirect("/", false)).toBe("/login");
    expect(getAuthRedirect("/tarefas", false)).toBe(
      "/login?next=%2Ftarefas",
    );
    expect(getAuthRedirect("/foco", false)).toBe("/login?next=%2Ffoco");
  });

  it("allows unauthenticated users on public routes", () => {
    expect(getAuthRedirect("/login", false)).toBeNull();
    expect(getAuthRedirect("/cadastro", false)).toBeNull();
    expect(getAuthRedirect("/esqueci-senha", false)).toBeNull();
    expect(getAuthRedirect("/auth/callback", false)).toBeNull();
  });

  it("redirects authenticated users away from login, register, and forgot password", () => {
    expect(getAuthRedirect("/login", true)).toBe("/");
    expect(getAuthRedirect("/cadastro", true)).toBe("/");
    expect(getAuthRedirect("/esqueci-senha", true)).toBe("/");
  });

  it("keeps authenticated users on reset password page", () => {
    expect(getAuthRedirect("/redefinir-senha", true)).toBeNull();
  });

  it("allows authenticated users on app routes", () => {
    expect(getAuthRedirect("/", true)).toBeNull();
    expect(getAuthRedirect("/materias", true)).toBeNull();
  });
});
