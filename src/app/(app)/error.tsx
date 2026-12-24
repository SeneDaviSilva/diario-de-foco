"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[app-error]", error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-2xl border border-destructive/30 bg-card px-6 py-12 text-center shadow-xs">
      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <AlertCircle className="size-6" aria-hidden="true" />
      </div>
      <h1 className="font-heading text-xl font-semibold text-foreground">
        Algo deu errado nesta página
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Não se preocupe: seus dados salvos continuam seguros. Tente carregar novamente ou volte para o início.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button type="button" variant="focus" onClick={reset}>
          <RefreshCw className="size-4" aria-hidden="true" />
          Tentar novamente
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Voltar para o início</Link>
        </Button>
      </div>
    </div>
  );
}
