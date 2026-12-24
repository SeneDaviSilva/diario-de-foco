"use client";

import * as React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";
import type { ThemePreference } from "@/types/database";
import { saveThemePreference } from "../services/settings-service";

const THEME_OPTIONS: readonly {
  value: ThemePreference;
  label: string;
  description: string;
  icon: typeof Sun;
}[] = [
  {
    value: "light",
    label: "Claro",
    description: "Papel quente (#FAF8F4)",
    icon: Sun,
  },
  {
    value: "dark",
    label: "Escuro",
    description: "Noturno suave (#14161C)",
    icon: Moon,
  },
  {
    value: "system",
    label: "Sistema",
    description: "Acompanha o aparelho",
    icon: Monitor,
  },
] as const;

const emptySubscribe = () => () => {};

export function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const currentTheme = mounted ? (theme ?? "system") : undefined;

  const handleSelect = (value: ThemePreference) => {
    setTheme(value);

    if (!isSupabaseConfigured()) {
      return;
    }

    const supabase = createClient();
    void supabase.auth
      .getUser()
      .then(({ data: { user } }) => {
        if (!user) return;
        return saveThemePreference(supabase, user.id, value);
      })
      .catch(() => undefined);
  };

  return (
    <div
      role="radiogroup"
      aria-label="Escolha o tema da interface"
      className="grid gap-3 sm:grid-cols-3"
    >
      {THEME_OPTIONS.map((option) => {
        const Icon = option.icon;
        const selected = currentTheme === option.value;

        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => handleSelect(option.value)}
            className={cn(
              "flex cursor-pointer flex-col items-start gap-3 rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              selected
                ? "border-focus-strong bg-focus-soft/60 text-foreground"
                : "border-border bg-background hover:bg-surface-subtle",
            )}
          >
            <span
              className={cn(
                "flex size-9 items-center justify-center rounded-lg",
                selected
                  ? "bg-focus-button text-focus-foreground"
                  : "bg-surface-subtle text-muted-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">
                {option.label}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {option.description}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
