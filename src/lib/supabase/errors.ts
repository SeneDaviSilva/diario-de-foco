interface ErrorLike {
  code?: unknown;
  message?: unknown;
}

function extractErrorDetails(error: unknown): {
  code: string | null;
  message: string | null;
} {
  if (error instanceof Error) {
    return { code: null, message: error.message || null };
  }

  if (typeof error === "object" && error !== null) {
    const candidate = error as ErrorLike;
    return {
      code: typeof candidate.code === "string" ? candidate.code : null,
      message: typeof candidate.message === "string" ? candidate.message : null,
    };
  }

  if (typeof error === "string" && error.trim()) {
    return { code: null, message: error.trim() };
  }

  return { code: null, message: null };
}

export function formatSupabaseError(error: unknown, fallback: string): string {
  const { code, message } = extractErrorDetails(error);
  const normalizedMessage = (message ?? "").toLowerCase();

  if (
    (code === "PGRST202" || code === "42883") &&
    (normalizedMessage.includes("get_dashboard_summary") ||
      normalizedMessage.includes("list_journal_sessions_page"))
  ) {
    return "Funções de desempenho ainda não criadas no Supabase. Execute o script supabase/sql/09_performance_and_rls.sql no SQL Editor do Supabase.";
  }

  if (
    (code === "PGRST202" || code === "42883") &&
    (normalizedMessage.includes("reorder_tasks_atomic") ||
      normalizedMessage.includes("reorder_subjects_atomic") ||
      normalizedMessage.includes("reorder_subject_groups_atomic") ||
      normalizedMessage.includes("create_subject_group_with_subjects"))
  ) {
    return "Funções de operações atômicas ainda não criadas no Supabase. Execute o script supabase/sql/08_atomic_operations_rpc.sql no SQL Editor do Supabase.";
  }

  if (
    (code === "PGRST202" || code === "42883") &&
    normalizedMessage.includes("delete_subject_atomic")
  ) {
    return "Função de exclusão atômica ainda não criada no Supabase. Execute o script supabase/sql/07_delete_subject_rpc.sql no SQL Editor do Supabase.";
  }

  if (
    (code === "42703" || code === "PGRST204") &&
    normalizedMessage.includes("position")
  ) {
    return "Ordenação personalizada ainda não habilitada no Supabase. Execute o script supabase/sql/05_subject_ordering.sql no SQL Editor do Supabase.";
  }

  if (
    code === "42703" ||
    code === "PGRST204" ||
    normalizedMessage.includes("subject_groups") ||
    normalizedMessage.includes("group_id")
  ) {
    return "Estrutura de grupos ainda não criada no Supabase. Execute o script supabase/sql/04_subject_groups.sql no SQL Editor do Supabase.";
  }

  if (
    (code === "42P01" || code === "PGRST205") &&
    normalizedMessage.includes("books")
  ) {
    return "Tabela de livros ainda não criada no Supabase. Execute o script supabase/sql/06_books.sql no SQL Editor do Supabase.";
  }

  if (
    code === "42P01" ||
    code === "PGRST205" ||
    normalizedMessage.includes("could not find the table") ||
    (normalizedMessage.includes("relation") &&
      normalizedMessage.includes("does not exist"))
  ) {
    return "Tabelas não encontradas no Supabase. Execute os scripts 01_schema.sql, 02_rls.sql e 03_indexes_and_triggers.sql no SQL Editor do Supabase.";
  }

  if (
    code === "42501" ||
    normalizedMessage.includes("row-level security") ||
    normalizedMessage.includes("permission denied")
  ) {
    return "Permissão negada no Supabase (RLS). Confirme se o script 02_rls.sql foi executado e se você está conectado.";
  }

  if (
    code === "PGRST301" ||
    normalizedMessage.includes("jwt") ||
    normalizedMessage.includes("invalid api key")
  ) {
    return "Sessão ou chave do Supabase inválida. Confira NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no .env.local e faça login novamente.";
  }

  if (
    normalizedMessage.includes("failed to fetch") ||
    normalizedMessage.includes("networkerror")
  ) {
    return "Não foi possível conectar ao Supabase. Verifique sua conexão com a internet e a URL no .env.local.";
  }

  if (code === "23503") {
    return "Matéria ou referência não encontrada no banco. Recarregue a página e tente novamente.";
  }

  if (code === "23514") {
    return "Algum campo não atende às regras de validação do banco.";
  }

  if (code || message) {
    const detail = code && message ? `${code}: ${message}` : (code ?? message);
    return `${fallback} (${detail})`;
  }

  return fallback;
}
