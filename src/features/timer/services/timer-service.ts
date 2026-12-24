import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, StudySession, UserSettings } from "@/types/database";
import {
  DEFAULT_TIMER_CONFIG,
  type CompletedFocusRecord,
  type TimerConfig,
} from "../domain/types";

type Client = SupabaseClient<Database>;

export function mapUserSettingsToTimerConfig(
  settings: Partial<UserSettings> | null | undefined,
): TimerConfig {
  if (!settings) {
    return DEFAULT_TIMER_CONFIG;
  }

  return {
    focusMinutes: settings.focus_minutes ?? DEFAULT_TIMER_CONFIG.focusMinutes,
    shortBreakMinutes:
      settings.short_break_minutes ?? DEFAULT_TIMER_CONFIG.shortBreakMinutes,
    longBreakMinutes:
      settings.long_break_minutes ?? DEFAULT_TIMER_CONFIG.longBreakMinutes,
    cyclesBeforeLongBreak:
      settings.cycles_before_long_break ??
      DEFAULT_TIMER_CONFIG.cyclesBeforeLongBreak,
    autoStartBreak:
      settings.auto_start_break ?? DEFAULT_TIMER_CONFIG.autoStartBreak,
    autoStartFocus:
      settings.auto_start_focus ?? DEFAULT_TIMER_CONFIG.autoStartFocus,
    soundEnabled: settings.sound_enabled ?? DEFAULT_TIMER_CONFIG.soundEnabled,
    notificationsEnabled:
      settings.notifications_enabled ??
      DEFAULT_TIMER_CONFIG.notificationsEnabled,
  };
}

export async function getUserTimerSettings(
  supabase: Client,
  userId: string,
): Promise<TimerConfig> {
  const { data, error } = await supabase
    .from("user_settings")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return mapUserSettingsToTimerConfig(data);
}

export async function updateUserTimerSettings(
  supabase: Client,
  userId: string,
  config: TimerConfig,
): Promise<TimerConfig> {
  const { data, error } = await supabase
    .from("user_settings")
    .upsert(
      {
        user_id: userId,
        focus_minutes: config.focusMinutes,
        short_break_minutes: config.shortBreakMinutes,
        long_break_minutes: config.longBreakMinutes,
        cycles_before_long_break: config.cyclesBeforeLongBreak,
        auto_start_break: config.autoStartBreak,
        auto_start_focus: config.autoStartFocus,
        sound_enabled: config.soundEnabled,
        notifications_enabled: config.notificationsEnabled,
      },
      { onConflict: "user_id" },
    )
    .select()
    .single();

  if (error) {
    throw error;
  }

  return mapUserSettingsToTimerConfig(data);
}

export async function recordFocusSession(
  supabase: Client,
  userId: string,
  record: CompletedFocusRecord,
): Promise<StudySession> {
  const { data, error } = await supabase
    .from("study_sessions")
    .insert({
      user_id: userId,
      client_id: record.clientId,
      subject_id: record.subjectId,
      task_id: record.taskId,
      session_type: record.sessionType,
      started_at: record.startedAtIso,
      ended_at: record.endedAtIso,
      duration_seconds: record.durationSeconds,
    })
    .select()
    .single();

  if (!error && data) {
    return data;
  }

  // Idempotência: se já existe sessão com este client_id para o usuário, retorna a existente.
  if (error?.code === "23505") {
    const { data: existing, error: fetchError } = await supabase
      .from("study_sessions")
      .select("*")
      .eq("user_id", userId)
      .eq("client_id", record.clientId)
      .single();

    if (fetchError) {
      throw fetchError;
    }

    return existing;
  }

  throw error;
}

export interface SessionReflectionInput {
  notes: string;
  difficulties: string;
  focusRating: number | null;
}

export async function updateSessionReflection(
  supabase: Client,
  sessionId: string,
  input: SessionReflectionInput,
): Promise<StudySession> {
  const { data, error } = await supabase
    .from("study_sessions")
    .update({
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
