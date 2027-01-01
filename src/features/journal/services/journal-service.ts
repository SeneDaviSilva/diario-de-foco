import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabase/pagination";
import type { Database, StudySession } from "@/types/database";
import { buildSessionTimestamps } from "../domain/journal-rules";
import type { JournalSessionInput } from "../schemas";

type Client = SupabaseClient<Database>;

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
