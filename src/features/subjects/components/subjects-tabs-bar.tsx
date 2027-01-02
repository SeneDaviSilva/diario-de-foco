"use client";

import { Archive, BookMarked } from "lucide-react";
import { cn } from "@/lib/utils";

export type SubjectTab = "active" | "books" | "archived";

interface SubjectsTabsBarProps {
  tab: SubjectTab;
  onChange: (tab: SubjectTab) => void;
  activeCount: number;
  booksCount: number;
  archivedCount: number;
}

export function SubjectsTabsBar({
  tab,
  onChange,
  activeCount,
  booksCount,
  archivedCount,
}: SubjectsTabsBarProps) {
  return (
    <div
      role="tablist"
      aria-label="Filtrar matérias e livros"
      className="inline-flex flex-wrap rounded-xl border border-border bg-surface-subtle p-1"
    >
      <button
        type="button"
        role="tab"
        aria-selected={tab === "active"}
        onClick={() => onChange("active")}
        className={cn(
          "inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
          tab === "active"
            ? "bg-card text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <span>Ativas</span>
        <span className="font-timer rounded-full bg-surface-subtle px-2 py-0.5 text-xs text-muted-foreground">
          {activeCount}
        </span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={tab === "books"}
        onClick={() => onChange("books")}
        className={cn(
          "inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
          tab === "books"
            ? "bg-card text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <BookMarked className="size-3.5" aria-hidden="true" />
        <span>Livros</span>
        <span className="font-timer rounded-full bg-surface-subtle px-2 py-0.5 text-xs text-muted-foreground">
          {booksCount}
        </span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={tab === "archived"}
        onClick={() => onChange("archived")}
        className={cn(
          "inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
          tab === "archived"
            ? "bg-card text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <Archive className="size-3.5" aria-hidden="true" />
        <span>Arquivadas</span>
        <span className="font-timer rounded-full bg-surface-subtle px-2 py-0.5 text-xs text-muted-foreground">
          {archivedCount}
        </span>
      </button>
    </div>
  );
}
