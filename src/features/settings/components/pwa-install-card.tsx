"use client";

import * as React from "react";
import { CheckCircle2, Download, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function subscribeDisplayMode(callback: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) {
    return () => undefined;
  }
  const mq = window.matchMedia("(display-mode: standalone)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getStandaloneSnapshot(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const iosStandalone = (
    window.navigator as Navigator & { standalone?: boolean }
  ).standalone;
  return (
    Boolean(iosStandalone) ||
    Boolean(window.matchMedia?.("(display-mode: standalone)").matches)
  );
}

export function PwaInstallCard() {
  const isStandalone = React.useSyncExternalStore(
    subscribeDisplayMode,
    getStandaloneSnapshot,
    () => false,
  );
  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);

  React.useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      toast.success("Diário de Foco instalado no seu dispositivo!");
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="size-4 text-focus-strong" aria-hidden="true" />
            Instalar aplicativo (PWA)
          </CardTitle>
          <CardDescription>
            Use o Diário de Foco como app dedicado no Windows, Android ou iOS.
          </CardDescription>
        </div>
        {isStandalone ? (
          <Badge variant="break">
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            Instalado
          </Badge>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-3">
        {isStandalone ? (
          <p className="text-sm text-muted-foreground">
            Você já está usando o Diário de Foco no modo aplicativo instalado.
          </p>
        ) : deferredPrompt ? (
          <Button type="button" variant="focus" onClick={() => void handleInstall()}>
            <Download className="size-4" aria-hidden="true" />
            Instalar Diário de Foco
          </Button>
        ) : (
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            <li>
              <strong className="font-medium text-foreground">PC (Chrome/Edge):</strong>{" "}
              clique no ícone de instalar na barra de endereços (ou menu ⋮ → Instalar aplicativo).
            </li>
            <li>
              <strong className="font-medium text-foreground">Android (Chrome):</strong>{" "}
              menu ⋮ → <em>Adicionar à tela inicial</em> / <em>Instalar app</em>.
            </li>
            <li>
              <strong className="font-medium text-foreground">iPhone/iPad (Safari):</strong>{" "}
              toque em <em>Compartilhar</em> → <em>Adicionar à Tela de Início</em>.
            </li>
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
