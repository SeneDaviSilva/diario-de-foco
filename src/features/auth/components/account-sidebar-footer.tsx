"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "../hooks/use-current-user";

export function AccountSidebarFooter() {
  const router = useRouter();
  const { user, loading, signOut } = useCurrentUser();
  const [signingOut, setSigningOut] = React.useState(false);

  if (loading || !user) {
    return null;
  }

  const displayName =
    (typeof user.user_metadata?.full_name === "string" &&
      user.user_metadata.full_name.trim()) ||
    user.email ||
    "Minha conta";

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Não foi possível sair da conta. Tente novamente.");
      setSigningOut(false);
    }
  };

  return (
    <div className="mt-2 flex items-center gap-2 rounded-xl border border-border/80 bg-surface-subtle/70 px-2.5 py-2">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-card text-muted-foreground">
        <UserRound className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-foreground">
          {displayName}
        </p>
        {user.email && displayName !== user.email ? (
          <p className="truncate text-[11px] text-muted-foreground">
            {user.email}
          </p>
        ) : null}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={handleSignOut}
        disabled={signingOut}
        aria-label="Sair da conta"
        title="Sair da conta"
        className="shrink-0 text-muted-foreground hover:text-foreground"
      >
        {signingOut ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <LogOut className="size-4" aria-hidden="true" />
        )}
      </Button>
    </div>
  );
}
