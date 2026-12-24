"use client";

import { Clock, Pencil, Star, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/utils";
import type { StudySession, Subject, Task } from "@/types/database";
import {
  formatSessionTimeRange,
  getSessionTypeLabel,
} from "../domain/journal-rules";

interface JournalSessionCardProps {
  session: StudySession;
  subject?: Subject;
  task?: Task;
  onEdit: (session: StudySession) => void;
  onDelete: (session: StudySession) => void;
}

export function JournalSessionCard({
  session,
  subject,
  task,
  onEdit,
  onDelete,
}: JournalSessionCardProps) {
  const accentColor = subject?.color ?? "#475569";
  const durationMinutes = Math.max(1, Math.round(session.duration_seconds / 60));
  const timeRange = formatSessionTimeRange(session.started_at, session.ended_at);
  const typeLabel = getSessionTypeLabel(session.session_type);

  return (
    <article className="relative pl-6">
      {/* Ponto colorido na linha do tempo */}
      <span
        className="absolute left-0 top-5 size-3 rounded-full border-2 border-background shadow-xs"
        style={{ backgroundColor: accentColor }}
        aria-hidden="true"
      />

      <div className="rounded-2xl border border-border bg-card p-4 transition-colors hover:border-border/80 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {subject ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 text-xs font-medium text-foreground">
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: subject.color }}
                    aria-hidden="true"
                  />
                  {subject.name}
                </span>
              ) : (
                <Badge variant="outline">Matéria</Badge>
              )}

              <Badge variant="outline" className="text-[11px]">
                {typeLabel}
              </Badge>

              <span className="font-timer inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="size-3.5" aria-hidden="true" />
                {timeRange} ·{" "}
                <strong className="font-semibold text-foreground">
                  {formatDuration(durationMinutes)}
                </strong>
              </span>

              {session.focus_rating !== null ? (
                <span
                  className="font-timer inline-flex items-center gap-1 rounded-full border border-focus-strong/25 bg-focus-soft px-2 py-0.5 text-[11px] font-semibold text-focus-strong"
                  aria-label={`Nota de foco ${session.focus_rating} de 5`}
                >
                  <Star className="size-3 fill-current" aria-hidden="true" />
                  {session.focus_rating}/5
                </span>
              ) : null}
            </div>

            {task ? (
              <p className="text-sm font-medium text-foreground">{task.title}</p>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => onEdit(session)}
              aria-label={`Editar sessão de ${timeRange}`}
              title="Editar"
            >
              <Pencil className="size-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => onDelete(session)}
              aria-label={`Excluir sessão de ${timeRange}`}
              title="Excluir"
              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {(session.notes || session.difficulties) ? (
          <div className="mt-3.5 grid gap-3 border-t border-border/70 pt-3.5 sm:grid-cols-2">
            {session.notes ? (
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  O que estudei
                </p>
                <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                  {session.notes}
                </p>
              </div>
            ) : null}
            {session.difficulties ? (
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Dificuldades
                </p>
                <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">
                  {session.difficulties}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}
