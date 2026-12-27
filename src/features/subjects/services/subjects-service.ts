import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Subject, SubjectGroup } from "@/types/database";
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
      group_id: input.groupId || null,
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
      group_id: input.groupId || null,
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

export async function setSubjectGroup(
  supabase: Client,
  subjectId: string,
  groupId: string | null,
): Promise<Subject> {
  const { data, error } = await supabase
    .from("subjects")
    .update({ group_id: groupId })
    .eq("id", subjectId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function listSubjectGroups(
  supabase: Client,
): Promise<SubjectGroup[]> {
  const { data, error } = await supabase
    .from("subject_groups")
    .select("*")
    .order("position", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    throw error;
  }

  return data ?? [];
}

export async function createSubjectGroup(
  supabase: Client,
  userId: string,
  name: string,
  position: number,
  initialSubjectIds: readonly string[] = [],
): Promise<SubjectGroup> {
  const { data: group, error } = await supabase
    .from("subject_groups")
    .insert({
      user_id: userId,
      name: name.trim(),
      position,
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  if (initialSubjectIds.length > 0) {
    const { error: moveError } = await supabase
      .from("subjects")
      .update({ group_id: group.id })
      .in("id", [...initialSubjectIds]);

    if (moveError) {
      throw moveError;
    }
  }

  return group;
}

export async function renameSubjectGroup(
  supabase: Client,
  groupId: string,
  name: string,
): Promise<SubjectGroup> {
  const { data, error } = await supabase
    .from("subject_groups")
    .update({ name: name.trim() })
    .eq("id", groupId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function deleteSubjectGroup(
  supabase: Client,
  groupId: string,
): Promise<void> {
  const { error } = await supabase
    .from("subject_groups")
    .delete()
    .eq("id", groupId);

  if (error) {
    throw error;
  }
}
