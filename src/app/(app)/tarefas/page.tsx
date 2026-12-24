import type { Metadata } from "next";
import { CheckSquare, Columns3, List } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Tarefas",
};

export default function TasksPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Tarefas"
        description="Organize tópicos de estudo por matéria, prioridade e prazo — em lista ou quadro Kanban."
        action={
          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Visualização das tarefas"
              className="inline-flex rounded-lg border border-border bg-surface-subtle p-1"
            >
              <span className="inline-flex items-center gap-1.5 rounded-md bg-card px-3 py-1 text-xs font-medium text-foreground shadow-xs">
                <List className="size-3.5" aria-hidden="true" />
                Lista
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium text-muted-foreground">
                <Columns3 className="size-3.5" aria-hidden="true" />
                Kanban
              </span>
            </div>
            <Badge variant="outline">Fase 3</Badge>
          </div>
        }
      />

      <EmptyState
        icon={CheckSquare}
        title="Nenhuma tarefa cadastrada ainda"
        description="Na Fase 3 você poderá criar tarefas vinculadas a matérias, filtrar por prazo, destacar atrasadas, mover cartões no Kanban (com menu rápido no celular) e clicar em “Estudar agora”."
      />
    </div>
  );
}
