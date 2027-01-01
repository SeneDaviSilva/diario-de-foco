import { describe, expect, it, vi } from "vitest";
import { listJournalSessionsPage } from "./journal-service";

describe("listJournalSessionsPage", () => {
  it("calls list_journal_sessions_page RPC with filters and computes nextOffset", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: {
        items: [{ id: "s-1" }, { id: "s-2" }],
        total_count: 5,
        total_seconds: 4200,
      },
      error: null,
    });

    const page = await listJournalSessionsPage({ rpc } as never, {
      filters: {
        subjectId: "all",
        period: "week",
        rating: "4_plus",
        query: "  revisao  ",
      },
      timeZone: "America/Sao_Paulo",
      limit: 2,
      offset: 0,
    });

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("list_journal_sessions_page", {
      p_timezone: "America/Sao_Paulo",
      p_subject_id: null,
      p_period: "week",
      p_rating: "4_plus",
      p_query: "revisao",
      p_limit: 2,
      p_offset: 0,
    });
    expect(page.items).toHaveLength(2);
    expect(page.totalCount).toBe(5);
    expect(page.totalSeconds).toBe(4200);
    expect(page.nextOffset).toBe(2);
  });

  it("returns nextOffset = null on the last page and forwards subjectId", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: {
        items: [{ id: "s-3" }],
        total_count: 3,
        total_seconds: 1500,
      },
      error: null,
    });

    const page = await listJournalSessionsPage({ rpc } as never, {
      filters: {
        subjectId: "sub-java",
        period: "all",
        rating: "all",
        query: "",
      },
      timeZone: "UTC",
      limit: 2,
      offset: 2,
    });

    expect(rpc).toHaveBeenCalledWith(
      "list_journal_sessions_page",
      expect.objectContaining({
        p_subject_id: "sub-java",
        p_offset: 2,
      }),
    );
    expect(page.nextOffset).toBeNull();
  });

  it("propagates errors returned by the RPC", async () => {
    const rpcError = {
      code: "PGRST202",
      message: "Could not find the function public.list_journal_sessions_page",
    };
    const rpc = vi.fn().mockResolvedValue({ data: null, error: rpcError });

    await expect(
      listJournalSessionsPage({ rpc } as never, {
        filters: {
          subjectId: "all",
          period: "all",
          rating: "all",
          query: "",
        },
        timeZone: "UTC",
      }),
    ).rejects.toBe(rpcError);
  });
});
