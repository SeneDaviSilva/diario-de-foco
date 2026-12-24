"use client";

import * as React from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatSupabaseError } from "@/lib/supabase/errors";
import type { Subject } from "@/types/database";
import { sortSubjects } from "../domain/subject-helpers";
import type { SubjectFormInput } from "../schemas";
import {
  createSubject,
  listSubjects,
  setSubjectArchived,
  updateSubject,
} from "../services/subjects-service";

export function useSubjects() {
  const configured = isSupabaseConfigured();
  const [subjects, setSubjects] = React.useState<Subject[]>([]);
  const [loading, setLoading] = React.useState<boolean>(configured);
  const [error, setError] = React.useState<string | null>(
    configured ? null : "Configure o Supabase no arquivo .env.local para gerenciar matérias.",
  );

  const fetchSubjects = React.useCallback(async () => {
    if (!configured) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const data = await listSubjects(supabase);
      setSubjects(sortSubjects(data));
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

    listSubjects(supabase)
      .then((data) => {
        if (!active) return;
        setSubjects(sortSubjects(data));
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

  const create = React.useCallback(async (input: SubjectFormInput) => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      throw new Error("Você precisa estar conectado para criar uma matéria.");
    }

    const created = await createSubject(supabase, user.id, input);
    setError(null);
    setSubjects((prev) => sortSubjects([...prev, created]));
    toast.success(`Matéria "${created.name}" criada.`);
    return created;
  }, []);

  const update = React.useCallback(async (id: string, input: SubjectFormInput) => {
    const supabase = createClient();
    const updated = await updateSubject(supabase, id, input);
    setSubjects((prev) =>
      sortSubjects(prev.map((item) => (item.id === id ? updated : item))),
    );
    toast.success(`Matéria "${updated.name}" atualizada.`);
    return updated;
  }, []);

  const toggleArchive = React.useCallback(
    async (subject: Subject) => {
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
              item.id === subject.id ? { ...item, archived: subject.archived } : item,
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
    activeSubjects,
    archivedSubjects,
    loading,
    error,
    refetch: fetchSubjects,
    create,
    update,
    toggleArchive,
  };
}
