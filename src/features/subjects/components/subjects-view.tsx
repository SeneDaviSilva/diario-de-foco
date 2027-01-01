"use client";

import * as React from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import {
  Archive,
  BookMarked,
  BookOpen,
  FolderPlus,
  Loader2,
  Plus,
  RefreshCw,
  SearchX,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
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
import { cn } from "@/lib/utils";
import type { Book, Subject, SubjectGroup } from "@/types/database";
import {
  filterSubjects,
  groupSubjectsByGroup,
  isSubjectSortOption,
  sortSubjects,
  type SubjectSortOption,
} from "../domain/subject-helpers";
import { useSubjects } from "../hooks/use-subjects";
import { DeleteSubjectDialog } from "./delete-subject-dialog";
import {
  DroppableSubjectGroup,
  DroppableUngroupedSection,
  GROUP_DROPPABLE_PREFIX,
  UNGROUPED_DROPPABLE_ID,
} from "./droppable-subject-group";
import { SubjectCard } from "./subject-card";
import { SubjectFiltersBar } from "./subject-filters-bar";
import { SubjectFormDialog } from "./subject-form-dialog";
import { SubjectGroupDialog } from "./subject-group-dialog";

type SubjectTab = "active" | "books" | "archived";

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

function saveSubjectSort(next: SubjectSortOption): void {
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

  const sortBy = React.useSyncExternalStore(
    subscribeSubjectSort,
    getSavedSubjectSort,
    () => "custom" as SubjectSortOption,
  );

  const [tab, setTab] = React.useState<SubjectTab>("active");
  const [search, setSearch] = React.useState("");
  const [groupFilter, setGroupFilter] = React.useState("all");
  const [activeDragId, setActiveDragId] = React.useState<string | null>(null);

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

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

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
    dragEnabled &&
    effectiveGroupFilter === "all" &&
    visibleGrouped.length > 1;

  const activeDragSubject = React.useMemo(
    () => activeSubjects.find((item) => item.id === activeDragId) ?? null,
    [activeSubjects, activeDragId],
  );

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
    saveSubjectSort("custom");
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragId(null);

    if (!over || !dragEnabled) {
      return;
    }

    const activeId = String(active.id);
    const overId = String(over.id);

    if (activeId === overId) {
      return;
    }

    if (overId === UNGROUPED_DROPPABLE_ID) {
      void moveAndReorderSubject(activeId, null, null);
      return;
    }

    if (overId.startsWith(GROUP_DROPPABLE_PREFIX)) {
      const targetGroupId = overId.slice(GROUP_DROPPABLE_PREFIX.length);
      void moveAndReorderSubject(activeId, targetGroupId, null);
      return;
    }

    const overSubject = activeSubjects.find((item) => item.id === overId);
    if (!overSubject) {
      return;
    }

    void moveAndReorderSubject(activeId, overSubject.group_id, overSubject.id);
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
            <Button
              type="button"
              variant="outline"
              onClick={openCreateBook}
            >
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

      {/* Filtro Ativas / Livros / Arquivadas */}
      <div
        role="tablist"
        aria-label="Filtrar matérias e livros"
        className="inline-flex flex-wrap rounded-xl border border-border bg-surface-subtle p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "active"}
          onClick={() => setTab("active")}
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
            tab === "active"
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <span>Ativas</span>
          <span className="font-timer rounded-full bg-surface-subtle px-2 py-0.5 text-xs text-muted-foreground">
            {activeSubjects.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === "books"}
          onClick={() => setTab("books")}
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
            {books.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === "archived"}
          onClick={() => setTab("archived")}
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
            {archivedSubjects.length}
          </span>
        </button>
      </div>

      {showFiltersBar ? (
        <SubjectFiltersBar
          search={search}
          onSearchChange={setSearch}
          groupFilter={effectiveGroupFilter}
          onGroupFilterChange={setGroupFilter}
          sortBy={sortBy}
          onSortChange={saveSubjectSort}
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
        archivedSubjects.length === 0 ? (
          <EmptyState
            icon={Archive}
            title="Nenhuma matéria arquivada"
            description="Quando concluir um curso ou disciplina, arquive a matéria para limpar sua visão sem perder o histórico de estudos."
          />
        ) : filteredArchivedSubjects.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="Nenhuma matéria arquivada encontrada"
            description="Ajuste a busca ou o filtro de grupo para ver suas matérias arquivadas."
            action={
              <Button type="button" variant="outline" onClick={clearFilters}>
                Limpar filtros
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredArchivedSubjects.map((subject) => (
              <SubjectCard
                key={subject.id}
                subject={subject}
                groups={groups}
                groupName={
                  subject.group_id
                    ? groupNameMap.get(subject.group_id)
                    : undefined
                }
                onEdit={openEditSubject}
                onDelete={setDeletingSubject}
                onToggleArchive={(target) => void toggleArchive(target)}
                onMoveToGroup={(target, groupId) =>
                  void moveSubjectToGroup(target, groupId)
                }
              />
            ))}
          </div>
        )
      ) : activeSubjects.length === 0 && !hasGroups ? (
        <EmptyState
          icon={BookOpen}
          title="Crie sua primeira matéria"
          description="Organize seus estudos por disciplina, idioma ou projeto — e crie grupos para empacotar matérias relacionadas."
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button
                type="button"
                variant="focus"
                onClick={() => openCreateSubject(null)}
              >
                <Plus className="size-4" aria-hidden="true" />
                Nova matéria
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => openCreateGroup()}
              >
                <FolderPlus className="size-4" aria-hidden="true" />
                Novo grupo
              </Button>
            </div>
          }
        />
      ) : visibleGrouped.length === 0 && ungrouped.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="Nenhuma matéria encontrada"
          description="Não encontramos matérias com os filtros atuais. Limpe os filtros para ver tudo novamente."
          action={
            <Button type="button" variant="outline" onClick={clearFilters}>
              Limpar filtros
            </Button>
          }
        />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveDragId(null)}
        >
          <div className="space-y-6">
            {visibleGrouped.map((bucket, index) => (
              <DroppableSubjectGroup
                key={bucket.group.id}
                bucket={bucket}
                groups={groups}
                isCollapsed={Boolean(collapsedGroupIds[bucket.group.id])}
                onToggleCollapsed={toggleGroupCollapsed}
                dragEnabled={dragEnabled}
                canReorderGroups={canReorderGroups}
                isFirst={index === 0}
                isLast={index === visibleGrouped.length - 1}
                onMoveGroup={(groupId, direction) =>
                  void reorderGroup(groupId, direction)
                }
                onCreateSubjectInGroup={openCreateSubject}
                onRenameGroup={openRenameGroup}
                onDeleteGroup={(group) => void deleteGroup(group)}
                onEditSubject={openEditSubject}
                onDeleteSubject={setDeletingSubject}
                onToggleArchive={(target) => void toggleArchive(target)}
                onMoveSubjectToGroup={(target, groupId) =>
                  void moveSubjectToGroup(target, groupId)
                }
                onCreateGroupForSubject={(target) =>
                  openCreateGroup([target.id])
                }
              />
            ))}

            <DroppableUngroupedSection
              subjects={ungrouped}
              groups={groups}
              showHeader={hasGroups}
              dragEnabled={dragEnabled}
              isDraggingAny={activeDragId !== null}
              onEditSubject={openEditSubject}
              onDeleteSubject={setDeletingSubject}
              onToggleArchive={(target) => void toggleArchive(target)}
              onMoveSubjectToGroup={(target, groupId) =>
                void moveSubjectToGroup(target, groupId)
              }
              onCreateGroupForSubject={(target) =>
                openCreateGroup([target.id])
              }
            />
          </div>

          <DragOverlay>
            {activeDragSubject ? (
              <SubjectCard
                subject={activeDragSubject}
                groups={groups}
                isOverlay
                onEdit={() => undefined}
                onDelete={() => undefined}
                onToggleArchive={() => undefined}
                onMoveToGroup={() => undefined}
              />
            ) : null}
          </DragOverlay>
        </DndContext>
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
