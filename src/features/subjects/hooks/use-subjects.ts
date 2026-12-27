"use client";

import * as React from "react";
import { toast } from "sonner";
import { syncObsidianVaultFromSupabase } from "@/features/settings/lib/obsidian-fs-sync";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatSupabaseError } from "@/lib/supabase/errors";
import type { Subject, SubjectGroup } from "@/types/database";
import {
  computeGroupMove,
  computeSubjectMove,
  sortSubjectGroups,
  sortSubjects,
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
  const [subjects, setSubjects] = React.useState<Subject[]>([]);
  const [groups, setGroups] = React.useState<SubjectGroup[]>([]);
  const [loading, setLoading] = React.useState<boolean>(configured);
  const [error, setError] = React.useState<string | null>(
    configured
      ? null
      : "Configure o Supabase no arquivo .env.local para gerenciar matérias.",
  );

  const fetchAll = React.useCallback(async () => {
    if (!configured) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const [subjectsData, groupsData] = await Promise.all([
        listSubjects(supabase),
        listSubjectGroups(supabase),
      ]);
      setSubjects(sortSubjects(subjectsData));
      setGroups(sortSubjectGroups(groupsData));
    } catch (err) {
      console.error("[subjects]", err);
      setError(
        formatSupabaseError(
          err,
          "Não foi possível carregar suas matérias. Tente novamente.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [configured]);

  React.useEffect(() => {
    if (!configured) {
      return;
    }

    let active = true;
    const supabase = createClient();

    Promise.all([listSubjects(supabase), listSubjectGroups(supabase)])
      .then(([subjectsData, groupsData]) => {
        if (!active) return;
        setSubjects(sortSubjects(subjectsData));
        setGroups(sortSubjectGroups(groupsData));
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        console.error("[subjects]", err);
        setError(
          formatSupabaseError(
            err,
            "Não foi possível carregar suas matérias. Tente novamente.",
          ),
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [configured]);

  const create = React.useCallback(
    async (input: SubjectFormInput) => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("Você precisa estar conectado para criar uma matéria.");
      }

      const targetGroupId = input.groupId || null;
      const nextPosition = subjects.filter(
        (item) => !item.archived && (item.group_id ?? null) === targetGroupId,
      ).length;

      const created = await createSubject(supabase, user.id, input, nextPosition);
      setError(null);
      setSubjects((prev) => sortSubjects([...prev, created]));
      toast.success(`Matéria "${created.name}" criada.`);
      void runBackgroundObsidianSync();
      return created;
    },
    [subjects],
  );

  const update = React.useCallback(async (id: string, input: SubjectFormInput) => {
    const supabase = createClient();
    const updated = await updateSubject(supabase, id, input);
    setSubjects((prev) =>
      sortSubjects(prev.map((item) => (item.id === id ? updated : item))),
    );
    toast.success(`Matéria "${updated.name}" atualizada.`);
    void runBackgroundObsidianSync();
    return updated;
  }, []);

  const toggleArchive = React.useCallback(async (subject: Subject) => {
    const nextArchived = !subject.archived;
    const supabase = createClient();

    setSubjects((prev) =>
      sortSubjects(
        prev.map((item) =>
          item.id === subject.id ? { ...item, archived: nextArchived } : item,
        ),
      ),
    );

    try {
      const updated = await setSubjectArchived(
        supabase,
        subject.id,
        nextArchived,
      );
      setSubjects((prev) =>
        sortSubjects(prev.map((item) => (item.id === subject.id ? updated : item))),
      );
      void runBackgroundObsidianSync();

      toast.success(
        nextArchived
          ? `Matéria "${subject.name}" arquivada.`
          : `Matéria "${subject.name}" restaurada.`,
        {
          action: {
            label: "Desfazer",
            onClick: () => {
              void setSubjectArchived(supabase, subject.id, subject.archived)
                .then((reverted) => {
                  setSubjects((prev) =>
                    sortSubjects(
                      prev.map((item) =>
                        item.id === subject.id ? reverted : item,
                      ),
                    ),
                  );
                })
                .catch(() => {
                  toast.error("Não foi possível desfazer a alteração.");
                });
            },
          },
        },
      );
    } catch (err) {
      console.error("[subjects]", err);
      setSubjects((prev) =>
        sortSubjects(
          prev.map((item) =>
            item.id === subject.id
              ? { ...item, archived: subject.archived }
              : item,
          ),
        ),
      );
      toast.error(
        formatSupabaseError(
          err,
          "Não foi possível atualizar o status da matéria.",
        ),
      );
    }
  }, []);

  const createGroup = React.useCallback(
    async (name: string, initialSubjectIds: readonly string[] = []) => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("Você precisa estar conectado para criar um grupo.");
      }

      const created = await createSubjectGroup(
        supabase,
        user.id,
        name,
        groups.length,
        initialSubjectIds,
      );

      setGroups((prev) => sortSubjectGroups([...prev, created]));
      if (initialSubjectIds.length > 0) {
        const movedIds = new Set(initialSubjectIds);
        setSubjects((prev) =>
          sortSubjects(
            prev.map((item) =>
              movedIds.has(item.id) ? { ...item, group_id: created.id } : item,
            ),
          ),
        );
      }

      toast.success(
        initialSubjectIds.length > 0
          ? `Grupo "${created.name}" criado com ${initialSubjectIds.length} ${initialSubjectIds.length === 1 ? "matéria" : "matérias"}.`
          : `Grupo "${created.name}" criado.`,
      );
      void runBackgroundObsidianSync();
      return created;
    },
    [groups.length],
  );

  const renameGroup = React.useCallback(async (groupId: string, name: string) => {
    const supabase = createClient();
    const updated = await renameSubjectGroup(supabase, groupId, name);
    setGroups((prev) =>
      sortSubjectGroups(
        prev.map((item) => (item.id === groupId ? updated : item)),
      ),
    );
    toast.success(`Grupo renomeado para "${updated.name}".`);
    void runBackgroundObsidianSync();
    return updated;
  }, []);

  const deleteGroup = React.useCallback(
    async (group: SubjectGroup) => {
      const previousGroups = groups;
      const previousSubjects = subjects;

      setGroups((prev) => prev.filter((item) => item.id !== group.id));
      setSubjects((prev) =>
        sortSubjects(
          prev.map((item) =>
            item.group_id === group.id ? { ...item, group_id: null } : item,
          ),
        ),
      );

      try {
        const supabase = createClient();
        await deleteSubjectGroup(supabase, group.id);
        toast.success(
          `Grupo "${group.name}" removido. As matérias foram mantidas em "Sem grupo".`,
        );
        void runBackgroundObsidianSync();
      } catch (err) {
        console.error("[subjects-group]", err);
        setGroups(previousGroups);
        setSubjects(previousSubjects);
        toast.error(
          formatSupabaseError(err, "Não foi possível remover o grupo."),
        );
      }
    },
    [groups, subjects],
  );

  const moveAndReorderSubject = React.useCallback(
    async (
      activeId: string,
      targetGroupId: string | null,
      overSubjectId: string | null = null,
    ) => {
      const validGroupIds = new Set(groups.map((group) => group.id));
      const { nextSubjects, updates, movedAcrossGroups } = computeSubjectMove(
        subjects,
        validGroupIds,
        activeId,
        targetGroupId,
        overSubjectId,
      );

      if (updates.length === 0) {
        return;
      }

      const previousSubjects = subjects;
      setSubjects(sortSubjects(nextSubjects, "custom"));

      try {
        const supabase = createClient();
        await applySubjectOrderUpdates(supabase, updates);

        if (movedAcrossGroups) {
          const subject = subjects.find((item) => item.id === activeId);
          const normalizedTarget =
            targetGroupId && validGroupIds.has(targetGroupId)
              ? targetGroupId
              : null;
          const targetGroupName = normalizedTarget
            ? groups.find((g) => g.id === normalizedTarget)?.name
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
      } catch (err) {
        console.error("[subjects-order]", err);
        setSubjects(previousSubjects);
        toast.error(
          formatSupabaseError(err, "Não foi possível reordenar a matéria."),
        );
      }
    },
    [groups, subjects],
  );

  const moveSubjectToGroup = React.useCallback(
    async (subject: Subject, targetGroupId: string | null) => {
      await moveAndReorderSubject(subject.id, targetGroupId, null);
    },
    [moveAndReorderSubject],
  );

  const reorderGroup = React.useCallback(
    async (groupId: string, direction: "up" | "down") => {
      const { nextGroups, updates } = computeGroupMove(
        groups,
        groupId,
        direction,
      );
      if (updates.length === 0) {
        return;
      }

      const previousGroups = groups;
      setGroups(nextGroups);

      try {
        const supabase = createClient();
        await applySubjectGroupPositions(supabase, updates);
      } catch (err) {
        console.error("[subjects-group-order]", err);
        setGroups(previousGroups);
        toast.error(
          formatSupabaseError(err, "Não foi possível reordenar o grupo."),
        );
      }
    },
    [groups],
  );

  const remove = React.useCallback(
    async (subject: Subject, options?: { deleteSessions?: boolean }) => {
      const supabase = createClient();
      await deleteSubject(supabase, subject.id, options);
      setSubjects((prev) => prev.filter((item) => item.id !== subject.id));
      toast.success(`Matéria "${subject.name}" excluída.`);
      void runBackgroundObsidianSync();
    },
    [],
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
    refetch: fetchAll,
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
