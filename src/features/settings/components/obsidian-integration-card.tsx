"use client";

import * as React from "react";
import {
  BookMarked,
  ExternalLink,
  FolderCheck,
  FolderOpen,
  Loader2,
  RefreshCw,
  Terminal,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buildObsidianOpenUri } from "../domain/obsidian-sync-plan";
import {
  disconnectObsidianVault,
  getConnectedVaultDirectoryName,
  getSavedVaultName,
  isFileSystemAccessSupported,
  pickObsidianVaultDirectory,
  setSavedVaultName,
  subscribeObsidianVaultChange,
  syncObsidianVaultFromSupabase,
} from "../lib/obsidian-fs-sync";

function subscribeSupport(): () => void {
  return () => {};
}

export function ObsidianIntegrationCard() {
  const supported = React.useSyncExternalStore(
    subscribeSupport,
    isFileSystemAccessSupported,
    () => false,
  );
  const savedVaultName = React.useSyncExternalStore(
    subscribeObsidianVaultChange,
    getSavedVaultName,
    () => "Estudos_Vault",
  );

  const [vaultNameDraft, setVaultNameDraft] = React.useState<string | null>(
    null,
  );
  const [connectedDir, setConnectedDir] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<"connect" | "sync" | "disconnect" | null>(
    null,
  );

  const effectiveVaultName = vaultNameDraft ?? savedVaultName;
  const openHomeUri = buildObsidianOpenUri(
    effectiveVaultName,
    "00_Dashboard/Home_Estudos",
  );

  React.useEffect(() => {
    if (!supported) {
      return;
    }

    let active = true;
    const refresh = () => {
      void getConnectedVaultDirectoryName().then((name) => {
        if (active) {
          setConnectedDir(name);
        }
      });
    };

    refresh();
    const unsubscribe = subscribeObsidianVaultChange(refresh);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [supported]);

  const handleVaultNameBlur = () => {
    if (vaultNameDraft !== null) {
      setSavedVaultName(vaultNameDraft);
      setVaultNameDraft(null);
    }
  };

  const handleConnect = async () => {
    setBusy("connect");
    try {
      const name = await pickObsidianVaultDirectory();
      setConnectedDir(name);
      setVaultNameDraft(null);
      if (name) {
        toast.success(`Cofre "${name}" conectado! Sincronizando...`);
        const result = await syncObsidianVaultFromSupabase({
          interactive: true,
        });
        if (result.status === "synced") {
          toast.success(
            `Obsidian atualizado (${result.written} ${result.written === 1 ? "arquivo gravado" : "arquivos gravados"}).`,
          );
        } else if (result.status === "error" && result.message) {
          toast.error(result.message);
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      toast.error(
        err instanceof Error
          ? err.message
          : "Não foi possível conectar a pasta do cofre.",
      );
    } finally {
      setBusy(null);
    }
  };

  const handleSync = async () => {
    setBusy("sync");
    try {
      const result = await syncObsidianVaultFromSupabase({ interactive: true });
      if (result.status === "synced") {
        toast.success(
          result.written > 0
            ? `Obsidian atualizado: ${result.written} ${result.written === 1 ? "arquivo gravado" : "arquivos gravados"} (${result.skipped} já atualizados).`
            : "Seu cofre do Obsidian já está atualizado.",
        );
      } else if (result.status === "needs-permission") {
        toast.error(
          "Permissão de escrita não concedida. Tente conectar a pasta novamente.",
        );
      } else if (result.status === "not-connected") {
        toast.error("Conecte a pasta do seu cofre antes de sincronizar.");
      } else if (result.status === "error") {
        toast.error(result.message ?? "Erro ao sincronizar com o Obsidian.");
      }
    } finally {
      setBusy(null);
    }
  };

  const handleDisconnect = async () => {
    setBusy("disconnect");
    try {
      await disconnectObsidianVault();
      setConnectedDir(null);
      toast.success("Pasta do Obsidian desconectada deste navegador.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="flex items-center gap-2">
          <BookMarked className="size-4 text-focus-strong" aria-hidden="true" />
          Integração com Obsidian
        </CardTitle>
        <CardDescription>
          Mantenha suas matérias ativas, o diário diário e o caderno de erros sincronizados com o seu cofre local (`Estudos_Vault`).
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="obsidian-vault-name">Nome do cofre no Obsidian</Label>
            <Input
              id="obsidian-vault-name"
              value={effectiveVaultName}
              onChange={(event) => setVaultNameDraft(event.target.value)}
              onBlur={handleVaultNameBlur}
              placeholder="Estudos_Vault"
            />
          </div>
          <Button asChild variant="outline">
            <a href={openHomeUri}>
              <ExternalLink className="size-4" aria-hidden="true" />
              Abrir Home_Estudos no Obsidian
            </a>
          </Button>
        </div>

        {supported ? (
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface-subtle/50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 text-sm">
              {connectedDir ? (
                <>
                  <p className="flex items-center gap-2 font-medium text-foreground">
                    <FolderCheck
                      className="size-4 text-break-strong"
                      aria-hidden="true"
                    />
                    Pasta conectada: {connectedDir}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Alterações em Matérias tentam sincronizar automaticamente quando a permissão estiver ativa.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-medium text-foreground">
                    Nenhuma pasta conectada neste navegador
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Selecione a pasta raiz do seu cofre (ex.: <code>C:\ObisidianProjects\Estudos_Vault</code>).
                  </p>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {connectedDir ? (
                <>
                  <Button
                    type="button"
                    variant="focus"
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => void handleSync()}
                  >
                    {busy === "sync" ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <RefreshCw className="size-4" aria-hidden="true" />
                    )}
                    Sincronizar agora
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => void handleConnect()}
                  >
                    <FolderOpen className="size-4" aria-hidden="true" />
                    Trocar pasta
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => void handleDisconnect()}
                  >
                    <Unlink className="size-4" aria-hidden="true" />
                    Desconectar
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  variant="focus"
                  size="sm"
                  disabled={busy !== null}
                  onClick={() => void handleConnect()}
                >
                  {busy === "connect" ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <FolderOpen className="size-4" aria-hidden="true" />
                  )}
                  Conectar pasta do cofre
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-2 rounded-xl border border-border bg-surface-subtle/50 p-4 text-sm text-muted-foreground">
            <p className="flex items-center gap-2 font-medium text-foreground">
              <Terminal className="size-4 text-focus-strong" aria-hidden="true" />
              Sincronização direta indisponível neste navegador
            </p>
            <p className="text-xs leading-relaxed">
              No <strong>Brave</strong>, ative{" "}
              <code className="rounded bg-card px-1.5 py-0.5 text-foreground">
                brave://flags/#file-system-access-api
              </code>{" "}
              para habilitar o botão de pasta — ou rode{" "}
              <code className="rounded bg-card px-1.5 py-0.5 text-foreground">
                npm run sync:obsidian
              </code>{" "}
              na pasta do projeto.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
