import { z } from "zod";

export const journalSessionSchema = z.object({
  subjectId: z.string().min(1, "Selecione uma matéria."),
  taskId: z.string(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data válida."),
  startTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Informe um horário válido."),
  durationMinutes: z
    .number({ message: "Informe a duração em minutos." })
    .int("Use um número inteiro de minutos.")
    .min(1, "A sessão precisa ter pelo menos 1 minuto.")
    .max(1440, "Máximo de 1440 minutos (24h)."),
  notes: z.string().max(4000, "Use no máximo 4000 caracteres."),
  difficulties: z.string().max(4000, "Use no máximo 4000 caracteres."),
  focusRating: z.number().int().min(1).max(5).nullable(),
});

export type JournalSessionInput = z.infer<typeof journalSessionSchema>;
