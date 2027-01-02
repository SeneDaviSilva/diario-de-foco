"use client";

import * as React from "react";
import { toast } from "sonner";

export interface GooglePlayStatus {
  configured: boolean;
  connected: boolean;
  lastSyncedAt: string | null;
  needsReconnect: boolean;
}

interface SyncResponsePayload {
  imported?: number;
  updated?: number;
  totalFound?: number;
  readingPositionsChecked?: number;
  lastSyncedAt?: string;
  needsReconnect?: boolean;
  error?: string;
}

const DEFAULT_STATUS: GooglePlayStatus = {
  configured: false,
  connected: false,
  lastSyncedAt: null,
  needsReconnect: false,
};

export function useGooglePlayBooks(options: { onSynced?: () => void } = {}) {
  const { onSynced } = options;
  const [status, setStatus] = React.useState<GooglePlayStatus>(DEFAULT_STATUS);
  const [loading, setLoading] = React.useState(true);
  const [syncing, setSyncing] = React.useState(false);
  const [disconnecting, setDisconnecting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const refreshStatus = React.useCallback(async () => {
    try {
      const response = await fetch("/api/google-books/status", {
        method: "GET",
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => null)) as
        | (Partial<GooglePlayStatus> & { error?: string })
        | null;

      if (!response.ok) {
        setError(
          payload?.error ||
            "Não foi possível consultar a conexão com o Google Play Livros.",
        );
        return;
      }

      setError(null);
      setStatus({
        configured: Boolean(payload?.configured),
        connected: Boolean(payload?.connected),
        lastSyncedAt: payload?.lastSyncedAt ?? null,
        needsReconnect: Boolean(payload?.needsReconnect),
      });
    } catch {
      setError("Sem conexão para verificar o Google Play Livros agora.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;

    fetch("/api/google-books/status", {
      method: "GET",
      cache: "no-store",
    })
      .then(async (response) => {
        const payload = (await response.json().catch(() => null)) as
          | (Partial<GooglePlayStatus> & { error?: string })
          | null;
        if (!active) return;

        if (!response.ok) {
          setError(
            payload?.error ||
              "Não foi possível consultar a conexão com o Google Play Livros.",
          );
          return;
        }

        setError(null);
        setStatus({
          configured: Boolean(payload?.configured),
          connected: Boolean(payload?.connected),
          lastSyncedAt: payload?.lastSyncedAt ?? null,
          needsReconnect: Boolean(payload?.needsReconnect),
        });
      })
      .catch(() => {
        if (!active) return;
        setError("Sem conexão para verificar o Google Play Livros agora.");
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const syncNow = React.useCallback(async () => {
    setSyncing(true);
    try {
      const response = await fetch("/api/google-books/sync", {
        method: "POST",
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => null)) as
        | SyncResponsePayload
        | null;

      if (!response.ok) {
        if (payload?.needsReconnect) {
          setStatus((prev) => ({ ...prev, needsReconnect: true }));
        }
        toast.error(
          payload?.error ||
            "Não foi possível sincronizar com o Google Play Livros.",
        );
        return;
      }

      const imported = payload?.imported ?? 0;
      const updated = payload?.updated ?? 0;
      const totalFound = payload?.totalFound ?? 0;

      if (payload?.lastSyncedAt) {
        setStatus((prev) => ({
          ...prev,
          lastSyncedAt: payload.lastSyncedAt ?? prev.lastSyncedAt,
          needsReconnect: false,
        }));
      }

      if (imported > 0 || updated > 0) {
        const parts: string[] = [];
        if (imported > 0) {
          parts.push(
            `${imported} ${imported === 1 ? "livro importado" : "livros importados"}`,
          );
        }
        if (updated > 0) {
          parts.push(
            `${updated} ${updated === 1 ? "atualizado" : "atualizados"}`,
          );
        }
        toast.success(`Google Play Livros sincronizado: ${parts.join(", ")}.`);
      } else if (totalFound === 0) {
        toast.info(
          "Nenhum livro do catálogo foi encontrado nas suas estantes do Google Play Livros.",
        );
      } else {
        toast.success("Sua estante já está sincronizada com o Google Play Livros.");
      }

      onSynced?.();
    } catch {
      toast.error(
        "Erro de rede ao sincronizar com o Google Play Livros. Tente novamente.",
      );
    } finally {
      setSyncing(false);
    }
  }, [onSynced]);

  const disconnect = React.useCallback(async () => {
    setDisconnecting(true);
    try {
      const response = await fetch("/api/google-books/disconnect", {
        method: "DELETE",
        cache: "no-store",
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        toast.error(
          payload?.error ||
            "Não foi possível desconectar o Google Play Livros.",
        );
        return;
      }

      setStatus((prev) => ({
        ...prev,
        connected: false,
        lastSyncedAt: null,
        needsReconnect: false,
      }));
      toast.success(
        "Google Play Livros desconectado. Seus livros salvos foram mantidos.",
      );
    } catch {
      toast.error("Erro de rede ao desconectar o Google Play Livros.");
    } finally {
      setDisconnecting(false);
    }
  }, []);

  return {
    status,
    loading,
    syncing,
    disconnecting,
    error,
    refreshStatus,
    syncNow,
    disconnect,
  };
}
