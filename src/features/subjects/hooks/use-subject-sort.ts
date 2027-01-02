"use client";

import * as React from "react";
import {
  isSubjectSortOption,
  type SubjectSortOption,
} from "../domain/subject-helpers";

const SORT_STORAGE_KEY = "diario-de-foco:subjects-sort";
const SORT_CHANGE_EVENT = "diario-de-foco:subjects-sort-change";

function getSavedSubjectSort(): SubjectSortOption {
  if (typeof window === "undefined") {
    return "custom";
  }
  try {
    const saved = window.localStorage.getItem(SORT_STORAGE_KEY);
    if (saved && isSubjectSortOption(saved)) {
      return saved;
    }
  } catch {
    // ignora indisponibilidade de storage
  }
  return "custom";
}

export function saveSubjectSort(next: SubjectSortOption): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(SORT_STORAGE_KEY, next);
  } catch {
    // ignora quota/modo privado
  }
  window.dispatchEvent(new Event(SORT_CHANGE_EVENT));
}

function subscribeSubjectSort(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener(SORT_CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(SORT_CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function useSubjectSort(): {
  sortBy: SubjectSortOption;
  setSortBy: (next: SubjectSortOption) => void;
} {
  const sortBy = React.useSyncExternalStore(
    subscribeSubjectSort,
    getSavedSubjectSort,
    () => "custom" as SubjectSortOption,
  );

  return { sortBy, setSortBy: saveSubjectSort };
}
