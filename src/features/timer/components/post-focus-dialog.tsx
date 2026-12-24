"use client";

import * as React from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatDuration } from "@/lib/utils";
import type { SavedReflectionTarget } from "../context/timer-provider";
import type { SessionReflectionInput } from "../services/timer-service";

interface PostFocusDialogProps {
  target: SavedReflectionTarget | null;
  subjectName?: string;
  taskTitle?: string;
  onSkip: () => void;
  onSave: (sessionId: string, input: SessionReflectionInput) => Promise<void>;
}

const FOCUS_RATINGS = [
  { value: 1, label: "Muito baixo" },
  { value: 2, label: "Baixo" },
  { value: 3, label: "Bom" },
  { value: 4, label: "Alto" },
  { value: 5, label: "Excelente" },
] as const;

function PostFocusFormInner({
  target,
  onSkip,
  onSave,
}: {
  target: SavedReflectionTarget;
  onSkip: () => void;
  onSave: (sessionId: string, input: SessionReflectionInput) => Promise<void>;
}) {
  const [notes, setNotes] = React.useState("");
  const [difficulties, setDifficulties] = React.useState("");
  const [focusRating, setFocusRating] = React.useState<number | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSave(target.sessionId, { notes, difficulties, focusRating });
    } catch {
      setError("Não foi possível salvar suas anotações agora. A sessão de estudo já foi registrada.");
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {error}
        </p>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="reflection-notes">O que estudei? (opcional)</Label>
        <Textarea
          id="reflection-notes"
          placeholder="Ex.: Revisei Streams e resolvi 5 exercícios de Lambda..."
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="reflection-difficulties">Dificuldades (opcional)</Label>
        <Textarea
          id="reflection-difficulties"
          placeholder="Ex.: Confusão entre flatMap e map em listas aninhadas..."
          value={difficulties}
          onChange={(event) => setDifficulties(event.target.value)}
          className="min-h-[72px]"
        />
      </div>

      <div className="space-y-2">
        <Label>Nota de foco (opcional)</Label>
        <div
          role="radiogroup"
          aria-label="Nota de foco de 1 a 5"
          className="grid grid-cols-5 gap-2"
        >
          {FOCUS_RATINGS.map((option) => {
            const selected = focusRating === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`${option.value} de 5 — ${option.label}`}
                title={option.label}
                onClick={() =>
                  setFocusRating(selected ? null : option.value)
                }
                className={cn(
                  "font-timer flex h-11 cursor-pointer flex-col items-center justify-center rounded-xl border text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  selected
                    ? "border-focus-strong bg-focus-button text-focus-foreground shadow-xs"
                    : "border-border bg-background text-foreground hover:bg-surface-subtle",
                )}
              >
                {option.value}
              </button>
            );
          })}
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onSkip} disabled={saving}>
          Pular
        </Button>
        <Button type="submit" variant="focus" disabled={saving}>
          {saving ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Salvando...
            </>
          ) : (
            "Salvar no diário"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function PostFocusDialog({
  target,
  subjectName,
  taskTitle,
  onSkip,
  onSave,
}: PostFocusDialogProps) {
  const durationLabel = target
    ? formatDuration(Math.max(1, Math.round(target.durationSeconds / 60)))
    : "";

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && onSkip()}>
      <DialogContent>
        <DialogHeader>
          <div className="mb-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-break-soft px-2.5 py-1 text-xs font-medium text-break-strong">
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            {durationLabel} registrados
          </div>
          <DialogTitle>Como foi sua sessão de foco?</DialogTitle>
          <DialogDescription>
            {subjectName ? (
              <>
                {subjectName}
                {taskTitle ? ` · ${taskTitle}` : ""}.{" "}
              </>
            ) : null}
            Sua sessão já foi salva — adicione anotações rápidas se quiser.
          </DialogDescription>
        </DialogHeader>

        {target ? (
          <PostFocusFormInner
            key={target.sessionId}
            target={target}
            onSkip={onSkip}
            onSave={onSave}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
