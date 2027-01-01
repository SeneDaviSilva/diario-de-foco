import { describe, expect, it, vi } from "vitest";
import { getDashboardSummary } from "./dashboard-service";

describe("getDashboardSummary", () => {
  it("calls get_dashboard_summary RPC with timezone and normalizes the response", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: {
        totals: {
          today_seconds: 1500,
          week_seconds: 3600,
          month_seconds: 7200,
          total_seconds: 10800,
        },
        streak: {
          current_streak: 4,
          longest_streak: 9,
          studied_today: true,
        },
        daily_totals: [{ date_key: "2027-01-01", seconds: 1500 }],
        subject_totals: {
          week: [{ subject_id: "sub-java", seconds: 3600 }],
          month: [{ subject_id: "sub-java", seconds: 7200 }],
          all: [{ subject_id: "sub-java", seconds: 10800 }],
        },
        latest_subject_id: "sub-java",
      },
      error: null,
    });

    const summary = await getDashboardSummary(
      { rpc } as never,
      "America/Sao_Paulo",
    );

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("get_dashboard_summary", {
      p_timezone: "America/Sao_Paulo",
    });
    expect(summary).toEqual({
      totals: {
        todaySeconds: 1500,
        weekSeconds: 3600,
        monthSeconds: 7200,
        totalSeconds: 10800,
      },
      streak: {
        currentStreak: 4,
        longestStreak: 9,
        studiedToday: true,
      },
      dailyTotals: [{ dateKey: "2027-01-01", seconds: 1500 }],
      subjectTotals: {
        week: [{ subjectId: "sub-java", seconds: 3600 }],
        month: [{ subjectId: "sub-java", seconds: 7200 }],
        all: [{ subjectId: "sub-java", seconds: 10800 }],
      },
      latestSubjectId: "sub-java",
    });
  });

  it("propagates errors returned by the RPC", async () => {
    const rpcError = {
      code: "PGRST202",
      message: "Could not find the function public.get_dashboard_summary",
    };
    const rpc = vi.fn().mockResolvedValue({ data: null, error: rpcError });

    await expect(getDashboardSummary({ rpc } as never, "UTC")).rejects.toBe(
      rpcError,
    );
  });
});
