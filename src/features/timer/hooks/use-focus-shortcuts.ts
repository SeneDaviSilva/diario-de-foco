"use client";

import * as React from "react";

interface UseFocusShortcutsParams {
  disabled: boolean;
  onToggleStartPause: () => void;
}

export function useFocusShortcuts({
  disabled,
  onToggleStartPause,
}: UseFocusShortcutsParams) {
  const [fullscreenOpen, setFullscreenOpen] = React.useState(false);

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat || disabled) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          tag === "BUTTON" ||
          tag === "A" ||
          target.isContentEditable
        ) {
          return;
        }
      }

      event.preventDefault();
      onToggleStartPause();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [disabled, onToggleStartPause]);

  const openFullscreen = React.useCallback(() => {
    setFullscreenOpen(true);
    if (
      typeof document !== "undefined" &&
      document.documentElement.requestFullscreen &&
      !document.fullscreenElement
    ) {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    }
  }, []);

  const closeFullscreen = React.useCallback(() => {
    setFullscreenOpen(false);
    if (typeof document !== "undefined" && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    }
  }, []);

  return {
    fullscreenOpen,
    openFullscreen,
    closeFullscreen,
  };
}
