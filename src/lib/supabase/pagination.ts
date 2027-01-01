export const DEFAULT_SUPABASE_PAGE_SIZE = 1000;

export interface SupabasePageResult<T> {
  data: T[] | null;
  error: unknown;
}

export async function fetchAllPages<T>(
  fetchPage: (
    from: number,
    to: number,
  ) => PromiseLike<SupabasePageResult<T>>,
  pageSize: number = DEFAULT_SUPABASE_PAGE_SIZE,
): Promise<T[]> {
  if (!Number.isInteger(pageSize) || pageSize <= 0) {
    throw new Error("pageSize deve ser um inteiro positivo.");
  }

  const allRows: T[] = [];

  for (let from = 0; ; from += pageSize) {
    const to = from + pageSize - 1;
    const { data, error } = await fetchPage(from, to);

    if (error) {
      throw error;
    }

    const rows = data ?? [];
    allRows.push(...rows);

    if (rows.length < pageSize) {
      break;
    }
  }

  return allRows;
}
