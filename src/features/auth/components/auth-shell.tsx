import * as React from "react";
import Link from "next/link";
import { Timer } from "lucide-react";
import { ThemeToggle } from "@/components/shared/theme-toggle";

interface AuthShellProps {
  children: React.ReactNode;
}

export function AuthShell({ children }: AuthShellProps) {
  return (
    <div className="paper-grid flex min-h-dvh flex-col bg-background text-foreground">
      <header className="flex items-center justify-between px-4 py-4 sm:px-8 sm:py-6">
        <Link
          href="/login"
          className="flex items-center gap-2.5 rounded-lg py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-focus-button text-focus-foreground shadow-xs">
            <Timer className="size-5" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-heading text-base font-semibold tracking-tight text-foreground">
              Diário de Foco
            </span>
            <span className="mt-1 text-[11px] font-medium text-muted-foreground">
              Caderno de estudos
            </span>
          </span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-12 pt-2 sm:px-6">
        <div className="w-full max-w-md">{children}</div>
      </main>

      <footer className="px-4 pb-6 text-center text-xs text-muted-foreground">
        Seu ritmo de estudos, salvo com privacidade.
      </footer>
    </div>
  );
}
