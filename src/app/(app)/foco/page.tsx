import type { Metadata } from "next";
import { Maximize2, Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Foco",
};

const RING_RADIUS = 112;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export default function FocusPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Foco"
        description="Ambiente calmo para seus blocos de Pomodoro e sessões no cronômetro livre."
        action={
          <Badge variant="outline">Motor do timer na Fase 4</Badge>
        }
      />

      <Card className="paper-grid mx-auto max-w-2xl border-border">
        <CardContent className="flex flex-col items-center gap-7 px-6 py-8 sm:px-10 sm:py-12">
          {/* Alternador de modo (prévia) */}
          <div
            role="group"
            aria-label="Modo do cronômetro"
            className="inline-flex rounded-full border border-border bg-surface-subtle p-1"
          >
            <span className="rounded-full bg-card px-4 py-1.5 text-sm font-medium text-foreground shadow-xs">
              Pomodoro
            </span>
            <span className="rounded-full px-4 py-1.5 text-sm font-medium text-muted-foreground">
              Cronômetro livre
            </span>
          </div>

          <Badge variant="focus">Foco · Ciclo 1 de 4</Badge>

          {/* Anel SVG de progresso */}
          <div className="relative flex size-64 items-center justify-center sm:size-72">
            <svg
              viewBox="0 0 260 260"
              className="size-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="130"
                cy="130"
                r={RING_RADIUS}
                fill="none"
                stroke="var(--border)"
                strokeWidth="12"
              />
              <circle
                cx="130"
                cy="130"
                r={RING_RADIUS}
                fill="none"
                stroke="var(--focus)"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={RING_CIRCUMFERENCE * 0.25}
                className="transition-[stroke-dashoffset] duration-300"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5">
              <span
                className="font-timer text-5xl font-semibold tracking-tight text-foreground sm:text-6xl"
                aria-label="25 minutos restantes"
              >
                25:00
              </span>
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Prévia visual
              </span>
            </div>
          </div>

          {/* Vínculo de matéria/tarefa (prévia) */}
          <div className="w-full max-w-sm rounded-xl border border-dashed border-border bg-card/80 px-4 py-3 text-center">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Estudando agora
            </p>
            <p className="mt-1 text-sm text-foreground">
              Seleção de matéria e tarefa disponível na Fase 3/4
            </p>
          </div>

          {/* Controles (prévia) */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button variant="outline" size="icon" disabled aria-label="Encerrar e reiniciar">
              <RotateCcw className="size-4" aria-hidden="true" />
            </Button>
            <Button variant="focus" size="lg" disabled className="min-w-44">
              <Play className="size-5 fill-current" aria-hidden="true" />
              Iniciar foco
            </Button>
            <Button variant="outline" size="icon" disabled aria-label="Pular fase">
              <SkipForward className="size-4" aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="icon" disabled aria-label="Modo tela cheia">
              <Maximize2 className="size-4" aria-hidden="true" />
            </Button>
          </div>

          <p className="flex items-center gap-2 text-center text-xs text-muted-foreground">
            <Pause className="size-3.5" aria-hidden="true" />
            Atalho <kbd className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-foreground">Espaço</kbd> para iniciar/pausar será ativado na Fase 4.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
