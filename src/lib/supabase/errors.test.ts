import { describe, expect, it } from "vitest";
import { formatSupabaseError } from "./errors";

describe("formatSupabaseError", () => {
  it("explains missing tables for PGRST205 and 42P01", () => {
    expect(
      formatSupabaseError(
        { code: "PGRST205", message: "Could not find the table 'public.subjects'" },
        "Erro",
      ),
    ).toMatch(/01_schema\.sql/i);

    expect(
      formatSupabaseError(
        { code: "42P01", message: 'relation "public.tasks" does not exist' },
        "Erro",
      ),
    ).toMatch(/01_schema\.sql/i);
  });

  it("explains RLS permission errors for 42501", () => {
    expect(
      formatSupabaseError(
        {
          code: "42501",
          message: "new row violates row-level security policy for table subjects",
        },
        "Erro",
      ),
    ).toMatch(/02_rls\.sql/i);
  });

  it("explains network and auth key errors", () => {
    expect(
      formatSupabaseError(new Error("Failed to fetch"), "Erro"),
    ).toMatch(/conectar ao supabase/i);

    expect(
      formatSupabaseError({ code: "PGRST301", message: "JWT expired" }, "Erro"),
    ).toMatch(/sessão ou chave/i);
  });

  it("explains missing performance RPCs with 09_performance_and_rls.sql", () => {
    expect(
      formatSupabaseError(
        {
          code: "PGRST202",
          message: "Could not find the function public.get_dashboard_summary",
        },
        "Erro",
      ),
    ).toMatch(/09_performance_and_rls\.sql/i);

    expect(
      formatSupabaseError(
        {
          code: "42883",
          message: "function public.list_journal_sessions_page does not exist",
        },
        "Erro",
      ),
    ).toMatch(/09_performance_and_rls\.sql/i);
  });

  it("explains missing atomic operation RPCs with 08_atomic_operations_rpc.sql", () => {
    expect(
      formatSupabaseError(
        {
          code: "PGRST202",
          message: "Could not find the function public.reorder_tasks_atomic",
        },
        "Erro",
      ),
    ).toMatch(/08_atomic_operations_rpc\.sql/i);

    expect(
      formatSupabaseError(
        {
          code: "42883",
          message:
            "function public.create_subject_group_with_subjects does not exist",
        },
        "Erro",
      ),
    ).toMatch(/08_atomic_operations_rpc\.sql/i);
  });

  it("explains missing delete_subject_atomic RPC with 07_delete_subject_rpc.sql", () => {
    expect(
      formatSupabaseError(
        {
          code: "PGRST202",
          message:
            "Could not find the function public.delete_subject_atomic(p_delete_sessions, p_subject_id)",
        },
        "Erro",
      ),
    ).toMatch(/07_delete_subject_rpc\.sql/i);

    expect(
      formatSupabaseError(
        {
          code: "42883",
          message: "function public.delete_subject_atomic(uuid, boolean) does not exist",
        },
        "Erro",
      ),
    ).toMatch(/07_delete_subject_rpc\.sql/i);
  });

  it("explains missing books table with 06_books.sql", () => {
    expect(
      formatSupabaseError(
        { code: "PGRST205", message: "Could not find the table 'public.books'" },
        "Erro",
      ),
    ).toMatch(/06_books\.sql/i);

    expect(
      formatSupabaseError(
        { code: "42P01", message: 'relation "public.books" does not exist' },
        "Erro",
      ),
    ).toMatch(/06_books\.sql/i);
  });

  it("explains missing position column with 05_subject_ordering.sql", () => {
    expect(
      formatSupabaseError(
        { code: "42703", message: 'column subjects.position does not exist' },
        "Erro",
      ),
    ).toMatch(/05_subject_ordering\.sql/i);

    expect(
      formatSupabaseError(
        {
          code: "PGRST204",
          message: "Could not find the 'position' column of 'subjects'",
        },
        "Erro",
      ),
    ).toMatch(/05_subject_ordering\.sql/i);
  });

  it("includes code and message in fallback for PostgrestError objects", () => {
    expect(
      formatSupabaseError(
        { code: "XX000", message: "Internal error" },
        "Falha ao salvar",
      ),
    ).toBe("Falha ao salvar (XX000: Internal error)");
  });

  it("returns plain fallback for unknown values", () => {
    expect(formatSupabaseError(null, "Falha genérica")).toBe("Falha genérica");
  });
});
