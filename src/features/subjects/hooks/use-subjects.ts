"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { syncObsidianVaultFromSupabase } from "@/features/settings/lib/obsidian-fs-sync";
import { queryKeys } from "@/lib/query/query-keys";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatSupabaseError } from "@/lib/supabase/errors";
import type { Subject, SubjectGroup } from "@/types/database";
import {
  computeGroupMove,
  computeSubjectMove,
  sortSubjectGroups,
  sortSubjects,
  type GroupPositionUpdate,
  type SubjectOrderUpdate,
} from "../domain/subject-helpers";
import type { SubjectFormInput } from "../schemas";
import {
  applySubjectGroupPositions,
  applySubjectOrderUpdates,
  createSubject,
  createSubjectGroup,
  deleteSubject,
  deleteSubjectGroup,
  listSubjectGroups,
  listSubjects,
  renameSubjectGroup,
  setSubjectArchived,
  updateSubject,
} from "../services/subjects-service";

async function runBackgroundObsidianSync(): Promise<void> {
  const result = await syncObsidianVaultFromSupabase({ interactive: false });
  if (result.status === "synced" && result.written > 0) {
    toast.info("Cofre do Obsidian atualizado.");
  } else if (result.status === "needs-permission") {
    toast.info("Permissão necessária para atualizar o Obsidian.", {
      action: {
        label: "Sincronizar agora",
        onClick: () => {
          void syncObsidianVaultFromSupabase({ interactive: true }).then(
            (retry) => {
              if (retry.status === "synced") {
                toast.success("Obsidian atualizado!");
              } else if (retry.status === "error" && retry.message) {
                toast.error(retry.message);
              } else if (retry.status === "needs-permission") {
                toast.error(
                  "Permissão de escrita não concedida pelo navegador.",
                );
              }
            },
          );
        },
      },
    });
  } else if (result.status === "error" && result.message) {
    toast.error(`Obsidian: ${result.message}`);
  }
}

export function useSubjects() {
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();

  const subjectsQuery = useQuery({
    queryKey: queryKeys.subjects.all,
    queryFn: () => listSubjects(createClient()),
    enabled: configured,
  });

  const groupsQuery = useQuery({
    queryKey: queryKeys.subjectGroups.all,
    queryFn: () => listSubjectGroups(createClient()),
    enabled: configured,
  });

  const subjects = React.useMemo(
    () => sortSubjects(subjectsQuery.data ?? []),
    [subjectsQuery.data],
  );
  const groups = React.useMemo(
    () => sortSubjectGroups(groupsQuery.data ?? []),
    [groupsQuery.data],
  );

  const loading =
    configured && (subjectsQuery.isPending || groupsQuery.isPending);
  const rawError = subjectsQuery.error ?? groupsQuery.error;
  const error = !configured
    ? "Configure o Supabase no arquivo .env.local para gerenciar matérias."
    : rawError
      ? formatSupabaseError(
          rawError,
          "Não foi possível carregar suas matérias. Tente novamente.",
        )
      : null;

  const refetch = React.useCallback(async () => {
    if (!configured) {
      return;
    }
    await Promise.all([subjectsQuery.refetch(), groupsQuery.refetch()]);
  }, [configured, subjectsQuery, groupsQuery]);

  const createMutation = useMutation({
    mutationFn: async (input: SubjectFormInput) => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("Você precisa estar conectado para criar uma matéria.");
      }

      const targetGroupId = input.groupId || null;
      const currentSubjects =
        queryClient.getQueryData<Subject[]>(queryKeys.subjects.all) ?? [];
      const nextPosition = currentSubjects.filter(
        (item) => !item.archived && (item.group_id ?? null) === targetGroupId,
      ).length;

      return createSubject(supabase, user.id, input, nextPosition);
    },
    onSuccess: (created) => {
      queryClient.setQueryData<Subject[]>(
        queryKeys.subjects.all,
        (prev = []) => sortSubjects([...prev, created]),
      );
      toast.success(`Matéria "${created.name}" criada.`);
      void runBackgroundObsidianSync();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: SubjectFormInput }) =>
      updateSubject(createClient(), id, input),
    onSuccess: (updated) => {
      queryClient.setQueryData<Subject[]>(
        queryKeys.subjects.all,
        (prev = []) =>
          sortSubjects(
            prev.map((item) => (item.id === updated.id ? updated : item)),
          ),
      );
      toast.success(`Matéria "${updated.name}" atualizada.`);
      void runBackgroundObsidianSync();
    },
  });

  const revertArchiveMutation = useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) =>
      setSubjectArchived(createClient(), id, archived),
    onSuccess: (reverted) => {
      queryClient.setQueryData<Subject[]>(
        queryKeys.subjects.all,
        (prev = []) =>
          sortSubjects(
            prev.map((item) => (item.id === reverted.id ? reverted : item)),
          ),
      );
    },
    onError: () => {
      toast.error("Não foi possível desfazer a alteração.");
    },
  });

  const toggleArchiveMutation = useMutation({
    mutationFn: (subject: Subject) =>
      setSubjectArchived(createClient(), subject.id, !subject.archived),
    onMutate: async (subject) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.subjects.all });
      const previous =
        queryClient.getQueryData<Subject[]>(queryKeys.subjects.all) ?? [];
      const nextArchived = !subject.archived;
      queryClient.setQueryData<Subject[]>(
        queryKeys.subjects.all,
        (prev = []) =>
          sortSubjects(
            prev.map((item) =>
              item.id === subject.id
                ? { ...item, archived: nextArchived }
                : item,
            ),
          ),
      );
      return { previous };
    },
    onSuccess: (updated, subject) => {
      queryClient.setQueryData<Subject[]>(
        queryKeys.subjects.all,
        (prev = []) =>
          sortSubjects(
            prev.map((item) => (item.id === updated.id ? updated : item)),
          ),
      );
      void runBackgroundObsidianSync();
      toast.success(
        updated.archived
          ? `Matéria "${subject.name}" arquivada.`
          : `Matéria "${subject.name}" restaurada.`,
        {
          action: {
            label: "Desfazer",
            onClick: () => {
              revertArchiveMutation.mutate({
                id: subject.id,
                archived: subject.archived,
              });
            },
          },
        },
      );
    },
    onError: (err, _subject, context) => {
      console.error("[subjects]", err);
      if (context?.previous) {
        queryClient.setQueryData<Subject[]>(
          queryKeys.subjects.all,
          context.previous,
        );
      }
      toast.error(
        formatSupabaseError(
          err,
          "Não foi possível atualizar o status da matéria.",
        ),
      );
    },
  });

  const createGroupMutation = useMutation({
    mutationFn: async (variables: {
      name: string;
      initialSubjectIds: readonly string[];
    }) => {
      const currentGroups =
        queryClient.getQueryData<SubjectGroup[]>(queryKeys.subjectGroups.all) ??
        [];
      return createSubjectGroup(
        createClient(),
        variables.name,
        currentGroups.length,
        variables.initialSubjectIds,
      );
    },
    onSuccess: (created, variables) => {
      queryClient.setQueryData<SubjectGroup[]>(
        queryKeys.subjectGroups.all,
        (prev = []) => sortSubjectGroups([...prev, created]),
      );
      if (variables.initialSubjectIds.length > 0) {
        const positionById = new Map(
          variables.initialSubjectIds.map((id, index) => [id, index]),
        );
        queryClient.setQueryData<Subject[]>(
          queryKeys.subjects.all,
          (prev = []) =>
            sortSubjects(
              prev.map((item) => {
                const nextPos = positionById.get(item.id);
                return nextPos !== undefined
                  ? { ...item, group_id: created.id, position: nextPos }
                  : item;
              }),
            ),
        );
      }
      toast.success(
        variables.initialSubjectIds.length > 0
          ? `Grupo "${created.name}" criado com ${variables.initialSubjectIds.length} ${variables.initialSubjectIds.length === 1 ? "matéria" : "matérias"}.`
          : `Grupo "${created.name}" criado.`,
      );
      void runBackgroundObsidianSync();
    },
  });

  const renameGroupMutation = useMutation({
    mutationFn: ({ groupId, name }: { groupId: string; name: string }) =>
      renameSubjectGroup(createClient(), groupId, name),
    onSuccess: (updated) => {
      queryClient.setQueryData<SubjectGroup[]>(
        queryKeys.subjectGroups.all,
        (prev = []) =>
          sortSubjectGroups(
            prev.map((item) => (item.id === updated.id ? updated : item)),
          ),
      );
      toast.success(`Grupo renomeado para "${updated.name}".`);
      void runBackgroundObsidianSync();
    },
  });

  const deleteGroupMutation = useMutation({
    mutationFn: (group: SubjectGroup) =>
      deleteSubjectGroup(createClient(), group.id),
    onMutate: async (group) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: queryKeys.subjectGroups.all }),
        queryClient.cancelQueries({ queryKey: queryKeys.subjects.all }),
      ]);
      const previousGroups =
        queryClient.getQueryData<SubjectGroup[]>(queryKeys.subjectGroups.all) ??
        [];
      const previousSubjects =
        queryClient.getQueryData<Subject[]>(queryKeys.subjects.all) ?? [];

      queryClient.setQueryData<SubjectGroup[]>(
        queryKeys.subjectGroups.all,
        (prev = []) => prev.filter((item) => item.id !== group.id),
      );
      queryClient.setQueryData<Subject[]>(
        queryKeys.subjects.all,
        (prev = []) =>
          sortSubjects(
            prev.map((item) =>
              item.group_id === group.id ? { ...item, group_id: null } : item,
            ),
          ),
      );
      return { previousGroups, previousSubjects };
    },
    onSuccess: (_data, group) => {
      toast.success(
        `Grupo "${group.name}" removido. As matérias foram mantidas em "Sem grupo".`,
      );
      void runBackgroundObsidianSync();
    },
    onError: (err, _group, context) => {
      console.error("[subjects-group]", err);
      if (context?.previousGroups) {
        queryClient.setQueryData<SubjectGroup[]>(
          queryKeys.subjectGroups.all,
          context.previousGroups,
        );
      }
      if (context?.previousSubjects) {
        queryClient.setQueryData<Subject[]>(
          queryKeys.subjects.all,
          context.previousSubjects,
        );
      }
      toast.error(
        formatSupabaseError(err, "Não foi possível remover o grupo."),
      );
    },
  });

  const moveSubjectMutation = useMutation({
    mutationFn: (variables: {
      activeId: string;
      targetGroupId: string | null;
      nextSubjects: Subject[];
      updates: SubjectOrderUpdate[];
      movedAcrossGroups: boolean;
    }) => applySubjectOrderUpdates(createClient(), variables.updates),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.subjects.all });
      const previous =
        queryClient.getQueryData<Subject[]>(queryKeys.subjects.all) ?? [];
      queryClient.setQueryData<Subject[]>(
        queryKeys.subjects.all,
        sortSubjects(variables.nextSubjects, "custom"),
      );
      return { previous };
    },
    onSuccess: (_data, variables, context) => {
      if (variables.movedAcrossGroups) {
        const subject = context?.previous.find(
          (item) => item.id === variables.activeId,
        );
        const currentGroups =
          queryClient.getQueryData<SubjectGroup[]>(
            queryKeys.subjectGroups.all,
          ) ?? [];
        const targetGroupName = variables.targetGroupId
          ? currentGroups.find((g) => g.id === variables.targetGroupId)?.name
          : null;
        if (subject) {
          toast.success(
            targetGroupName
              ? `"${subject.name}" movida para "${targetGroupName}".`
              : `"${subject.name}" movida para "Sem grupo".`,
          );
        }
        void runBackgroundObsidianSync();
      }
    },
    onError: (err, _variables, context) => {
      console.error("[subjects-order]", err);
      if (context?.previous) {
        queryClient.setQueryData<Subject[]>(
          queryKeys.subjects.all,
          context.previous,
        );
      }
      toast.error(
        formatSupabaseError(err, "Não foi possível reordenar a matéria."),
      );
    },
  });

  const reorderGroupMutation = useMutation({
    mutationFn: (variables: {
      nextGroups: SubjectGroup[];
      updates: GroupPositionUpdate[];
    }) => applySubjectGroupPositions(createClient(), variables.updates),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({
        queryKey: queryKeys.subjectGroups.all,
      });
      const previous =
        queryClient.getQueryData<SubjectGroup[]>(queryKeys.subjectGroups.all) ??
        [];
      queryClient.setQueryData<SubjectGroup[]>(
        queryKeys.subjectGroups.all,
        variables.nextGroups,
      );
      return { previous };
    },
    onError: (err, _variables, context) => {
      console.error("[subjects-group-order]", err);
      if (context?.previous) {
        queryClient.setQueryData<SubjectGroup[]>(
          queryKeys.subjectGroups.all,
          context.previous,
        );
      }
      toast.error(
        formatSupabaseError(err, "Não foi possível reordenar o grupo."),
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: ({
      subject,
      options,
    }: {
      subject: Subject;
      options?: { deleteSessions?: boolean };
    }) => deleteSubject(createClient(), subject.id, options),
    onSuccess: (_data, variables) => {
      queryClient.setQueryData<Subject[]>(
        queryKeys.subjects.all,
        (prev = []) => prev.filter((item) => item.id !== variables.subject.id),
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.studySessions.all,
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.dashboard.all,
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.journal.all,
      });
      toast.success(`Matéria "${variables.subject.name}" excluída.`);
      void runBackgroundObsidianSync();
    },
  });

  const create = React.useCallback(
    (input: SubjectFormInput) => createMutation.mutateAsync(input),
    [createMutation],
  );

  const update = React.useCallback(
    (id: string, input: SubjectFormInput) =>
      updateMutation.mutateAsync({ id, input }),
    [updateMutation],
  );

  const toggleArchive = React.useCallback(
    async (subject: Subject) => {
      toggleArchiveMutation.mutate(subject);
    },
    [toggleArchiveMutation],
  );

  const createGroup = React.useCallback(
    (name: string, initialSubjectIds: readonly string[] = []) =>
      createGroupMutation.mutateAsync({ name, initialSubjectIds }),
    [createGroupMutation],
  );

  const renameGroup = React.useCallback(
    (groupId: string, name: string) =>
      renameGroupMutation.mutateAsync({ groupId, name }),
    [renameGroupMutation],
  );

  const deleteGroup = React.useCallback(
    async (group: SubjectGroup) => {
      deleteGroupMutation.mutate(group);
    },
    [deleteGroupMutation],
  );

  const moveAndReorderSubject = React.useCallback(
    async (
      activeId: string,
      targetGroupId: string | null,
      overSubjectId: string | null = null,
    ) => {
      const currentSubjects =
        queryClient.getQueryData<Subject[]>(queryKeys.subjects.all) ?? subjects;
      const currentGroups =
        queryClient.getQueryData<SubjectGroup[]>(queryKeys.subjectGroups.all) ??
        groups;
      const validGroupIds = new Set(currentGroups.map((group) => group.id));
      const { nextSubjects, updates, movedAcrossGroups } = computeSubjectMove(
        currentSubjects,
        validGroupIds,
        activeId,
        targetGroupId,
        overSubjectId,
      );

      if (updates.length === 0) {
        return;
      }

      const normalizedTarget =
        targetGroupId && validGroupIds.has(targetGroupId) ? targetGroupId : null;

      moveSubjectMutation.mutate({
        activeId,
        targetGroupId: normalizedTarget,
        nextSubjects,
        updates,
        movedAcrossGroups,
      });
    },
    [groups, moveSubjectMutation, queryClient, subjects],
  );

  const moveSubjectToGroup = React.useCallback(
    async (subject: Subject, targetGroupId: string | null) => {
      await moveAndReorderSubject(subject.id, targetGroupId, null);
    },
    [moveAndReorderSubject],
  );

  const reorderGroup = React.useCallback(
    async (groupId: string, direction: "up" | "down") => {
      const currentGroups =
        queryClient.getQueryData<SubjectGroup[]>(queryKeys.subjectGroups.all) ??
        groups;
      const { nextGroups, updates } = computeGroupMove(
        currentGroups,
        groupId,
        direction,
      );
      if (updates.length === 0) {
        return;
      }

      reorderGroupMutation.mutate({ nextGroups, updates });
    },
    [groups, queryClient, reorderGroupMutation],
  );

  const remove = React.useCallback(
    async (subject: Subject, options?: { deleteSessions?: boolean }) => {
      await deleteMutation.mutateAsync({ subject, options });
    },
    [deleteMutation],
  );

  const activeSubjects = React.useMemo(
    () => subjects.filter((item) => !item.archived),
    [subjects],
  );
  const archivedSubjects = React.useMemo(
    () => subjects.filter((item) => item.archived),
    [subjects],
  );

  return {
    subjects,
    groups,
    activeSubjects,
    archivedSubjects,
    loading,
    error,
    refetch,
    create,
    update,
    remove,
    toggleArchive,
    createGroup,
    renameGroup,
    deleteGroup,
    reorderGroup,
    moveSubjectToGroup,
    moveAndReorderSubject,
  };
}
