import { describe, expect, it, vi } from "vitest";
import { listStudySessions } from "@/features/journal/services/journal-service";
import { listTasks } from "@/features/tasks/services/tasks-service";
import { fetchAllPages } from "./pagination";

describe("fetchAllPages", () => {
  it("returns an empty array when the first page is empty", async () => {
    const fetchPage = vi.fn().mockResolvedValue({ data: [], error: null });
    const rows = await fetchAllPages(fetchPage, 2);

    expect(rows).toEqual([]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(fetchPage).toHaveBeenCalledWith(0, 1);
  });

  it("paginates through multiple pages until a partial page is returned", async () => {
    const dataset = [1, 2, 3, 4, 5];
    const fetchPage = vi.fn(async (from: number, to: number) => ({
      data: dataset.slice(from, to + 1),
      error: null,
    }));

    const rows = await fetchAllPages(fetchPage, 2);

    expect(rows).toEqual([1, 2, 3, 4, 5]);
    expect(fetchPage).toHaveBeenNthCalledWith(1, 0, 1);
    expect(fetchPage).toHaveBeenNthCalledWith(2, 2, 3);
    expect(fetchPage).toHaveBeenNthCalledWith(3, 4, 5);
  });

  it("fetches one more empty page when total count is an exact multiple of pageSize", async () => {
    const dataset = ["a", "b", "c", "d"];
    const fetchPage = vi.fn(async (from: number, to: number) => ({
      data: dataset.slice(from, to + 1),
      error: null,
    }));

    const rows = await fetchAllPages(fetchPage, 2);

    expect(rows).toEqual(["a", "b", "c", "d"]);
    expect(fetchPage).toHaveBeenCalledTimes(3);
    expect(fetchPage).toHaveBeenNthCalledWith(3, 4, 5);
  });

  it("propagates errors returned by any page", async () => {
    const boom = { code: "XX000", message: "boom" };
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ data: [1, 2], error: null })
      .mockResolvedValueOnce({ data: null, error: boom });

    await expect(fetchAllPages(fetchPage, 2)).rejects.toBe(boom);
  });

  it("rejects non-positive or non-integer pageSize", async () => {
    const fetchPage = vi.fn();
    await expect(fetchAllPages(fetchPage, 0)).rejects.toThrow(/pageSize/);
    await expect(fetchAllPages(fetchPage, 1.5)).rejects.toThrow(/pageSize/);
  });
});

function createPagedSupabaseMock(totalRows: number) {
  const allRows = Array.from({ length: totalRows }, (_, index) => ({
    id: `row-${index}`,
  }));
  const rangeCalls: Array<[number, number]> = [];

  const chain = {
    select: vi.fn(() => chain),
    is: vi.fn(() => chain),
    order: vi.fn(() => chain),
    range: vi.fn(async (from: number, to: number) => {
      rangeCalls.push([from, to]);
      return { data: allRows.slice(from, to + 1), error: null };
    }),
  };

  return {
    supabase: { from: vi.fn(() => chain) },
    rangeCalls,
  };
}

describe("service pagination beyond 1000 rows", () => {
  it("listStudySessions fetches all rows across multiple .range() pages", async () => {
    const { supabase, rangeCalls } = createPagedSupabaseMock(1250);
    const sessions = await listStudySessions(supabase as never);

    expect(sessions).toHaveLength(1250);
    expect(rangeCalls).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
  });

  it("listTasks fetches all rows across multiple .range() pages", async () => {
    const { supabase, rangeCalls } = createPagedSupabaseMock(2000);
    const tasks = await listTasks(supabase as never);

    expect(tasks).toHaveLength(2000);
    expect(rangeCalls).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });
});
