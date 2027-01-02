import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TimerProvider, useTimer, useTimerClock } from "./timer-provider";

vi.mock("@/lib/supabase/env", () => ({
  isSupabaseConfigured: () => false,
}));

function ControlProbe({
  onRender,
  onReady,
}: {
  onRender: () => void;
  onReady: (start: (target: { subjectId: string; taskId: null }) => void) => void;
}) {
  const timer = useTimer();
  onRender();

  React.useEffect(() => {
    onReady(timer.start);
  }, [onReady, timer.start]);

  return <span data-testid="status">{timer.state.status}</span>;
}

function ClockProbe({ onRender }: { onRender: () => void }) {
  const clock = useTimerClock();
  onRender();
  return <span data-testid="seconds">{clock.displaySeconds}</span>;
}

describe("TimerProvider context separation", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-01T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("updates TimerClockContext on ticks without re-rendering TimerContext consumers", () => {
    const queryClient = new QueryClient();
    const controlRenders = vi.fn();
    const clockRenders = vi.fn();
    let startTimer!: (target: { subjectId: string; taskId: null }) => void;

    render(
      <QueryClientProvider client={queryClient}>
        <TimerProvider>
          <ControlProbe
            onRender={controlRenders}
            onReady={(fn) => {
              startTimer = fn;
            }}
          />
          <ClockProbe onRender={clockRenders} />
        </TimerProvider>
      </QueryClientProvider>,
    );

    act(() => {
      startTimer({ subjectId: "sub-1", taskId: null });
    });

    expect(screen.getByTestId("status")).toHaveTextContent("running");
    const initialSeconds = Number(screen.getByTestId("seconds").textContent);

    // Captura contagem de renders após iniciar o timer
    const controlCountAfterStart = controlRenders.mock.calls.length;
    const clockCountAfterStart = clockRenders.mock.calls.length;

    act(() => {
      vi.advanceTimersByTime(2500);
    });

    const updatedSeconds = Number(screen.getByTestId("seconds").textContent);
    expect(updatedSeconds).toBeLessThan(initialSeconds);
    expect(clockRenders.mock.calls.length).toBeGreaterThan(clockCountAfterStart);
    expect(controlRenders.mock.calls.length).toBe(controlCountAfterStart);
  });
});
