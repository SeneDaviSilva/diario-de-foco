import type { Metadata } from "next";
import { NotebookPen } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Diário",
};

export default function JournalPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Diário"
        description="Revise suas sessões de foco agrupadas por dia, com anotações, dificuldades e nota de foco."
        action={<Badge variant="outline">Fase 5</Badge>}
      />

      <EmptyState
        icon={NotebookPen}
        title="Seu histórico de estudos ainda está vazio"
        description="Na Fase 5 você terá a linha do tempo agrupada por dia no fuso do navegador, busca, filtros, registro manual e exclusão com botão de desfazer."
      />
    </div>
  );
}
