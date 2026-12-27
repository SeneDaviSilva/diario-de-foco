"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Loader2 } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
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
import { Select } from "@/components/ui/select";
import { formatSupabaseError } from "@/lib/supabase/errors";
import { cn } from "@/lib/utils";
import type { Subject, SubjectGroup } from "@/types/database";
import { SUBJECT_COLORS, SUBJECT_ICONS } from "../constants";
import { minutesToHours } from "../domain/subject-helpers";
import { subjectFormSchema, type SubjectFormInput } from "../schemas";

interface SubjectFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subject: Subject | null;
  groups: SubjectGroup[];
  defaultGroupId?: string | null;
  onSubmit: (values: SubjectFormInput) => Promise<void>;
}

interface InnerFormProps {
  subject: Subject | null;
  groups: SubjectGroup[];
  defaultGroupId?: string | null;
  onCancel: () => void;
  onSubmit: (values: SubjectFormInput) => Promise<void>;
}

function SubjectFormInner({
  subject,
  groups,
  defaultGroupId,
  onCancel,
  onSubmit,
}: InnerFormProps) {
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SubjectFormInput>({
    resolver: zodResolver(subjectFormSchema),
    defaultValues: {
      name: subject?.name ?? "",
      groupId: subject ? (subject.group_id ?? "") : (defaultGroupId ?? ""),
      color: subject?.color ?? SUBJECT_COLORS[0].hex,
      icon: subject?.icon ?? SUBJECT_ICONS[0].name,
      weeklyGoalHours: subject ? minutesToHours(subject.weekly_goal_minutes) : 4,
    },
  });

  const selectedColor = useWatch({ control, name: "color" });
  const selectedIcon = useWatch({ control, name: "icon" });

  const handleValidSubmit = async (values: SubjectFormInput) => {
    setSubmitError(null);
    try {
      await onSubmit(values);
    } catch (err) {
      console.error("[subject-form]", err);
      setSubmitError(
        formatSupabaseError(
          err,
          "Não foi possível salvar a matéria. Tente novamente.",
        ),
      );
    }
  };

  return (
    <form onSubmit={handleSubmit(handleValidSubmit)} className="space-y-5" noValidate>
      {submitError ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {submitError}
        </p>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="subject-name">Nome da matéria</Label>
        <Input
          id="subject-name"
          placeholder="Ex.: Cálculo I, Inglês, Programação"
          aria-invalid={Boolean(errors.name)}
          autoFocus
          {...register("name")}
        />
        {errors.name ? (
          <p className="text-xs text-destructive">{errors.name.message}</p>
        ) : null}
      </div>

      {groups.length > 0 ? (
        <div className="space-y-2">
          <Label htmlFor="subject-group">Grupo (opcional)</Label>
          <Select id="subject-group" {...register("groupId")}>
            <option value="">Sem grupo</option>
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </Select>
        </div>
      ) : null}

      <div className="space-y-2">
        <Label>Cor</Label>
        <div
          role="radiogroup"
          aria-label="Cor da matéria"
          className="grid grid-cols-5 gap-2.5 sm:grid-cols-10"
        >
          {SUBJECT_COLORS.map((colorOption) => {
            const active =
              selectedColor.toLowerCase() === colorOption.hex.toLowerCase();
            return (
              <button
                key={colorOption.hex}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={colorOption.label}
                title={colorOption.label}
                onClick={() =>
                  setValue("color", colorOption.hex, { shouldValidate: true })
                }
                className={cn(
                  "flex size-9 cursor-pointer items-center justify-center rounded-xl transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  active && "ring-2 ring-foreground ring-offset-2 ring-offset-card",
                )}
                style={{ backgroundColor: colorOption.hex }}
              >
                {active ? (
                  <Check className="size-4 text-white drop-shadow-xs" aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>
        {errors.color ? (
          <p className="text-xs text-destructive">{errors.color.message}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label>Ícone</Label>
        <div
          role="radiogroup"
          aria-label="Ícone da matéria"
          className="grid grid-cols-7 gap-2"
        >
          {SUBJECT_ICONS.map((iconOption) => {
            const Icon = iconOption.icon;
            const active = selectedIcon === iconOption.name;
            return (
              <button
                key={iconOption.name}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={iconOption.label}
                title={iconOption.label}
                onClick={() =>
                  setValue("icon", iconOption.name, { shouldValidate: true })
                }
                className={cn(
                  "flex h-10 cursor-pointer items-center justify-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  active
                    ? "border-transparent text-white shadow-xs"
                    : "border-border bg-background text-muted-foreground hover:bg-surface-subtle hover:text-foreground",
                )}
                style={active ? { backgroundColor: selectedColor } : undefined}
              >
                <Icon className="size-4" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="subject-weekly-goal">Meta semanal (em horas)</Label>
        <Input
          id="subject-weekly-goal"
          type="number"
          min={0}
          max={168}
          step="0.5"
          inputMode="decimal"
          aria-invalid={Boolean(errors.weeklyGoalHours)}
          {...register("weeklyGoalHours", { valueAsNumber: true })}
        />
        <p className="text-xs text-muted-foreground">
          Use 0 se preferir não definir uma meta semanal. Aceita frações (ex.: 2.5 = 2h 30min).
        </p>
        {errors.weeklyGoalHours ? (
          <p className="text-xs text-destructive">
            {errors.weeklyGoalHours.message}
          </p>
        ) : null}
      </div>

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
          ) : subject ? (
            "Salvar alterações"
          ) : (
            "Criar matéria"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function SubjectFormDialog({
  open,
  onOpenChange,
  subject,
  groups,
  defaultGroupId,
  onSubmit,
}: SubjectFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {subject ? "Editar matéria" : "Nova matéria"}
          </DialogTitle>
          <DialogDescription>
            Defina nome, grupo, cor, ícone e sua meta semanal de estudo.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <SubjectFormInner
            key={subject?.id ?? `new-${defaultGroupId ?? "none"}`}
            subject={subject}
            groups={groups}
            defaultGroupId={defaultGroupId}
            onCancel={() => onOpenChange(false)}
            onSubmit={async (values) => {
              await onSubmit(values);
              onOpenChange(false);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
