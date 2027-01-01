import type { BookStatus } from "@/types/database";

export const BOOK_STATUS_ORDER: readonly BookStatus[] = [
  "reading",
  "completed",
  "to_read",
];

export const BOOK_STATUS_META: Record<
  BookStatus,
  {
    label: string;
    badgeClassName: string;
    dotClassName: string;
  }
> = {
  to_read: {
    label: "Quero ler",
    badgeClassName: "border-border bg-surface-subtle text-muted-foreground",
    dotClassName: "bg-muted-foreground",
  },
  reading: {
    label: "Lendo",
    badgeClassName: "border-focus-strong/30 bg-focus-soft text-focus-strong",
    dotClassName: "bg-focus-strong",
  },
  completed: {
    label: "Lido",
    badgeClassName: "border-break-strong/30 bg-break-soft text-break-strong",
    dotClassName: "bg-break-strong",
  },
};

export const BOOK_COVER_COLORS: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: "#E5533D", label: "Tomate" },
  { hex: "#2F9E7A", label: "Esmeralda" },
  { hex: "#2563EB", label: "Azul cobalto" },
  { hex: "#7C3AED", label: "Violeta" },
  { hex: "#D97706", label: "Âmbar" },
  { hex: "#0F766E", label: "Petróleo" },
  { hex: "#BE185D", label: "Vinho" },
  { hex: "#475569", label: "Ardósia" },
];

export type BookSortOption =
  | "recent"
  | "finished_desc"
  | "alpha_asc"
  | "rating_desc"
  | "progress_desc";

export const BOOK_SORT_OPTIONS: ReadonlyArray<{
  value: BookSortOption;
  label: string;
}> = [
  { value: "recent", label: "Atualizados recentemente" },
  { value: "finished_desc", label: "Concluídos recentemente" },
  { value: "alpha_asc", label: "Alfabética (A → Z)" },
  { value: "rating_desc", label: "Melhor avaliação" },
  { value: "progress_desc", label: "Maior progresso" },
];
