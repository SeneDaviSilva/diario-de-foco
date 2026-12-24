"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, LogOut, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentUser } from "../hooks/use-current-user";

export function AccountSettingsCard() {
  const router = useRouter();
  const { user, loading, configured, signOut } = useCurrentUser();
  const [signingOut, setSigningOut] = React.useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Não foi possível encerrar a sessão. Tente novamente.");
      setSigningOut(false);
    }
  };

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="flex items-center gap-2">
          <UserRound className="size-4 text-focus-strong" aria-hidden="true" />
          Conta
        </CardTitle>
        <CardDescription>
          Gerencie sua sessão conectada neste dispositivo.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3.5 w-48" />
            </div>
            <Skeleton className="h-10 w-24" />
          </div>
        ) : user ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {(typeof user.user_metadata?.full_name === "string" &&
                  user.user_metadata.full_name.trim()) ||
                  "Usuário conectado"}
              </p>
              <p className="truncate text-sm text-muted-foreground">
                {user.email}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={handleSignOut}
              disabled={signingOut}
            >
              {signingOut ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Saindo...
                </>
              ) : (
                <>
                  <LogOut className="size-4" aria-hidden="true" />
                  Sair da conta
                </>
              )}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              {configured
                ? "Nenhuma conta conectada no momento."
                : "Configure o Supabase no .env.local para conectar sua conta."}
            </p>
            <Button asChild variant="outline">
              <Link href="/login">Ir para login</Link>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
