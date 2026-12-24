import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Subject } from "@/types/database";
import { hoursToMinutes } from "../domain/subject-helpers";
import type { SubjectFormInput } from "../schemas";

type Client = SupabaseClient<Database>;

export async function listSubjects(supabase: Client): Promise<Subject[]> {
  const { data, error } = await supabase
    .from("subjects")
    .select("*")
    .order("archived", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    throw error;
  }

  return data ?? [];
}

export async function createSubject(
  supabase: Client,
  userId: string,
  input: SubjectFormInput,
): Promise<Subject> {
  const { data, error } = await supabase
    .from("subjects")
    .insert({
      user_id: userId,
      name: input.name.trim(),
      color: input.color,
      icon: input.icon,
      weekly_goal_minutes: hoursToMinutes(input.weeklyGoalHours),
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function updateSubject(
  supabase: Client,
  id: string,
  input: SubjectFormInput,
): Promise<Subject> {
  const { data, error } = await supabase
    .from("subjects")
    .update({
      name: input.name.trim(),
      color: input.color,
      icon: input.icon,
      weekly_goal_minutes: hoursToMinutes(input.weeklyGoalHours),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function setSubjectArchived(
  supabase: Client,
  id: string,
  archived: boolean,
): Promise<Subject> {
  const { data, error } = await supabase
    .from("subjects")
    .update({ archived })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}
