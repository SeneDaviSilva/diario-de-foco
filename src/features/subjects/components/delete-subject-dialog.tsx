"use client";

import * as React from "react";
import { AlertTriangle, Archive, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatSupabaseError } from "@/lib/supabase/errors";
import type { Subject } from "@/types/database";
import {
  getSubjectUsageCounts,
  type SubjectUsageCounts,
} from "../services/subjects-service";

interface DeleteSubjectDialogProps {
  subject: Subject | null;
  onOpenChange: (open: boolean) => void;
  onArchive: (subject: Subject) => void;
  onConfirmDelete: (
    subject: Subject,
    options: { deleteSessions: boolean },
  ) => Promise<void>;
}

function DeleteSubjectContent({
  subject,
  onClose,
  onArchive,
  onConfirmDelete,
}: {
  subject: Subject;
  onClose: () => void;
  onArchive: (subject: Subject) => void;
  onConfirmDelete: (
    subject: Subject,
    options: { deleteSessions: boolean },
  ) => Promise<void>;
}) {
  const configured = isSupabaseConfigured();
  const [counts, setCounts] = React.useState<SubjectUsageCounts | null>(null);
  const [loadingCounts, setLoadingCounts] = React.useState<boolean>(configured);
  const [confirmedSessions, setConfirmedSessions] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!configured) {
      return;
    }

    let active = true;
    const supabase = createClient();

    getSubjectUsageCounts(supabase, subject.id)
      .then((result) => {
        if (!active) return;
        setCounts(result);
        setLoadingCounts(false);
      })
      .catch((err) => {
        if (!active) return;
        console.error("[delete-subject]", err);
        setError(
          formatSupabaseError(
            err,
            "Não foi possível verificar tarefas e sessões vinculadas.",
          ),
        );
        setLoadingCounts(false);
      });

    return () => {
      active = false;
    };
  }, [configured, subject.id]);

  const activeTasksCount = counts?.activeTasksCount ?? 0;
  const activeSessionsCount = counts?.activeSessionsCount ?? 0;
  const hasActiveSessions = activeSessionsCount > 0;
  const canDelete =
    !loadingCounts &&
    !deleting &&
    (!hasActiveSessions || confirmedSessions);

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      await onConfirmDelete(subject, {
        deleteSessions: hasActiveSessions,
      });
      onClose();
    } catch (err) {
      console.error("[delete-subject]", err);
      setError(
        formatSupabaseError(
          err,
          "Não foi possível excluir a matéria. Tente novamente.",
        ),
      );
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}

      {loadingCounts ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-subtle/50 px-4 py-4 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Verificando tarefas e sessões vinculadas...
        </div>
      ) : (
        <div className="space-y-3">
          {activeTasksCount > 0 ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface-subtle/60 p-3.5 text-sm text-foreground">
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <p>
                {activeTasksCount === 1
                  ? "1 tarefa vinculada a esta matéria também será excluída."
                  : `${activeTasksCount} tarefas vinculadas a esta matéria também serão excluídas.`}
              </p>
            </div>
          ) : null}

          {hasActiveSessions ? (
            <div className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3.5 text-sm">
              <div className="flex items-start gap-2.5 text-destructive">
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <p>
                  Existem{" "}
                  <strong>
                    {activeSessionsCount}{" "}
                    {activeSessionsCount === 1
                      ? "sessão registrada"
                      : "sessões registradas"}
                  </strong>{" "}
                  no seu Diário para esta matéria. Se quiser preservar seu
                  histórico e gráficos, prefira <strong>arquivar</strong>.
                </p>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-destructive/20 bg-card p-2.5 text-xs text-foreground">
                <input
                  type="checkbox"
                  checked={confirmedSessions}
                  onChange={(event) =>
                    setConfirmedSessions(event.target.checked)
                  }
                  className="mt-0.5 size-4 shrink-0 accent-[var(--destructive)]"
                />
                <span>
                  Confirmar exclusão definitiva da matéria e{" "}
                  {activeSessionsCount === 1
                    ? "da 1 sessão do diário"
                    : `das ${activeSessionsCount} sessões do diário`}
                  .
                </span>
              </label>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Nenhuma sessão ativa no diário está vinculada a esta matéria. Essa
              ação não pode ser desfeita.
            </p>
          )}
        </div>
      )}

      <DialogFooter className="gap-2 sm:justify-between">
        <div>
          {!subject.archived ? (
            <Button
              type="button"
              variant="secondary"
              disabled={deleting}
              onClick={() => {
                onArchive(subject);
                onClose();
              }}
            >
              <Archive className="size-4" aria-hidden="true" />
              Arquivar em vez de excluir
            </Button>
          ) : null}
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={deleting}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!canDelete}
            onClick={() => void handleDelete()}
          >
            {deleting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Excluindo...
              </>
            ) : (
              <>
                <Trash2 className="size-4" aria-hidden="true" />
                {hasActiveSessions ? "Excluir definitivamente" : "Excluir matéria"}
              </>
            )}
          </Button>
        </div>
      </DialogFooter>
    </div>
  );
}

export function DeleteSubjectDialog({
  subject,
  onOpenChange,
  onArchive,
  onConfirmDelete,
}: DeleteSubjectDialogProps) {
  return (
    <Dialog open={Boolean(subject)} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {subject ? `Excluir "${subject.name}"?` : "Excluir matéria"}
          </DialogTitle>
          <DialogDescription>
            Revise os itens vinculados antes de confirmar a exclusão definitiva.
          </DialogDescription>
        </DialogHeader>
        {subject ? (
          <DeleteSubjectContent
            key={subject.id}
            subject={subject}
            onClose={() => onOpenChange(false)}
            onArchive={onArchive}
            onConfirmDelete={onConfirmDelete}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
