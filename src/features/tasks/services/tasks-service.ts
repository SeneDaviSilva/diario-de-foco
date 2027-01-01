import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllPages } from "@/lib/supabase/pagination";
import type { Database, Task } from "@/types/database";
import type { TaskPositionUpdate } from "../domain/task-rules";
import type { TaskFormInput } from "../schemas";

type Client = SupabaseClient<Database>;

export async function listTasks(supabase: Client): Promise<Task[]> {
  return fetchAllPages((from, to) =>
    supabase
      .from("tasks")
      .select("*")
      .is("deleted_at", null)
      .order("position", { ascending: true })
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, to),
  );
}

export async function createTask(
  supabase: Client,
  userId: string,
  input: TaskFormInput,
  position: number,
): Promise<Task> {
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from("tasks")
    .insert({
      user_id: userId,
      subject_id: input.subjectId,
      title: input.title.trim(),
      description: input.description.trim() || null,
      priority: input.priority,
      status: input.status,
      due_date: input.dueDate || null,
      estimated_pomodoros: input.estimatedPomodoros,
      position,
      completed_at: input.status === "completed" ? nowIso : null,
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function updateTask(
  supabase: Client,
  existing: Task,
  input: TaskFormInput,
): Promise<Task> {
  const completedAt =
    input.status === "completed"
      ? (existing.completed_at ?? new Date().toISOString())
      : null;

  const { data, error } = await supabase
    .from("tasks")
    .update({
      subject_id: input.subjectId,
      title: input.title.trim(),
      description: input.description.trim() || null,
      priority: input.priority,
      status: input.status,
      due_date: input.dueDate || null,
      estimated_pomodoros: input.estimatedPomodoros,
      completed_at: completedAt,
    })
    .eq("id", existing.id)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function applyTaskPositionUpdates(
  supabase: Client,
  updates: readonly TaskPositionUpdate[],
): Promise<void> {
  await Promise.all(
    updates.map(async (update) => {
      const { error } = await supabase
        .from("tasks")
        .update({
          status: update.status,
          position: update.position,
          completed_at: update.completed_at,
        })
        .eq("id", update.id);

      if (error) {
        throw error;
      }
    }),
  );
}

export async function softDeleteTask(
  supabase: Client,
  id: string,
): Promise<void> {
  const { error } = await supabase
    .from("tasks")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    throw error;
  }
}

export async function restoreTask(
  supabase: Client,
  id: string,
): Promise<Task> {
  const { data, error } = await supabase
    .from("tasks")
    .update({ deleted_at: null })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}
