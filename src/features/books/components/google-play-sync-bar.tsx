"use client";

import {
  AlertTriangle,
  BookCopy,
  CheckCircle2,
  Link2,
  Loader2,
  RefreshCw,
  Unlink2,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { GooglePlayStatus } from "../hooks/use-google-play-books";

interface GooglePlaySyncBarProps {
  status: GooglePlayStatus;
  loading: boolean;
  syncing: boolean;
  disconnecting: boolean;
  error: string | null;
  onSync: () => void;
  onDisconnect: () => void;
}

function formatSyncTimestamp(iso: string | null): string | null {
  if (!iso) {
    return null;
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function GooglePlaySyncBar({
  status,
  loading,
  syncing,
  disconnecting,
  error,
  onSync,
  onDisconnect,
}: GooglePlaySyncBarProps) {
  if (loading) {
    return null;
  }

  if (error && !status.connected && !status.configured) {
    return null;
  }

  if (!status.configured) {
    return (
      <div className="flex flex-col gap-2 rounded-2xl border border-dashed border-border bg-surface-subtle/40 px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 sm:items-center">
          <BookCopy className="mt-0.5 size-4 shrink-0 text-muted-foreground sm:mt-0" aria-hidden="true" />
          <p>
            <strong className="font-medium text-foreground">
              Google Play Livros:
            </strong>{" "}
            para importar suas estantes automaticamente, configure{" "}
            <code className="rounded bg-surface-subtle px-1 py-0.5 text-[11px]">
              GOOGLE_CLIENT_ID
            </code>{" "}
            e{" "}
            <code className="rounded bg-surface-subtle px-1 py-0.5 text-[11px]">
              GOOGLE_CLIENT_SECRET
            </code>{" "}
            no servidor.
          </p>
        </div>
      </div>
    );
  }

  if (!status.connected) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-[0_1px_2px_rgba(30,34,48,0.04)] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-focus-soft/60 text-focus-strong">
            <BookCopy className="size-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-medium text-foreground">
              Sincronize com o Google Play Livros
            </p>
            <p className="text-xs text-muted-foreground">
              Importe seus livros comprados com capas reais, estantes e última data de leitura.
            </p>
          </div>
        </div>

        <a
          href="/api/google-books/connect"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "shrink-0 self-start sm:self-center",
          )}
        >
          <Link2 className="size-4" aria-hidden="true" />
          Conectar Google Play Livros
        </a>
      </div>
    );
  }

  const lastSyncLabel = formatSyncTimestamp(status.lastSyncedAt);

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-[0_1px_2px_rgba(30,34,48,0.04)] sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl",
            status.needsReconnect
              ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
              : "bg-break-soft/70 text-break-strong",
          )}
        >
          {status.needsReconnect ? (
            <AlertTriangle className="size-4" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="size-4" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium text-foreground">
              Google Play Livros
            </p>
            <span
              className={cn(
                "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium",
                status.needsReconnect
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                  : "border-break-strong/25 bg-break-soft/60 text-break-strong",
              )}
            >
              {status.needsReconnect ? "Reconexão necessária" : "Conectado"}
            </span>
          </div>
          <p className="font-timer text-xs text-muted-foreground">
            {lastSyncLabel
              ? `Última sincronização em ${lastSyncLabel}`
              : "Conectado — clique em Sincronizar agora para importar seus livros."}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
        {status.needsReconnect ? (
          <a
            href="/api/google-books/connect"
            className={buttonVariants({ variant: "focus", size: "sm" })}
          >
            <Link2 className="size-4" aria-hidden="true" />
            Reconectar
          </a>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSync}
            disabled={syncing || disconnecting}
          >
            {syncing ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Sincronizando...
              </>
            ) : (
              <>
                <RefreshCw className="size-4" aria-hidden="true" />
                Sincronizar agora
              </>
            )}
          </Button>
        )}

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onDisconnect}
          disabled={syncing || disconnecting}
          className="text-muted-foreground hover:text-destructive"
        >
          {disconnecting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Unlink2 className="size-4" aria-hidden="true" />
          )}
          Desconectar
        </Button>
      </div>
    </div>
  );
}
