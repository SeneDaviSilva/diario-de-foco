import { formatDuration } from "@/lib/utils";
import type { Subject, SubjectGroup } from "@/types/database";

export interface SubjectGroupBucket {
  group: SubjectGroup;
  subjects: Subject[];
  totalWeeklyGoalMinutes: number;
}

export function hoursToMinutes(hours: number): number {
  if (!Number.isFinite(hours) || hours <= 0) {
    return 0;
  }
  return Math.round(hours * 60);
}

export function minutesToHours(minutes: number): number {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return 0;
  }
  return Number((minutes / 60).toFixed(2));
}

export function formatWeeklyGoal(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return "Sem meta semanal";
  }
  return `${formatDuration(minutes)} / semana`;
}

export function sortSubjects(subjects: readonly Subject[]): Subject[] {
  return [...subjects].sort((a, b) => {
    if (a.archived !== b.archived) {
      return a.archived ? 1 : -1;
    }
    return a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" });
  });
}

export function sortSubjectGroups(
  groups: readonly SubjectGroup[],
): SubjectGroup[] {
  return [...groups].sort((a, b) => {
    if (a.position !== b.position) {
      return a.position - b.position;
    }
    return a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" });
  });
}

export function groupSubjectsByGroup(
  subjects: readonly Subject[],
  groups: readonly SubjectGroup[],
): { grouped: SubjectGroupBucket[]; ungrouped: Subject[] } {
  const orderedGroups = sortSubjectGroups(groups);
  const validGroupIds = new Set(orderedGroups.map((group) => group.id));
  const subjectsByGroupId = new Map<string, Subject[]>();
  const ungrouped: Subject[] = [];

  for (const subject of sortSubjects(subjects)) {
    if (subject.group_id && validGroupIds.has(subject.group_id)) {
      const list = subjectsByGroupId.get(subject.group_id);
      if (list) {
        list.push(subject);
      } else {
        subjectsByGroupId.set(subject.group_id, [subject]);
      }
    } else {
      ungrouped.push(subject);
    }
  }

  const grouped: SubjectGroupBucket[] = orderedGroups.map((group) => {
    const bucketSubjects = subjectsByGroupId.get(group.id) ?? [];
    const totalWeeklyGoalMinutes = bucketSubjects.reduce(
      (sum, item) => sum + item.weekly_goal_minutes,
      0,
    );
    return {
      group,
      subjects: bucketSubjects,
      totalWeeklyGoalMinutes,
    };
  });

  return { grouped, ungrouped };
}
