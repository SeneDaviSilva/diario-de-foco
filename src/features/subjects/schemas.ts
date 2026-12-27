import { z } from "zod";

export const subjectFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe o nome da matéria.")
    .max(80, "Use no máximo 80 caracteres."),
  groupId: z.string(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Escolha uma cor válida."),
  icon: z
    .string()
    .trim()
    .min(1, "Escolha um ícone.")
    .max(40),
  weeklyGoalHours: z
    .number({ message: "Informe um número válido de horas." })
    .min(0, "A meta não pode ser negativa.")
    .max(168, "A semana tem no máximo 168 horas."),
});

export const subjectGroupFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe o nome do grupo.")
    .max(80, "Use no máximo 80 caracteres."),
});

export type SubjectFormInput = z.infer<typeof subjectFormSchema>;
export type SubjectGroupFormInput = z.infer<typeof subjectGroupFormSchema>;
