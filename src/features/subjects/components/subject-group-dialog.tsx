"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatSupabaseError } from "@/lib/supabase/errors";
import { cn } from "@/lib/utils";
import type { Subject, SubjectGroup } from "@/types/database";
import {
  subjectGroupFormSchema,
  type SubjectGroupFormInput,
} from "../schemas";

interface SubjectGroupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  group: SubjectGroup | null;
  availableSubjects: Subject[];
  initialSelectedSubjectIds?: readonly string[];
  onCreate: (
    name: string,
    selectedSubjectIds: string[],
  ) => Promise<void>;
  onRename: (groupId: string, name: string) => Promise<void>;
}

interface InnerProps {
  group: SubjectGroup | null;
  availableSubjects: Subject[];
  initialSelectedSubjectIds: readonly string[];
  onCancel: () => void;
  onSubmit: (name: string, selectedSubjectIds: string[]) => Promise<void>;
}

function SubjectGroupFormInner({
  group,
  availableSubjects,
  initialSelectedSubjectIds,
  onCancel,
  onSubmit,
}: InnerProps) {
  const [selectedIds, setSelectedIds] = React.useState<string[]>([
    ...initialSelectedSubjectIds,
  ]);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SubjectGroupFormInput>({
    resolver: zodResolver(subjectGroupFormSchema),
    defaultValues: {
      name: group?.name ?? "",
    },
  });

  const toggleSubject = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleValidSubmit = async (values: SubjectGroupFormInput) => {
    setSubmitError(null);
    try {
      await onSubmit(values.name, selectedIds);
    } catch (err) {
      console.error("[subject-group-form]", err);
      setSubmitError(
        formatSupabaseError(
          err,
          "Não foi possível salvar o grupo. Tente novamente.",
        ),
      );
    }
  };

  return (
    <form
      onSubmit={handleSubmit(handleValidSubmit)}
      className="space-y-5"
      noValidate
    >
      {submitError ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {submitError}
        </p>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="subject-group-name">Nome do grupo</Label>
        <Input
          id="subject-group-name"
          placeholder="Ex.: Programação, Faculdade, Idiomas, Concurso"
          aria-invalid={Boolean(errors.name)}
          autoFocus
          {...register("name")}
        />
        {errors.name ? (
          <p className="text-xs text-destructive">{errors.name.message}</p>
        ) : null}
      </div>

      {!group && availableSubjects.length > 0 ? (
        <div className="space-y-2">
          <Label>Incluir matérias neste grupo agora (opcional)</Label>
          <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-border bg-surface-subtle/40 p-2.5">
            {availableSubjects.map((subject) => {
              const checked = selectedIds.includes(subject.id);
              return (
                <label
                  key={subject.id}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors",
                    checked
                      ? "bg-card text-foreground shadow-xs"
                      : "hover:bg-card/60",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSubject(subject.id)}
                      className="size-4 accent-[var(--focus-button)]"
                    />
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: subject.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium">{subject.name}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      ) : null}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" variant="focus" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Salvando...
            </>
          ) : group ? (
            "Renomear grupo"
          ) : (
            "Criar grupo"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function SubjectGroupDialog({
  open,
  onOpenChange,
  group,
  availableSubjects,
  initialSelectedSubjectIds = [],
  onCreate,
  onRename,
}: SubjectGroupDialogProps) {
  const formKey = group
    ? `edit-${group.id}`
    : `new-${initialSelectedSubjectIds.join(",")}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {group ? "Renomear grupo" : "Novo grupo de matérias"}
          </DialogTitle>
          <DialogDescription>
            {group
              ? "Escolha o novo nome para este pacote de matérias."
              : "Agrupe matérias relacionadas para manter sua visão organizada."}
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <SubjectGroupFormInner
            key={formKey}
            group={group}
            availableSubjects={availableSubjects}
            initialSelectedSubjectIds={initialSelectedSubjectIds}
            onCancel={() => onOpenChange(false)}
            onSubmit={async (name, selectedIds) => {
              if (group) {
                await onRename(group.id, name);
              } else {
                await onCreate(name, selectedIds);
              }
              onOpenChange(false);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
