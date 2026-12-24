import { z } from "zod";

export const taskFormSchema = z.object({
  subjectId: z.string().min(1, "Selecione uma matéria."),
  title: z
    .string()
    .trim()
    .min(1, "Informe o título da tarefa.")
    .max(140, "Use no máximo 140 caracteres."),
  description: z
    .string()
    .max(2000, "Use no máximo 2000 caracteres."),
  priority: z.enum(["low", "medium", "high"]),
  status: z.enum(["pending", "in_progress", "completed"]),
  dueDate: z
    .string()
    .refine(
      (value) => value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value),
      "Informe uma data válida.",
    ),
  estimatedPomodoros: z
    .number({ message: "Informe um número válido." })
    .int("Use um número inteiro.")
    .min(0, "Não pode ser negativo.")
    .max(100, "Máximo de 100 pomodoros."),
});

export type TaskFormInput = z.infer<typeof taskFormSchema>;
