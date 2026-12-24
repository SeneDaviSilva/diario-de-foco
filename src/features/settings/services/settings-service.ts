import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, ThemePreference, UserSettings } from "@/types/database";

type Client = SupabaseClient<Database>;

export interface SaveStudyPreferencesInput {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  cyclesBeforeLongBreak: number;
  autoStartBreak: boolean;
  autoStartFocus: boolean;
  dailyGoalMinutes: number;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
}

export async function getFullUserSettings(
  supabase: Client,
  userId: string,
): Promise<UserSettings | null> {
  const { data, error } = await supabase
    .from("user_settings")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export async function saveStudyPreferences(
  supabase: Client,
  userId: string,
  input: SaveStudyPreferencesInput,
): Promise<UserSettings> {
  const { data, error } = await supabase
    .from("user_settings")
    .upsert(
      {
        user_id: userId,
        focus_minutes: input.focusMinutes,
        short_break_minutes: input.shortBreakMinutes,
        long_break_minutes: input.longBreakMinutes,
        cycles_before_long_break: input.cyclesBeforeLongBreak,
        auto_start_break: input.autoStartBreak,
        auto_start_focus: input.autoStartFocus,
        daily_goal_minutes: input.dailyGoalMinutes,
        sound_enabled: input.soundEnabled,
        notifications_enabled: input.notificationsEnabled,
      },
      { onConflict: "user_id" },
    )
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function saveThemePreference(
  supabase: Client,
  userId: string,
  theme: ThemePreference,
): Promise<void> {
  const { error } = await supabase
    .from("user_settings")
    .upsert({ user_id: userId, theme }, { onConflict: "user_id" });

  if (error) {
    throw error;
  }
}
