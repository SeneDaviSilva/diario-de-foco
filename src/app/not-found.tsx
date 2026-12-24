import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="paper-grid flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-12 text-center">
      <div className="max-w-md rounded-2xl border border-border bg-card p-8 shadow-sm">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-surface-subtle text-muted-foreground">
          <Compass className="size-6" aria-hidden="true" />
        </div>
        <p className="font-timer text-xs font-semibold uppercase tracking-widest text-focus-strong">
          Erro 404
        </p>
        <h1 className="mt-2 font-heading text-2xl font-semibold text-foreground">
          Página não encontrada
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          O endereço que você abriu não existe ou foi movido. Volte para o seu caderno de estudos.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button asChild variant="focus">
            <Link href="/">Ir para o início</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/foco">Abrir Pomodoro</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
