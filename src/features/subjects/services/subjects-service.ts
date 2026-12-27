import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Subject, SubjectGroup } from "@/types/database";
import {
  hoursToMinutes,
  type GroupPositionUpdate,
  type SubjectOrderUpdate,
} from "../domain/subject-helpers";
import type { SubjectFormInput } from "../schemas";

type Client = SupabaseClient<Database>;

function isMissingPositionColumnError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const candidate = error as { code?: unknown; message?: unknown };
  const code = typeof candidate.code === "string" ? candidate.code : "";
  const message =
    typeof candidate.message === "string"
      ? candidate.message.toLowerCase()
      : "";
  return (
    (code === "42703" || code === "PGRST204") && message.includes("position")
  );
}

export async function listSubjects(supabase: Client): Promise<Subject[]> {
  const { data, error } = await supabase
    .from("subjects")
    .select("*")
    .order("archived", { ascending: true })
    .order("position", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    if (isMissingPositionColumnError(error)) {
      const fallback = await supabase
        .from("subjects")
        .select("*")
        .order("archived", { ascending: true })
        .order("name", { ascending: true });

      if (fallback.error) {
        throw fallback.error;
      }

      return (fallback.data ?? []).map((row, index) => ({
        ...row,
        position: typeof row.position === "number" ? row.position : index,
      }));
    }
    throw error;
  }

  return data ?? [];
}

export async function createSubject(
  supabase: Client,
  userId: string,
  input: SubjectFormInput,
  position = 0,
): Promise<Subject> {
  const payload = {
    user_id: userId,
    group_id: input.groupId || null,
    name: input.name.trim(),
    color: input.color,
    icon: input.icon,
    weekly_goal_minutes: hoursToMinutes(input.weeklyGoalHours),
  };

  const { data, error } = await supabase
    .from("subjects")
    .insert({ ...payload, position })
    .select()
    .single();

  if (error) {
    if (isMissingPositionColumnError(error)) {
      const fallback = await supabase
        .from("subjects")
        .insert(payload)
        .select()
        .single();

      if (fallback.error) {
        throw fallback.error;
      }

      return { ...fallback.data, position };
    }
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

export async function applySubjectOrderUpdates(
  supabase: Client,
  updates: readonly SubjectOrderUpdate[],
): Promise<void> {
  await Promise.all(
    updates.map(async (update) => {
      const { error } = await supabase
        .from("subjects")
        .update({
          group_id: update.group_id,
          position: update.position,
        })
        .eq("id", update.id);

      if (error) {
        throw error;
      }
    }),
  );
}

export async function applySubjectGroupPositions(
  supabase: Client,
  updates: readonly GroupPositionUpdate[],
): Promise<void> {
  await Promise.all(
    updates.map(async (update) => {
      const { error } = await supabase
        .from("subject_groups")
        .update({ position: update.position })
        .eq("id", update.id);

      if (error) {
        throw error;
      }
    }),
  );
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

export interface SubjectUsageCounts {
  activeTasksCount: number;
  activeSessionsCount: number;
}

export async function getSubjectUsageCounts(
  supabase: Client,
  subjectId: string,
): Promise<SubjectUsageCounts> {
  const [tasksResult, sessionsResult] = await Promise.all([
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("subject_id", subjectId)
      .is("deleted_at", null),
    supabase
      .from("study_sessions")
      .select("id", { count: "exact", head: true })
      .eq("subject_id", subjectId)
      .is("deleted_at", null),
  ]);

  if (tasksResult.error) {
    throw tasksResult.error;
  }
  if (sessionsResult.error) {
    throw sessionsResult.error;
  }

  return {
    activeTasksCount: tasksResult.count ?? 0,
    activeSessionsCount: sessionsResult.count ?? 0,
  };
}

export async function deleteSubject(
  supabase: Client,
  subjectId: string,
  options?: { deleteSessions?: boolean },
): Promise<void> {
  if (options?.deleteSessions) {
    const { error: sessionsError } = await supabase
      .from("study_sessions")
      .delete()
      .eq("subject_id", subjectId);

    if (sessionsError) {
      throw sessionsError;
    }
  } else {
    // Limpa eventuais sessões já na lixeira (soft-delete) para não travar a FK RESTRICT
    const { error: trashedSessionsError } = await supabase
      .from("study_sessions")
      .delete()
      .eq("subject_id", subjectId)
      .not("deleted_at", "is", null);

    if (trashedSessionsError) {
      throw trashedSessionsError;
    }
  }

  const { error } = await supabase
    .from("subjects")
    .delete()
    .eq("id", subjectId);

  if (error) {
    throw error;
  }
}
