"use client";

import * as React from "react";
import { Bell, Loader2, Target, Timer, Volume2 } from "lucide-react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { playTimerChime } from "@/features/timer/audio";
import { useTimer } from "@/features/timer/context/timer-provider";
import {
  getNotificationPermission,
  requestNotificationPermission,
} from "@/features/timer/notifications";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatSupabaseError } from "@/lib/supabase/errors";
import { formatDuration } from "@/lib/utils";
import {
  getFullUserSettings,
  saveStudyPreferences,
} from "../services/settings-service";

export function StudyPreferencesCard() {
  const configured = isSupabaseConfigured();
  const timer = useTimer();

  const [loading, setLoading] = React.useState<boolean>(configured);
  const [saving, setSaving] = React.useState(false);

  const [focusMinutes, setFocusMinutes] = React.useState(25);
  const [shortBreakMinutes, setShortBreakMinutes] = React.useState(5);
  const [longBreakMinutes, setLongBreakMinutes] = React.useState(15);
  const [cyclesBeforeLongBreak, setCyclesBeforeLongBreak] = React.useState(4);
  const [dailyGoalMinutes, setDailyGoalMinutes] = React.useState(120);
  const [autoStartBreak, setAutoStartBreak] = React.useState(false);
  const [autoStartFocus, setAutoStartFocus] = React.useState(false);
  const [soundEnabled, setSoundEnabled] = React.useState(true);
  const [notificationsEnabled, setNotificationsEnabled] = React.useState(false);

  React.useEffect(() => {
    if (!configured) {
      return;
    }

    let active = true;
    const supabase = createClient();

    supabase.auth
      .getUser()
      .then(async ({ data: { user } }) => {
        if (!active) return;
        if (user) {
          const settings = await getFullUserSettings(supabase, user.id);
          if (!active) return;
          if (settings) {
            setFocusMinutes(settings.focus_minutes);
            setShortBreakMinutes(settings.short_break_minutes);
            setLongBreakMinutes(settings.long_break_minutes);
            setCyclesBeforeLongBreak(settings.cycles_before_long_break);
            setDailyGoalMinutes(settings.daily_goal_minutes);
            setAutoStartBreak(settings.auto_start_break);
            setAutoStartFocus(settings.auto_start_focus);
            setSoundEnabled(settings.sound_enabled);
            setNotificationsEnabled(settings.notifications_enabled);
          }
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [configured]);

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

    const normalized = {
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
      dailyGoalMinutes: Math.min(
        1440,
        Math.max(0, Math.round(dailyGoalMinutes || 0)),
      ),
      autoStartBreak,
      autoStartFocus,
      soundEnabled,
      notificationsEnabled,
    };

    try {
      if (configured) {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          toast.error("Faça login para salvar suas preferências.");
          setSaving(false);
          return;
        }
        await saveStudyPreferences(supabase, user.id, normalized);
      }

      await timer.updateConfig({
        focusMinutes: normalized.focusMinutes,
        shortBreakMinutes: normalized.shortBreakMinutes,
        longBreakMinutes: normalized.longBreakMinutes,
        cyclesBeforeLongBreak: normalized.cyclesBeforeLongBreak,
        autoStartBreak: normalized.autoStartBreak,
        autoStartFocus: normalized.autoStartFocus,
        soundEnabled: normalized.soundEnabled,
        notificationsEnabled: normalized.notificationsEnabled,
      });

      toast.success("Configurações salvas com sucesso!");
    } catch (err) {
      console.error("[settings]", err);
      toast.error(
        formatSupabaseError(err, "Não foi possível salvar suas configurações."),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="flex items-center gap-2">
          <Timer className="size-4 text-focus-strong" aria-hidden="true" />
          Pomodoro, metas e alertas
        </CardTitle>
        <CardDescription>
          Defina as durações padrão do timer, sua meta diária de estudo e como deseja ser avisado ao final de cada ciclo.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
            <Skeleton className="h-28" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="pref-focus">Foco (min)</Label>
                <Input
                  id="pref-focus"
                  type="number"
                  min={1}
                  max={180}
                  value={focusMinutes}
                  onChange={(e) => setFocusMinutes(Number(e.target.value))}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pref-short-break">Pausa curta (min)</Label>
                <Input
                  id="pref-short-break"
                  type="number"
                  min={1}
                  max={60}
                  value={shortBreakMinutes}
                  onChange={(e) => setShortBreakMinutes(Number(e.target.value))}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pref-long-break">Pausa longa (min)</Label>
                <Input
                  id="pref-long-break"
                  type="number"
                  min={1}
                  max={90}
                  value={longBreakMinutes}
                  onChange={(e) => setLongBreakMinutes(Number(e.target.value))}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pref-cycles">Ciclos até pausa longa</Label>
                <Input
                  id="pref-cycles"
                  type="number"
                  min={1}
                  max={10}
                  value={cyclesBeforeLongBreak}
                  onChange={(e) =>
                    setCyclesBeforeLongBreak(Number(e.target.value))
                  }
                />
              </div>
            </div>

            <div className="max-w-xs space-y-1.5">
              <Label htmlFor="pref-daily-goal" className="inline-flex items-center gap-1.5">
                <Target className="size-3.5 text-muted-foreground" aria-hidden="true" />
                Meta diária (minutos)
              </Label>
              <Input
                id="pref-daily-goal"
                type="number"
                min={0}
                max={1440}
                step={15}
                value={dailyGoalMinutes}
                onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
              />
              <p className="font-timer text-xs text-muted-foreground">
                Equivale a {dailyGoalMinutes > 0 ? formatDuration(dailyGoalMinutes) : "sem meta diária"} por dia.
              </p>
            </div>

            <div className="space-y-3 rounded-xl border border-border bg-surface-subtle/50 p-4">
              <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
                <span>Iniciar pausas automaticamente ao terminar um foco</span>
                <input
                  type="checkbox"
                  checked={autoStartBreak}
                  onChange={(e) => setAutoStartBreak(e.target.checked)}
                  className="size-4 accent-[var(--focus-button)]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
                <span>Iniciar próximo foco automaticamente ao terminar a pausa</span>
                <input
                  type="checkbox"
                  checked={autoStartFocus}
                  onChange={(e) => setAutoStartFocus(e.target.checked)}
                  className="size-4 accent-[var(--focus-button)]"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={soundEnabled}
                    onChange={(e) => setSoundEnabled(e.target.checked)}
                    className="size-4 accent-[var(--focus-button)]"
                  />
                  <Volume2 className="size-4 text-muted-foreground" aria-hidden="true" />
                  <span>Tocar som ao finalizar cada ciclo</span>
                </label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => playTimerChime("focus_done")}
                >
                  Testar som
                </Button>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
                <span className="inline-flex items-center gap-2">
                  <Bell className="size-4 text-muted-foreground" aria-hidden="true" />
                  Exibir notificações do navegador
                </span>
                <input
                  type="checkbox"
                  checked={notificationsEnabled}
                  onChange={(e) =>
                    void handleNotificationToggle(e.target.checked)
                  }
                  className="size-4 accent-[var(--focus-button)]"
                />
              </label>
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="focus" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Salvando...
                  </>
                ) : (
                  "Salvar configurações"
                )}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
