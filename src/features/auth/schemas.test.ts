import { describe, expect, it } from "vitest";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "./schemas";

describe("loginSchema", () => {
  it("accepts valid credentials", () => {
    expect(
      loginSchema.safeParse({
        email: "estudante@exemplo.com",
        password: "secret",
      }).success,
    ).toBe(true);
  });

  it("rejects invalid email and short password", () => {
    expect(
      loginSchema.safeParse({ email: "invalido", password: "123" }).success,
    ).toBe(false);
  });
});

describe("registerSchema", () => {
  it("accepts valid registration data", () => {
    expect(
      registerSchema.safeParse({
        fullName: "Maria Silva",
        email: "maria@exemplo.com",
        password: "password123",
        confirmPassword: "password123",
      }).success,
    ).toBe(true);
  });

  it("rejects mismatched passwords", () => {
    const result = registerSchema.safeParse({
      fullName: "Maria Silva",
      email: "maria@exemplo.com",
      password: "password123",
      confirmPassword: "differentPassword",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toContain("confirmPassword");
    }
  });
});

describe("forgotPasswordSchema", () => {
  it("validates email format", () => {
    expect(
      forgotPasswordSchema.safeParse({ email: "maria@exemplo.com" }).success,
    ).toBe(true);
    expect(
      forgotPasswordSchema.safeParse({ email: "sem-arroba" }).success,
    ).toBe(false);
  });
});

describe("resetPasswordSchema", () => {
  it("accepts matching passwords with at least 6 chars", () => {
    expect(
      resetPasswordSchema.safeParse({
        password: "novaSenha1",
        confirmPassword: "novaSenha1",
      }).success,
    ).toBe(true);
  });

  it("rejects short or mismatched passwords", () => {
    expect(
      resetPasswordSchema.safeParse({
        password: "123",
        confirmPassword: "123",
      }).success,
    ).toBe(false);

    expect(
      resetPasswordSchema.safeParse({
        password: "novaSenha1",
        confirmPassword: "novaSenha2",
      }).success,
    ).toBe(false);
  });
});
