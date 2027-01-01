import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { PeriodTotals, StreakSummary } from "../domain/dashboard-metrics";

type Client = SupabaseClient<Database>;

export interface DailySecondsEntry {
  dateKey: string;
  seconds: number;
}

export interface SubjectSecondsEntry {
  subjectId: string;
  seconds: number;
}

export interface DashboardSummaryData {
  totals: PeriodTotals;
  streak: StreakSummary;
  dailyTotals: DailySecondsEntry[];
  subjectTotals: {
    week: SubjectSecondsEntry[];
    month: SubjectSecondsEntry[];
    all: SubjectSecondsEntry[];
  };
  latestSubjectId: string | null;
}

interface RawDailyEntry {
  date_key?: unknown;
  seconds?: unknown;
}

interface RawSubjectEntry {
  subject_id?: unknown;
  seconds?: unknown;
}

interface RawDashboardSummary {
  totals?: {
    today_seconds?: unknown;
    week_seconds?: unknown;
    month_seconds?: unknown;
    total_seconds?: unknown;
  };
  streak?: {
    current_streak?: unknown;
    longest_streak?: unknown;
    studied_today?: unknown;
  };
  daily_totals?: unknown;
  subject_totals?: {
    week?: unknown;
    month?: unknown;
    all?: unknown;
  };
  latest_subject_id?: unknown;
}

function toSafeNumber(value: unknown): number {
  const num = Number(value ?? 0);
  return Number.isFinite(num) ? num : 0;
}

function parseDailyTotals(raw: unknown): DailySecondsEntry[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw
    .filter(
      (item): item is RawDailyEntry =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as RawDailyEntry).date_key === "string",
    )
    .map((item) => ({
      dateKey: item.date_key as string,
      seconds: toSafeNumber(item.seconds),
    }));
}

function parseSubjectTotals(raw: unknown): SubjectSecondsEntry[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw
    .filter(
      (item): item is RawSubjectEntry =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as RawSubjectEntry).subject_id === "string",
    )
    .map((item) => ({
      subjectId: item.subject_id as string,
      seconds: toSafeNumber(item.seconds),
    }));
}

export function getBrowserTimeZone(): string {
  if (typeof Intl === "undefined") {
    return "UTC";
  }
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export async function getDashboardSummary(
  supabase: Client,
  timeZone: string,
): Promise<DashboardSummaryData> {
  const { data, error } = await supabase.rpc("get_dashboard_summary", {
    p_timezone: timeZone || "UTC",
  });

  if (error) {
    throw error;
  }

  const raw = (data ?? {}) as RawDashboardSummary;

  return {
    totals: {
      todaySeconds: toSafeNumber(raw.totals?.today_seconds),
      weekSeconds: toSafeNumber(raw.totals?.week_seconds),
      monthSeconds: toSafeNumber(raw.totals?.month_seconds),
      totalSeconds: toSafeNumber(raw.totals?.total_seconds),
    },
    streak: {
      currentStreak: toSafeNumber(raw.streak?.current_streak),
      longestStreak: toSafeNumber(raw.streak?.longest_streak),
      studiedToday: Boolean(raw.streak?.studied_today),
    },
    dailyTotals: parseDailyTotals(raw.daily_totals),
    subjectTotals: {
      week: parseSubjectTotals(raw.subject_totals?.week),
      month: parseSubjectTotals(raw.subject_totals?.month),
      all: parseSubjectTotals(raw.subject_totals?.all),
    },
    latestSubjectId:
      typeof raw.latest_subject_id === "string" ? raw.latest_subject_id : null,
  };
}
