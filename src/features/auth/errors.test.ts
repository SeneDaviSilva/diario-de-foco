import { describe, expect, it } from "vitest";
import { translateAuthError } from "./errors";

describe("translateAuthError", () => {
  it("translates known Supabase error messages to Portuguese", () => {
    expect(translateAuthError("Invalid login credentials")).toBe(
      "E-mail ou senha incorretos.",
    );
    expect(translateAuthError("Email not confirmed")).toMatch(
      /confirme seu e-mail/i,
    );
    expect(translateAuthError("User already registered")).toMatch(
      /já existe uma conta/i,
    );
    expect(translateAuthError("Auth session missing!")).toMatch(/expirou/i);
    expect(
      translateAuthError("New password should be different from the old password."),
    ).toMatch(/diferente da senha atual/i);
  });

  it("returns friendly fallback for unknown or empty messages", () => {
    expect(translateAuthError(null)).toMatch(/não foi possível concluir/i);
    expect(translateAuthError("Some unexpected error")).toMatch(
      /ocorreu um erro na autenticação/i,
    );
  });
});
