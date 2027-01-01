import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabase/pagination";
import type { Database, StudySession } from "@/types/database";
import {
  buildSessionTimestamps,
  type JournalFilters,
} from "../domain/journal-rules";
import type { JournalSessionInput } from "../schemas";

type Client = SupabaseClient<Database>;

export const JOURNAL_PAGE_SIZE = 30;

export interface JournalSessionsPage {
  items: StudySession[];
  totalCount: number;
  totalSeconds: number;
  nextOffset: number | null;
}

interface RawJournalPageResponse {
  items?: unknown;
  total_count?: unknown;
  total_seconds?: unknown;
}

export async function listJournalSessionsPage(
  supabase: Client,
  params: {
    filters: JournalFilters;
    timeZone: string;
    limit?: number;
    offset?: number;
  },
): Promise<JournalSessionsPage> {
  const limit = params.limit ?? JOURNAL_PAGE_SIZE;
  const offset = params.offset ?? 0;

  const { data, error } = await supabase.rpc("list_journal_sessions_page", {
    p_timezone: params.timeZone || "UTC",
    p_subject_id:
      params.filters.subjectId !== "all" ? params.filters.subjectId : null,
    p_period: params.filters.period,
    p_rating: params.filters.rating,
    p_query: params.filters.query.trim(),
    p_limit: limit,
    p_offset: offset,
  });

  if (error) {
    throw error;
  }

  const raw = (data ?? {}) as RawJournalPageResponse;
  const items = Array.isArray(raw.items) ? (raw.items as StudySession[]) : [];
  const totalCount = Number(raw.total_count ?? 0);
  const totalSeconds = Number(raw.total_seconds ?? 0);
  const nextOffset =
    offset + items.length < totalCount ? offset + items.length : null;

  return {
    items,
    totalCount: Number.isFinite(totalCount) ? totalCount : 0,
    totalSeconds: Number.isFinite(totalSeconds) ? totalSeconds : 0,
    nextOffset,
  };
}

export async function listStudySessions(
  supabase: Client,
): Promise<StudySession[]> {
  return fetchAllPages((from, to) =>
    supabase
      .from("study_sessions")
      .select("*")
      .is("deleted_at", null)
      .order("started_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, to),
  );
}

export async function createManualSession(
  supabase: Client,
  userId: string,
  input: JournalSessionInput,
): Promise<StudySession> {
  const { startedAtIso, endedAtIso, durationSeconds } = buildSessionTimestamps(
    input.date,
    input.startTime,
    input.durationMinutes,
  );

  const { data, error } = await supabase
    .from("study_sessions")
    .insert({
      user_id: userId,
      subject_id: input.subjectId,
      task_id: input.taskId || null,
      session_type: "manual",
      started_at: startedAtIso,
      ended_at: endedAtIso,
      duration_seconds: durationSeconds,
      notes: input.notes.trim() || null,
      difficulties: input.difficulties.trim() || null,
      focus_rating: input.focusRating,
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function updateStudySession(
  supabase: Client,
  sessionId: string,
  input: JournalSessionInput,
): Promise<StudySession> {
  const { startedAtIso, endedAtIso, durationSeconds } = buildSessionTimestamps(
    input.date,
    input.startTime,
    input.durationMinutes,
  );

  const { data, error } = await supabase
    .from("study_sessions")
    .update({
      subject_id: input.subjectId,
      task_id: input.taskId || null,
      started_at: startedAtIso,
      ended_at: endedAtIso,
      duration_seconds: durationSeconds,
      notes: input.notes.trim() || null,
      difficulties: input.difficulties.trim() || null,
      focus_rating: input.focusRating,
    })
    .eq("id", sessionId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function softDeleteStudySession(
  supabase: Client,
  sessionId: string,
): Promise<void> {
  const { error } = await supabase
    .from("study_sessions")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", sessionId);

  if (error) {
    throw error;
  }
}

export async function restoreStudySession(
  supabase: Client,
  sessionId: string,
): Promise<StudySession> {
  const { data, error } = await supabase
    .from("study_sessions")
    .update({ deleted_at: null })
    .eq("id", sessionId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}
