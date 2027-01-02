"use client";

import * as React from "react";
import { toast } from "sonner";
import { playTimerChime } from "../audio";
import {
  completeCurrentPhase,
  formatTabTitle,
  hasPomodoroCompleted,
} from "../domain/timer-engine";
import type {
  CompletedFocusRecord,
  PersistedTimerState,
  TimerConfig,
} from "../domain/types";
import { sendTimerNotification } from "../notifications";
import { commitTimerState, getTimerSnapshot } from "../store/timer-store";

interface UseTimerTickerParams {
  state: PersistedTimerState;
  config: TimerConfig;
  configRef: React.MutableRefObject<TimerConfig>;
  generateSessionId: () => string;
  onAnnouncement: (message: string) => void;
  onFocusCompleted: (
    record: CompletedFocusRecord,
    openReflectionDialog: boolean,
  ) => Promise<void>;
}

export function useTimerTicker({
  state,
  config,
  configRef,
  generateSessionId,
  onAnnouncement,
  onFocusCompleted,
}: UseTimerTickerParams) {
  const [nowMs, setNowMs] = React.useState<number>(0);
  const baseTitleRef = React.useRef<string | null>(null);

  const reconcileTick = React.useCallback(() => {
    const currentNow = Date.now();
    setNowMs(currentNow);

    const snapshot = getTimerSnapshot();
    if (!hasPomodoroCompleted(snapshot, currentNow)) {
      return;
    }

    const activeConfig = configRef.current;
    const previousPhase = snapshot.phase;
    const { nextState, record } = completeCurrentPhase(
      snapshot,
      activeConfig,
      currentNow,
      generateSessionId,
    );
    commitTimerState(nextState);

    if (previousPhase === "focus") {
      if (activeConfig.soundEnabled) {
        playTimerChime("focus_done");
      }
      if (activeConfig.notificationsEnabled) {
        sendTimerNotification(
          "Bloco de foco concluído!",
          nextState.phase === "long_break"
            ? "Bom trabalho! Hora da pausa longa."
            : "Bom trabalho! Faça uma pausa curta.",
        );
      }
      onAnnouncement(
        nextState.phase === "long_break"
          ? "Foco concluído. Pausa longa pronta."
          : "Foco concluído. Pausa curta pronta.",
      );
      toast.success(
        nextState.phase === "long_break"
          ? "Foco concluído! Hora da pausa longa."
          : "Foco concluído! Hora da pausa curta.",
      );

      if (record) {
        void onFocusCompleted(record, true);
      }
    } else {
      if (activeConfig.soundEnabled) {
        playTimerChime("break_done");
      }
      if (activeConfig.notificationsEnabled) {
        sendTimerNotification(
          "Pausa finalizada!",
          "Quando estiver pronto, retome seu próximo ciclo de foco.",
        );
      }
      onAnnouncement("Pausa finalizada. Pronto para focar novamente.");
      toast.info("Pausa finalizada. Pronto para focar novamente.");
    }
  }, [configRef, generateSessionId, onAnnouncement, onFocusCompleted]);

  React.useEffect(() => {
    if (state.status !== "running") {
      return;
    }

    const immediateId = window.setTimeout(() => {
      reconcileTick();
    }, 0);

    const intervalId = window.setInterval(() => {
      reconcileTick();
    }, 250);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        reconcileTick();
      }
    };

    const handleFocus = () => {
      reconcileTick();
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleFocus);

    return () => {
      window.clearTimeout(immediateId);
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleFocus);
    };
  }, [state.status, reconcileTick]);

  React.useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    if (state.status === "idle") {
      if (baseTitleRef.current !== null) {
        document.title = baseTitleRef.current;
        baseTitleRef.current = null;
      }
      return;
    }

    if (baseTitleRef.current === null) {
      baseTitleRef.current = document.title;
    }

    document.title = formatTabTitle(state, config, nowMs);
  }, [state, config, nowMs]);

  return { nowMs, setNowMs };
}
