"use client";

import * as React from "react";
import {
  BookMarked,
  FolderPlus,
  Loader2,
  Plus,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BookFormDialog } from "@/features/books/components/book-form-dialog";
import { BookReaderDialog } from "@/features/books/components/book-reader-dialog";
import { BooksShelfView } from "@/features/books/components/books-shelf-view";
import { useBooks } from "@/features/books/hooks/use-books";
import {
  getConnectedVaultDirectoryName,
  subscribeObsidianVaultChange,
  syncObsidianVaultFromSupabase,
} from "@/features/settings/lib/obsidian-fs-sync";
import type { Book, Subject, SubjectGroup } from "@/types/database";
import {
  filterSubjects,
  groupSubjectsByGroup,
  sortSubjects,
} from "../domain/subject-helpers";
import { useSubjectSort } from "../hooks/use-subject-sort";
import { useSubjects } from "../hooks/use-subjects";
import { ActiveSubjectsBoard } from "./active-subjects-board";
import { ArchivedSubjectsGrid } from "./archived-subjects-grid";
import { DeleteSubjectDialog } from "./delete-subject-dialog";
import { SubjectFiltersBar } from "./subject-filters-bar";
import { SubjectFormDialog } from "./subject-form-dialog";
import { SubjectGroupDialog } from "./subject-group-dialog";
import { SubjectsTabsBar, type SubjectTab } from "./subjects-tabs-bar";

export function SubjectsView() {
  const {
    subjects,
    groups,
    activeSubjects,
    archivedSubjects,
    loading,
    error,
    refetch,
    create,
    update,
    remove,
    toggleArchive,
    createGroup,
    renameGroup,
    deleteGroup,
    reorderGroup,
    moveSubjectToGroup,
    moveAndReorderSubject,
  } = useSubjects();

  const {
    books,
    loading: booksLoading,
    error: booksError,
    refetch: refetchBooks,
    create: createBook,
    update: updateBook,
    startReading: startReadingBook,
    advancePages: advanceBookPages,
    markCompleted: markBookCompleted,
    remove: removeBook,
  } = useBooks();

  const { sortBy, setSortBy } = useSubjectSort();
  const [tab, setTab] = React.useState<SubjectTab>("active");
  const [search, setSearch] = React.useState("");
  const [groupFilter, setGroupFilter] = React.useState("all");

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingSubject, setEditingSubject] = React.useState<Subject | null>(
    null,
  );
  const [deletingSubject, setDeletingSubject] = React.useState<Subject | null>(
    null,
  );
  const [defaultGroupId, setDefaultGroupId] = React.useState<string | null>(
    null,
  );

  const [groupDialogOpen, setGroupDialogOpen] = React.useState(false);
  const [editingGroup, setEditingGroup] = React.useState<SubjectGroup | null>(
    null,
  );
  const [initialGroupSubjectIds, setInitialGroupSubjectIds] = React.useState<
    string[]
  >([]);
  const [collapsedGroupIds, setCollapsedGroupIds] = React.useState<
    Record<string, boolean>
  >({});

  const [obsidianConnected, setObsidianConnected] = React.useState(false);
  const [syncingObsidian, setSyncingObsidian] = React.useState(false);

  const [bookDialogOpen, setBookDialogOpen] = React.useState(false);
  const [editingBook, setEditingBook] = React.useState<Book | null>(null);
  const [readingBook, setReadingBook] = React.useState<Book | null>(null);

  React.useEffect(() => {
    let active = true;
    const check = () => {
      void getConnectedVaultDirectoryName().then((name) => {
        if (active) {
          setObsidianConnected(Boolean(name));
        }
      });
    };
    check();
    const unsubscribe = subscribeObsidianVaultChange(check);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get("tab");
    const googleBooksResult = params.get("google_books");

    if (requestedTab !== "livros" && !googleBooksResult) {
      return;
    }

    const timerId = window.setTimeout(() => {
      setTab("books");

      if (googleBooksResult === "connected") {
        toast.success(
          "Conta Google Play Livros conectada! Clique em Sincronizar agora para importar seus livros.",
        );
      } else if (googleBooksResult === "cancelled") {
        toast.info("Conexão com o Google Play Livros cancelada.");
      } else if (googleBooksResult === "unconfigured") {
        toast.error(
          "Configure GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no servidor para conectar.",
        );
      } else if (googleBooksResult === "error") {
        toast.error(
          "Não foi possível conectar ao Google Play Livros. Tente novamente.",
        );
      }

      window.history.replaceState({}, "", "/materias");
    }, 0);

    return () => {
      window.clearTimeout(timerId);
    };
  }, []);

  const handleSyncObsidian = async () => {
    setSyncingObsidian(true);
    try {
      const result = await syncObsidianVaultFromSupabase({ interactive: true });
      if (result.status === "synced") {
        toast.success(
          result.written > 0
            ? `Obsidian sincronizado (${result.written} ${result.written === 1 ? "arquivo" : "arquivos"}).`
            : "Obsidian já estava atualizado.",
        );
      } else if (result.status === "needs-permission") {
        toast.error(
          "Permissão necessária. Reconecte a pasta em Configurações.",
        );
      } else if (result.status === "error") {
        toast.error(result.message ?? "Erro ao sincronizar com o Obsidian.");
      }
    } finally {
      setSyncingObsidian(false);
    }
  };

  const groupNameMap = React.useMemo(
    () => new Map(groups.map((item) => [item.id, item.name])),
    [groups],
  );
  const subjectByIdMap = React.useMemo(
    () => new Map(subjects.map((item) => [item.id, item])),
    [subjects],
  );

  const effectiveGroupFilter = React.useMemo(() => {
    if (groupFilter === "all" || groupFilter === "ungrouped") {
      return groupFilter;
    }
    return groupNameMap.has(groupFilter) ? groupFilter : "all";
  }, [groupFilter, groupNameMap]);

  const filteredActiveSubjects = React.useMemo(
    () =>
      filterSubjects(activeSubjects, groups, {
        search,
        groupFilter: effectiveGroupFilter,
      }),
    [activeSubjects, groups, search, effectiveGroupFilter],
  );

  const filteredArchivedSubjects = React.useMemo(
    () =>
      sortSubjects(
        filterSubjects(archivedSubjects, groups, {
          search,
          groupFilter: effectiveGroupFilter,
        }),
        sortBy,
      ),
    [archivedSubjects, groups, search, effectiveGroupFilter, sortBy],
  );

  const { grouped: allGrouped, ungrouped } = React.useMemo(
    () => groupSubjectsByGroup(filteredActiveSubjects, groups, sortBy),
    [filteredActiveSubjects, groups, sortBy],
  );

  const visibleGrouped = React.useMemo(() => {
    if (effectiveGroupFilter === "ungrouped") {
      return [];
    }
    if (effectiveGroupFilter !== "all") {
      return allGrouped.filter(
        (bucket) => bucket.group.id === effectiveGroupFilter,
      );
    }
    if (search.trim().length > 0) {
      return allGrouped.filter((bucket) => bucket.subjects.length > 0);
    }
    return allGrouped;
  }, [allGrouped, effectiveGroupFilter, search]);

  const hasGroups = groups.length > 0;
  const hasActiveFilters =
    search.trim().length > 0 || effectiveGroupFilter !== "all";
  const dragEnabled =
    tab === "active" && sortBy === "custom" && search.trim().length === 0;
  const canReorderGroups =
    dragEnabled && effectiveGroupFilter === "all" && visibleGrouped.length > 1;

  const openCreateSubject = (groupId: string | null = null) => {
    setEditingSubject(null);
    setDefaultGroupId(groupId);
    setDialogOpen(true);
  };

  const openEditSubject = (subject: Subject) => {
    setEditingSubject(subject);
    setDefaultGroupId(subject.group_id);
    setDialogOpen(true);
  };

  const openCreateGroup = (preselectedSubjectIds: string[] = []) => {
    setEditingGroup(null);
    setInitialGroupSubjectIds(preselectedSubjectIds);
    setGroupDialogOpen(true);
  };

  const openRenameGroup = (group: SubjectGroup) => {
    setEditingGroup(group);
    setInitialGroupSubjectIds([]);
    setGroupDialogOpen(true);
  };

  const openCreateBook = () => {
    setEditingBook(null);
    setBookDialogOpen(true);
  };

  const openEditBook = (book: Book) => {
    setEditingBook(book);
    setBookDialogOpen(true);
  };

  const toggleGroupCollapsed = (groupId: string) => {
    setCollapsedGroupIds((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  const clearFilters = () => {
    setSearch("");
    setGroupFilter("all");
  };

  const resetToCustomSort = () => {
    setSearch("");
    setSortBy("custom");
  };

  const showFiltersBar =
    !loading &&
    !error &&
    ((tab === "active" && (activeSubjects.length > 0 || hasGroups)) ||
      (tab === "archived" && archivedSubjects.length > 0));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Matérias"
        description="Organize matérias em grupos, arraste para reordenar e registre seus livros lidos com resumos."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {obsidianConnected ? (
              <Button
                type="button"
                variant="outline"
                disabled={syncingObsidian}
                onClick={() => void handleSyncObsidian()}
              >
                {syncingObsidian ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="size-4" aria-hidden="true" />
                )}
                Sincronizar Obsidian
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              onClick={() => openCreateGroup()}
            >
              <FolderPlus className="size-4" aria-hidden="true" />
              Novo grupo
            </Button>
            <Button type="button" variant="outline" onClick={openCreateBook}>
              <BookMarked className="size-4 text-focus-strong" aria-hidden="true" />
              Novo livro
            </Button>
            <Button
              type="button"
              variant="focus"
              onClick={() => openCreateSubject(null)}
            >
              <Plus className="size-4" aria-hidden="true" />
              Nova matéria
            </Button>
          </div>
        }
      />

      <SubjectsTabsBar
        tab={tab}
        onChange={setTab}
        activeCount={activeSubjects.length}
        booksCount={books.length}
        archivedCount={archivedSubjects.length}
      />

      {showFiltersBar ? (
        <SubjectFiltersBar
          search={search}
          onSearchChange={setSearch}
          groupFilter={effectiveGroupFilter}
          onGroupFilterChange={setGroupFilter}
          sortBy={sortBy}
          onSortChange={setSortBy}
          groups={groups}
          showGroupFilter={hasGroups}
          showDragHint={
            tab === "active" &&
            (sortBy !== "custom" || search.trim().length > 0)
          }
          onResetToCustomSort={resetToCustomSort}
          onClearFilters={clearFilters}
          hasActiveFilters={hasActiveFilters}
          resultCount={
            tab === "active"
              ? filteredActiveSubjects.length
              : filteredArchivedSubjects.length
          }
        />
      ) : null}

      {tab === "books" ? (
        <BooksShelfView
          books={books}
          subjects={subjects}
          loading={booksLoading}
          error={booksError}
          onRefetch={() => void refetchBooks()}
          onCreateBook={openCreateBook}
          onReadBook={setReadingBook}
          onEditBook={openEditBook}
          onDeleteBook={(book) => void removeBook(book)}
          onStartReading={(book) => void startReadingBook(book)}
          onAdvancePages={(book, delta) =>
            void advanceBookPages(book, delta, openEditBook)
          }
          onCompleteBook={(book) => void markBookCompleted(book, openEditBook)}
        />
      ) : loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Card key={index}>
              <CardHeader className="flex flex-row items-center gap-3 space-y-0">
                <Skeleton className="size-10 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </CardHeader>
              <CardContent>
                <Skeleton className="h-10 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : error ? (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
            <p className="max-w-md text-sm text-destructive">{error}</p>
            <Button type="button" variant="outline" onClick={() => void refetch()}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Tentar novamente
            </Button>
          </CardContent>
        </Card>
      ) : tab === "archived" ? (
        <ArchivedSubjectsGrid
          totalArchivedCount={archivedSubjects.length}
          subjects={filteredArchivedSubjects}
          groups={groups}
          groupNameMap={groupNameMap}
          onEdit={openEditSubject}
          onDelete={setDeletingSubject}
          onToggleArchive={(target) => void toggleArchive(target)}
          onMoveToGroup={(target, groupId) =>
            void moveSubjectToGroup(target, groupId)
          }
          onClearFilters={clearFilters}
        />
      ) : (
        <ActiveSubjectsBoard
          activeSubjects={activeSubjects}
          groups={groups}
          visibleGrouped={visibleGrouped}
          ungrouped={ungrouped}
          hasGroups={hasGroups}
          dragEnabled={dragEnabled}
          canReorderGroups={canReorderGroups}
          collapsedGroupIds={collapsedGroupIds}
          onToggleGroupCollapsed={toggleGroupCollapsed}
          onMoveGroup={(groupId, direction) =>
            void reorderGroup(groupId, direction)
          }
          onMoveAndReorderSubject={(activeId, targetGroupId, overSubjectId) =>
            void moveAndReorderSubject(activeId, targetGroupId, overSubjectId)
          }
          onCreateSubject={openCreateSubject}
          onCreateGroup={openCreateGroup}
          onRenameGroup={openRenameGroup}
          onDeleteGroup={(group) => void deleteGroup(group)}
          onEditSubject={openEditSubject}
          onDeleteSubject={setDeletingSubject}
          onToggleArchive={(target) => void toggleArchive(target)}
          onMoveSubjectToGroup={(target, groupId) =>
            void moveSubjectToGroup(target, groupId)
          }
          onClearFilters={clearFilters}
        />
      )}

      <SubjectFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        subject={editingSubject}
        groups={groups}
        defaultGroupId={defaultGroupId}
        onSubmit={async (values) => {
          if (editingSubject) {
            await update(editingSubject.id, values);
          } else {
            await create(values);
          }
        }}
      />

      <SubjectGroupDialog
        open={groupDialogOpen}
        onOpenChange={setGroupDialogOpen}
        group={editingGroup}
        availableSubjects={activeSubjects}
        initialSelectedSubjectIds={initialGroupSubjectIds}
        onCreate={async (name, selectedIds) => {
          await createGroup(name, selectedIds);
        }}
        onRename={async (groupId, name) => {
          await renameGroup(groupId, name);
        }}
      />

      <DeleteSubjectDialog
        subject={deletingSubject}
        onOpenChange={(open) => {
          if (!open) setDeletingSubject(null);
        }}
        onArchive={(target) => void toggleArchive(target)}
        onConfirmDelete={remove}
      />

      <BookFormDialog
        open={bookDialogOpen}
        onOpenChange={setBookDialogOpen}
        book={editingBook}
        subjects={subjects}
        onSubmit={async (values) => {
          if (editingBook) {
            await updateBook(editingBook.id, values);
          } else {
            await createBook(values);
            setTab("books");
          }
        }}
      />

      <BookReaderDialog
        book={readingBook}
        subject={
          readingBook?.subject_id
            ? subjectByIdMap.get(readingBook.subject_id)
            : undefined
        }
        onOpenChange={(open) => {
          if (!open) setReadingBook(null);
        }}
        onEdit={openEditBook}
      />
    </div>
  );
}
