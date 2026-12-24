import type { Metadata } from "next";
import { BookOpen } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Matérias",
};

export default function SubjectsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Matérias"
        description="Defina cores, ícones e metas semanais em horas para cada disciplina ou tema."
        action={<Badge variant="outline">Fase 3</Badge>}
      />

      <EmptyState
        icon={BookOpen}
        title="Suas matérias vão morar aqui"
        description="Na Fase 3 você poderá criar, editar e arquivar matérias mantendo o histórico das sessões intacto no diário e nos gráficos."
      />
    </div>
  );
}
