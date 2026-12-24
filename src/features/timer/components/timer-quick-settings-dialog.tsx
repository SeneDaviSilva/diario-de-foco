"use client";

import * as React from "react";
import { Bell, Loader2, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatSupabaseError } from "@/lib/supabase/errors";
import { playTimerChime } from "../audio";
import type { TimerConfig } from "../domain/types";
import {
  getNotificationPermission,
  requestNotificationPermission,
} from "../notifications";

interface TimerQuickSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  config: TimerConfig;
  onSave: (nextConfig: TimerConfig) => Promise<void>;
}

function QuickSettingsInner({
  config,
  onCancel,
  onSave,
}: {
  config: TimerConfig;
  onCancel: () => void;
  onSave: (nextConfig: TimerConfig) => Promise<void>;
}) {
  const [focusMinutes, setFocusMinutes] = React.useState(config.focusMinutes);
  const [shortBreakMinutes, setShortBreakMinutes] = React.useState(
    config.shortBreakMinutes,
  );
  const [longBreakMinutes, setLongBreakMinutes] = React.useState(
    config.longBreakMinutes,
  );
  const [cyclesBeforeLongBreak, setCyclesBeforeLongBreak] = React.useState(
    config.cyclesBeforeLongBreak,
  );
  const [autoStartBreak, setAutoStartBreak] = React.useState(
    config.autoStartBreak,
  );
  const [autoStartFocus, setAutoStartFocus] = React.useState(
    config.autoStartFocus,
  );
  const [soundEnabled, setSoundEnabled] = React.useState(config.soundEnabled);
  const [notificationsEnabled, setNotificationsEnabled] = React.useState(
    config.notificationsEnabled,
  );
  const [saving, setSaving] = React.useState(false);

  const handleNotificationToggle = async (checked: boolean) => {
    if (!checked) {
      setNotificationsEnabled(false);
      return;
    }

    const permission = getNotificationPermission();
    if (permission === "unsupported") {
      toast.info("Seu navegador não suporta notificações do sistema.");
      return;
    }

    if (permission === "granted") {
      setNotificationsEnabled(true);
      return;
    }

    const result = await requestNotificationPermission();
    if (result === "granted") {
      setNotificationsEnabled(true);
      toast.success("Notificações ativadas!");
    } else {
      setNotificationsEnabled(false);
      toast.error("Permissão de notificação negada no navegador.");
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave({
        focusMinutes: Math.min(180, Math.max(1, Math.round(focusMinutes || 25))),
        shortBreakMinutes: Math.min(
          60,
          Math.max(1, Math.round(shortBreakMinutes || 5)),
        ),
        longBreakMinutes: Math.min(
          90,
          Math.max(1, Math.round(longBreakMinutes || 15)),
        ),
        cyclesBeforeLongBreak: Math.min(
          10,
          Math.max(1, Math.round(cyclesBeforeLongBreak || 4)),
        ),
        autoStartBreak,
        autoStartFocus,
        soundEnabled,
        notificationsEnabled,
      });
      toast.success("Preferências do Pomodoro atualizadas.");
    } catch (err) {
      toast.error(
        formatSupabaseError(err, "Não foi possível salvar as preferências."),
      );
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="cfg-focus">Foco (min)</Label>
          <Input
            id="cfg-focus"
            type="number"
            min={1}
            max={180}
            value={focusMinutes}
            onChange={(event) => setFocusMinutes(Number(event.target.value))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cfg-short-break">Pausa curta (min)</Label>
          <Input
            id="cfg-short-break"
            type="number"
            min={1}
            max={60}
            value={shortBreakMinutes}
            onChange={(event) =>
              setShortBreakMinutes(Number(event.target.value))
            }
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cfg-long-break">Pausa longa (min)</Label>
          <Input
            id="cfg-long-break"
            type="number"
            min={1}
            max={90}
            value={longBreakMinutes}
            onChange={(event) =>
              setLongBreakMinutes(Number(event.target.value))
            }
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cfg-cycles">Ciclos até pausa longa</Label>
          <Input
            id="cfg-cycles"
            type="number"
            min={1}
            max={10}
            value={cyclesBeforeLongBreak}
            onChange={(event) =>
              setCyclesBeforeLongBreak(Number(event.target.value))
            }
          />
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-border bg-surface-subtle/50 p-3.5">
        <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
          <span>Auto-iniciar pausas</span>
          <input
            type="checkbox"
            checked={autoStartBreak}
            onChange={(event) => setAutoStartBreak(event.target.checked)}
            className="size-4 accent-[var(--focus-button)]"
          />
        </label>
        <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
          <span>Auto-iniciar próximo foco</span>
          <input
            type="checkbox"
            checked={autoStartFocus}
            onChange={(event) => setAutoStartFocus(event.target.checked)}
            className="size-4 accent-[var(--focus-button)]"
          />
        </label>
        <div className="flex items-center justify-between gap-3 text-sm">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={(event) => setSoundEnabled(event.target.checked)}
              className="size-4 accent-[var(--focus-button)]"
            />
            <Volume2 className="size-4 text-muted-foreground" aria-hidden="true" />
            <span>Som ao finalizar</span>
          </label>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => playTimerChime("focus_done")}
          >
            Testar som
          </Button>
        </div>
        <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
          <span className="inline-flex items-center gap-2">
            <Bell className="size-4 text-muted-foreground" aria-hidden="true" />
            Notificações do navegador
          </span>
          <input
            type="checkbox"
            checked={notificationsEnabled}
            onChange={(event) =>
              void handleNotificationToggle(event.target.checked)
            }
            className="size-4 accent-[var(--focus-button)]"
          />
        </label>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" variant="focus" disabled={saving}>
          {saving ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Salvando...
            </>
          ) : (
            "Salvar ajustes"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function TimerQuickSettingsDialog({
  open,
  onOpenChange,
  config,
  onSave,
}: TimerQuickSettingsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ajustes do Pomodoro</DialogTitle>
          <DialogDescription>
            As alterações são salvas na sua conta e aplicadas imediatamente quando o timer está parado.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <QuickSettingsInner
            key={`${config.focusMinutes}-${config.shortBreakMinutes}-${config.longBreakMinutes}-${config.cyclesBeforeLongBreak}`}
            config={config}
            onCancel={() => onOpenChange(false)}
            onSave={async (nextConfig) => {
              await onSave(nextConfig);
              onOpenChange(false);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
