import { formatDuration } from "@/lib/utils";
import type { Subject, SubjectGroup } from "@/types/database";

export type SubjectSortOption =
  | "custom"
  | "alpha_asc"
  | "alpha_desc"
  | "created_desc"
  | "created_asc"
  | "goal_desc"
  | "goal_asc";

export const SUBJECT_SORT_OPTIONS: ReadonlyArray<{
  value: SubjectSortOption;
  label: string;
}> = [
  { value: "custom", label: "Ordem personalizada (arrastar)" },
  { value: "alpha_asc", label: "Alfabética / numérica (A → Z · 1 → 9)" },
  { value: "alpha_desc", label: "Alfabética / numérica (Z → A · 9 → 1)" },
  { value: "created_desc", label: "Data de criação (mais recentes)" },
  { value: "created_asc", label: "Data de criação (mais antigas)" },
  { value: "goal_desc", label: "Meta semanal (maior → menor)" },
  { value: "goal_asc", label: "Meta semanal (menor → maior)" },
];

const SORT_OPTION_SET = new Set<string>(
  SUBJECT_SORT_OPTIONS.map((option) => option.value),
);

export function isSubjectSortOption(value: string): value is SubjectSortOption {
  return SORT_OPTION_SET.has(value);
}

export interface SubjectOrderUpdate {
  id: string;
  group_id: string | null;
  position: number;
}

export interface GroupPositionUpdate {
  id: string;
  position: number;
}

export interface SubjectGroupBucket {
  group: SubjectGroup;
  subjects: Subject[];
  totalWeeklyGoalMinutes: number;
}

function normalizeForSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function compareNaturalPtBr(a: string, b: string): number {
  return a.localeCompare(b, "pt-BR", { numeric: true, sensitivity: "base" });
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

export function sortSubjects(
  subjects: readonly Subject[],
  sortBy: SubjectSortOption = "custom",
): Subject[] {
  return [...subjects].sort((a, b) => {
    if (a.archived !== b.archived) {
      return a.archived ? 1 : -1;
    }

    switch (sortBy) {
      case "alpha_asc":
        return compareNaturalPtBr(a.name, b.name);
      case "alpha_desc":
        return compareNaturalPtBr(b.name, a.name);
      case "created_desc": {
        const diff = b.created_at.localeCompare(a.created_at);
        return diff !== 0 ? diff : compareNaturalPtBr(a.name, b.name);
      }
      case "created_asc": {
        const diff = a.created_at.localeCompare(b.created_at);
        return diff !== 0 ? diff : compareNaturalPtBr(a.name, b.name);
      }
      case "goal_desc": {
        const diff = b.weekly_goal_minutes - a.weekly_goal_minutes;
        return diff !== 0 ? diff : compareNaturalPtBr(a.name, b.name);
      }
      case "goal_asc": {
        const diff = a.weekly_goal_minutes - b.weekly_goal_minutes;
        return diff !== 0 ? diff : compareNaturalPtBr(a.name, b.name);
      }
      case "custom":
      default: {
        const diff = a.position - b.position;
        return diff !== 0 ? diff : compareNaturalPtBr(a.name, b.name);
      }
    }
  });
}

export function sortSubjectGroups(
  groups: readonly SubjectGroup[],
  sortBy: SubjectSortOption = "custom",
): SubjectGroup[] {
  return [...groups].sort((a, b) => {
    switch (sortBy) {
      case "alpha_asc":
        return compareNaturalPtBr(a.name, b.name);
      case "alpha_desc":
        return compareNaturalPtBr(b.name, a.name);
      case "created_desc": {
        const diff = b.created_at.localeCompare(a.created_at);
        return diff !== 0 ? diff : compareNaturalPtBr(a.name, b.name);
      }
      case "created_asc": {
        const diff = a.created_at.localeCompare(b.created_at);
        return diff !== 0 ? diff : compareNaturalPtBr(a.name, b.name);
      }
      case "custom":
      case "goal_desc":
      case "goal_asc":
      default: {
        const diff = a.position - b.position;
        return diff !== 0 ? diff : compareNaturalPtBr(a.name, b.name);
      }
    }
  });
}

export function filterSubjects(
  subjects: readonly Subject[],
  groups: readonly SubjectGroup[],
  filters: { search: string; groupFilter: string },
): Subject[] {
  const validGroupIds = new Set(groups.map((group) => group.id));
  const groupNameMap = new Map(groups.map((group) => [group.id, group.name]));
  const normalizedQuery = normalizeForSearch(filters.search.trim());

  return subjects.filter((subject) => {
    if (filters.groupFilter === "ungrouped") {
      if (subject.group_id && validGroupIds.has(subject.group_id)) {
        return false;
      }
    } else if (
      filters.groupFilter !== "all" &&
      subject.group_id !== filters.groupFilter
    ) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    if (normalizeForSearch(subject.name).includes(normalizedQuery)) {
      return true;
    }

    const groupName = subject.group_id
      ? (groupNameMap.get(subject.group_id) ?? "")
      : "";
    return groupName
      ? normalizeForSearch(groupName).includes(normalizedQuery)
      : false;
  });
}

export function groupSubjectsByGroup(
  subjects: readonly Subject[],
  groups: readonly SubjectGroup[],
  sortBy: SubjectSortOption = "custom",
): { grouped: SubjectGroupBucket[]; ungrouped: Subject[] } {
  const orderedGroups = sortSubjectGroups(groups, sortBy);
  const validGroupIds = new Set(orderedGroups.map((group) => group.id));
  const subjectsByGroupId = new Map<string, Subject[]>();
  const ungrouped: Subject[] = [];

  for (const subject of sortSubjects(subjects, sortBy)) {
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

function normalizeGroupId(
  groupId: string | null,
  validGroupIds: ReadonlySet<string>,
): string | null {
  return groupId && validGroupIds.has(groupId) ? groupId : null;
}

export function computeSubjectMove(
  allSubjects: readonly Subject[],
  validGroupIds: ReadonlySet<string>,
  activeId: string,
  targetGroupId: string | null,
  overSubjectId: string | null = null,
): {
  nextSubjects: Subject[];
  updates: SubjectOrderUpdate[];
  movedAcrossGroups: boolean;
} {
  const activeSubject = allSubjects.find(
    (item) => item.id === activeId && !item.archived,
  );

  if (!activeSubject) {
    return {
      nextSubjects: [...allSubjects],
      updates: [],
      movedAcrossGroups: false,
    };
  }

  const sourceGroupId = normalizeGroupId(activeSubject.group_id, validGroupIds);
  const normalizedTargetGroupId = normalizeGroupId(targetGroupId, validGroupIds);
  const movedAcrossGroups = sourceGroupId !== normalizedTargetGroupId;

  const getBucket = (bucketGroupId: string | null): Subject[] =>
    sortSubjects(
      allSubjects.filter(
        (item) =>
          !item.archived &&
          normalizeGroupId(item.group_id, validGroupIds) === bucketGroupId,
      ),
      "custom",
    );

  const sourceBucket = getBucket(sourceGroupId).filter(
    (item) => item.id !== activeId,
  );

  const destinationBucket = movedAcrossGroups
    ? getBucket(normalizedTargetGroupId).filter((item) => item.id !== activeId)
    : sourceBucket;

  const movedItem: Subject = {
    ...activeSubject,
    group_id: normalizedTargetGroupId,
  };

  const overIndex =
    overSubjectId && overSubjectId !== activeId
      ? destinationBucket.findIndex((item) => item.id === overSubjectId)
      : -1;

  if (overIndex >= 0) {
    destinationBucket.splice(overIndex, 0, movedItem);
  } else {
    destinationBucket.push(movedItem);
  }

  const updatesById = new Map<string, SubjectOrderUpdate>();
  const originalById = new Map(allSubjects.map((item) => [item.id, item]));

  const recordBucket = (
    bucket: readonly Subject[],
    bucketGroupId: string | null,
  ) => {
    bucket.forEach((item, index) => {
      const original = originalById.get(item.id);
      if (!original) {
        return;
      }
      if (original.group_id !== bucketGroupId || original.position !== index) {
        updatesById.set(item.id, {
          id: item.id,
          group_id: bucketGroupId,
          position: index,
        });
      }
    });
  };

  if (movedAcrossGroups) {
    recordBucket(sourceBucket, sourceGroupId);
  }
  recordBucket(destinationBucket, normalizedTargetGroupId);

  if (updatesById.size === 0) {
    return {
      nextSubjects: [...allSubjects],
      updates: [],
      movedAcrossGroups: false,
    };
  }

  const nextSubjects = allSubjects.map((item) => {
    const update = updatesById.get(item.id);
    if (!update) {
      return item;
    }
    return {
      ...item,
      group_id: update.group_id,
      position: update.position,
    };
  });

  return {
    nextSubjects,
    updates: Array.from(updatesById.values()),
    movedAcrossGroups,
  };
}

export function computeGroupMove(
  groups: readonly SubjectGroup[],
  groupId: string,
  direction: "up" | "down",
): { nextGroups: SubjectGroup[]; updates: GroupPositionUpdate[] } {
  const ordered = sortSubjectGroups(groups, "custom");
  const index = ordered.findIndex((item) => item.id === groupId);

  if (index < 0) {
    return { nextGroups: ordered, updates: [] };
  }

  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= ordered.length) {
    return { nextGroups: ordered, updates: [] };
  }

  const swapped = [...ordered];
  const [moved] = swapped.splice(index, 1);
  if (!moved) {
    return { nextGroups: ordered, updates: [] };
  }
  swapped.splice(targetIndex, 0, moved);

  const updates: GroupPositionUpdate[] = [];
  const nextGroups = swapped.map((group, position) => {
    if (group.position !== position) {
      updates.push({ id: group.id, position });
      return { ...group, position };
    }
    return group;
  });

  return { nextGroups, updates };
}
