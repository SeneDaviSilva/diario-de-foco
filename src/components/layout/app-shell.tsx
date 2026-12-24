"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Play, Settings, Timer } from "lucide-react";
import { OfflineBanner } from "@/components/shared/offline-banner";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { AccountSidebarFooter } from "@/features/auth/components/account-sidebar-footer";
import { ActiveTimerPill } from "@/features/timer/components/active-timer-pill";
import { cn } from "@/lib/utils";
import {
  isRouteActive,
  PRIMARY_NAV_ITEMS,
  SETTINGS_NAV_ITEM,
} from "./nav-items";

interface AppShellProps {
  children: React.ReactNode;
}

function BrandMark() {
  return (
    <Link
      href="/"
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
  );
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname() ?? "/";
  const SettingsIcon = SETTINGS_NAV_ITEM.icon;
  const settingsActive = isRouteActive(pathname, SETTINGS_NAV_ITEM.href);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-lg"
      >
        Pular para o conteúdo principal
      </a>

      {/* Desktop Sidebar */}
      <aside
        aria-label="Navegação principal"
        className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:border-border md:bg-card/85 md:backdrop-blur-xs"
      >
        <div className="px-5 pt-6 pb-4">
          <BrandMark />
        </div>

        <div className="space-y-2 px-4 pb-4">
          <Button asChild variant="focus" className="w-full justify-center">
            <Link href="/foco">
              <Play className="size-4 fill-current" aria-hidden="true" />
              Começar a focar
            </Link>
          </Button>
          <ActiveTimerPill />
        </div>

        <nav className="flex-1 space-y-1 px-3 py-1">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-surface-subtle text-foreground shadow-[inset_3px_0_0_0_var(--focus-strong)]"
                    : "text-muted-foreground hover:bg-surface-subtle/70 hover:text-foreground",
                )}
              >
                <Icon
                  className={cn(
                    "size-[18px] shrink-0",
                    active ? "text-focus-strong" : "text-muted-foreground",
                  )}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto px-3 pb-4 pt-2">
          <Separator className="mb-3" />
          <div className="space-y-1">
            <Link
              href={SETTINGS_NAV_ITEM.href}
              aria-current={settingsActive ? "page" : undefined}
              className={cn(
                "flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                settingsActive
                  ? "bg-surface-subtle text-foreground shadow-[inset_3px_0_0_0_var(--focus-strong)]"
                  : "text-muted-foreground hover:bg-surface-subtle/70 hover:text-foreground",
              )}
            >
              <SettingsIcon
                className={cn(
                  "size-[18px] shrink-0",
                  settingsActive ? "text-focus-strong" : "text-muted-foreground",
                )}
                aria-hidden="true"
              />
              <span>{SETTINGS_NAV_ITEM.label}</span>
            </Link>
            <ThemeToggle showLabel />
          </div>
          <AccountSidebarFooter />
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-border bg-card/90 px-4 backdrop-blur-xs md:hidden">
        <BrandMark />
        <div className="flex items-center gap-1.5">
          <ActiveTimerPill compact />
          <ThemeToggle />
          <Button asChild variant="ghost" size="icon-sm">
            <Link
              href={SETTINGS_NAV_ITEM.href}
              aria-label="Abrir configurações"
              aria-current={settingsActive ? "page" : undefined}
              className={cn(settingsActive && "bg-surface-subtle text-focus-strong")}
            >
              <Settings className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex min-h-[calc(100dvh-4rem)] flex-col md:min-h-dvh md:pl-64">
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 sm:px-6 md:px-8 md:py-10"
        >
          <OfflineBanner />
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegação inferior"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xs md:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5 items-end gap-1">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);

            if (item.isPrimaryAction) {
              return (
                <li key={item.href} className="flex justify-center">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className="flex min-h-[52px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <span
                      className={cn(
                        "-mt-5 flex size-12 items-center justify-center rounded-2xl bg-focus-button text-focus-foreground shadow-md transition-transform active:scale-95",
                        active && "ring-2 ring-focus-strong/35 ring-offset-2 ring-offset-card",
                      )}
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span
                      className={cn(
                        "text-[11px] font-semibold",
                        active ? "text-focus-strong" : "text-foreground",
                      )}
                    >
                      {item.label}
                    </span>
                  </Link>
                </li>
              );
            }

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[11px] font-medium transition-colors",
                    active
                      ? "text-focus-strong"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-5" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
