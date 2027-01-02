import { z } from "zod";

const optionalPageField = z
  .string()
  .trim()
  .refine((value) => {
    if (!value) return true;
    if (!/^\d+$/.test(value)) return false;
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed >= 0 && parsed <= 20000;
  }, "Informe um número inteiro entre 0 e 20.000.");

export function parseOptionalPageCount(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return Math.min(20000, Math.round(parsed));
}

export const bookFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Informe o título do livro.")
    .max(160, "Use no máximo 160 caracteres."),
  author: z
    .string()
    .trim()
    .max(120, "Use no máximo 120 caracteres."),
  subjectId: z.string(),
  status: z.enum(["to_read", "reading", "completed"]),
  coverColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Selecione uma cor válida."),
  coverUrl: z
    .string()
    .trim()
    .max(1000, "URL da capa muito longa.")
    .refine(
      (value) => !value || /^https:\/\//.test(value),
      "A URL da capa deve começar com https://.",
    ),
  googleVolumeId: z
    .string()
    .trim()
    .max(120, "Identificador inválido."),
  externalUrl: z
    .string()
    .trim()
    .max(1000, "Link externo muito longo.")
    .refine(
      (value) => !value || /^https:\/\//.test(value),
      "O link deve começar com https://.",
    ),
  totalPages: optionalPageField,
  currentPage: optionalPageField,
  rating: z.number().int().min(1).max(5).nullable(),
  startedAt: z.string().regex(/^$|^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
  finishedAt: z.string().regex(/^$|^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
  summary: z
    .string()
    .max(20000, "Use no máximo 20.000 caracteres."),
  keyTakeaways: z
    .string()
    .max(10000, "Use no máximo 10.000 caracteres."),
  favoriteQuotes: z
    .string()
    .max(10000, "Use no máximo 10.000 caracteres."),
});

export type BookFormInput = z.infer<typeof bookFormSchema>;
