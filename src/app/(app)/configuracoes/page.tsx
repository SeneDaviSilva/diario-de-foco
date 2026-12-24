import type { Metadata } from "next";
import { Bell, Download, Palette, Target, Timer } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AccountSettingsCard } from "@/features/auth/components/account-settings-card";
import { AppearanceSettings } from "@/features/settings/components/appearance-settings";

export const metadata: Metadata = {
  title: "Configurações",
};

const UPCOMING_SECTIONS = [
  {
    title: "Pomodoro",
    description: "Duração de foco (25 min), pausa curta (5 min), pausa longa (15 min) e ciclos.",
    phase: "Fase 4 e 6",
    icon: Timer,
  },
  {
    title: "Metas de estudo",
    description: "Meta diária global. As metas semanais ficam configuradas em cada matéria.",
    phase: "Fase 6",
    icon: Target,
  },
  {
    title: "Som e notificações",
    description: "Alerta sonoro ao finalizar um bloco e notificações do navegador.",
    phase: "Fase 4 e 6",
    icon: Bell,
  },
  {
    title: "Exportação de dados",
    description: "Baixe todas as suas matérias, tarefas e sessões em CSV ou JSON.",
    phase: "Fase 6",
    icon: Download,
  },
] as const;

export default function SettingsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Configurações"
        description="Ajuste aparência, preferências do timer, metas e exportação dos seus registros."
      />

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <Palette className="size-4 text-focus-strong" aria-hidden="true" />
              Aparência
            </CardTitle>
            <CardDescription>
              Alterne entre os temas claro, escuro ou acompanhe o sistema operacional.
            </CardDescription>
          </div>
          <Badge variant="break">Disponível</Badge>
        </CardHeader>
        <CardContent>
          <AppearanceSettings />
        </CardContent>
      </Card>

      <AccountSettingsCard />

      <section aria-label="Próximas seções de configuração" className="grid gap-4 md:grid-cols-2">
        {UPCOMING_SECTIONS.map((section) => {
          const Icon = section.icon;
          return (
            <Card key={section.title}>
              <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-muted-foreground">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <CardTitle>{section.title}</CardTitle>
                    <CardDescription>{section.description}</CardDescription>
                  </div>
                </div>
                <Badge variant="outline">{section.phase}</Badge>
              </CardHeader>
            </Card>
          );
        })}
      </section>
    </div>
  );
}
