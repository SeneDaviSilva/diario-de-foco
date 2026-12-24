import type { Metadata } from "next";
import Link from "next/link";
import {
  BookOpen,
  CalendarDays,
  Clock,
  Flame,
  Play,
  Sparkles,
  Target,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Início",
};

const KPI_CARDS = [
  {
    label: "Hoje",
    value: "0 min",
    helper: "Meta diária: 2h",
    icon: Clock,
  },
  {
    label: "Esta semana",
    value: "0 min",
    helper: "Segunda a domingo",
    icon: CalendarDays,
  },
  {
    label: "Este mês",
    value: "0 min",
    helper: "Somente tempo focado",
    icon: Target,
  },
  {
    label: "Sequência",
    value: "0 dias",
    helper: "Recorde: 0 dias",
    icon: Flame,
  },
] as const;

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Seu caderno de estudos"
        description="Acompanhe seu ritmo diário e comece uma sessão de foco em poucos cliques."
        action={
          <Button asChild variant="focus">
            <Link href="/foco">
              <Play className="size-4 fill-current" aria-hidden="true" />
              Começar a focar
            </Link>
          </Button>
        }
      />

      {/* Destaque principal: Estudando agora */}
      <Card className="paper-grid relative overflow-hidden border-border bg-card">
        <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="space-y-3">
            <Badge variant="focus">
              <Sparkles className="size-3.5" aria-hidden="true" />
              Pronto para começar
            </Badge>
            <div className="space-y-1.5">
              <h2 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                Pronto para o seu primeiro bloco de foco?
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Abra o Pomodoro diretamente para estudar agora ou cadastre suas matérias e tarefas para acompanhar metas semanais.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:min-w-[220px]">
            <Button asChild variant="focus" size="lg" className="w-full">
              <Link href="/foco">
                <Play className="size-5 fill-current" aria-hidden="true" />
                Começar a focar
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link href="/materias">Organizar matérias</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* KPIs */}
      <section aria-label="Resumo do tempo estudado" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {KPI_CARDS.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardDescription className="font-medium text-muted-foreground">
                  {kpi.label}
                </CardDescription>
                <span className="flex size-8 items-center justify-center rounded-lg bg-surface-subtle text-muted-foreground">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
              </CardHeader>
              <CardContent>
                <CardTitle className="font-timer text-2xl font-semibold text-foreground sm:text-3xl">
                  {kpi.value}
                </CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">{kpi.helper}</p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      {/* Primeiro passo */}
      <EmptyState
        icon={BookOpen}
        title="Seu progresso aparece aqui assim que você começar"
        description="Na Fase 1 a estrutura visual e a navegação já estão prontas. Em seguida conectaremos autenticação, matérias, tarefas, Pomodoro e gráficos reais no dashboard."
        action={
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button asChild variant="secondary">
              <Link href="/tarefas">Explorar tarefas</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/diario">Ver diário</Link>
            </Button>
          </div>
        }
      />
    </div>
  );
}
