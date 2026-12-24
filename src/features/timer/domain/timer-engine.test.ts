import { describe, expect, it } from "vitest";
import {
  completeCurrentPhase,
  createInitialTimerState,
  formatTabTitle,
  getDisplaySeconds,
  getElapsedMs,
  getProgressRatio,
  hasPomodoroCompleted,
  pauseTimer,
  skipPomodoroPhase,
  startTimer,
  stopCurrentSession,
  switchMode,
} from "./timer-engine";
import { DEFAULT_TIMER_CONFIG, type TimerConfig } from "./types";

const CONFIG: TimerConfig = {
  ...DEFAULT_TIMER_CONFIG,
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLongBreak: 4,
};

function makeIdFactory() {
  let count = 0;
  return () => `session-${++count}`;
}

describe("timer-engine timestamps and pause/resume", () => {
  it("calculates elapsed time accurately across background delay and multiple pauses", () => {
    const genId = makeIdFactory();
    const t0 = 1_700_000_000_000;

    let state = createInitialTimerState(CONFIG, { subjectId: "math" });
    state = startTimer(state, CONFIG, t0, genId);

    // 10 min depois em segundo plano
    const t10m = t0 + 10 * 60_000;
    expect(getElapsedMs(state, t10m)).toBe(10 * 60_000);
    expect(getDisplaySeconds(state, CONFIG, t10m)).toBe(15 * 60);

    // Pausa por 3 min
    state = pauseTimer(state, t10m);
    const t13m = t10m + 3 * 60_000;
    expect(getElapsedMs(state, t13m)).toBe(10 * 60_000);

    // Retoma e avança mais 5 min (total focado = 15 min)
    state = startTimer(state, CONFIG, t13m, genId);
    const t18m = t13m + 5 * 60_000;
    expect(getElapsedMs(state, t18m)).toBe(15 * 60_000);
    expect(getDisplaySeconds(state, CONFIG, t18m)).toBe(10 * 60);
    expect(getProgressRatio(state, CONFIG, t18m)).toBeCloseTo(0.6, 4);
  });

  it("completes focus accurately even if app reopens long after planned end", () => {
    const genId = makeIdFactory();
    const t0 = 1_700_000_000_000;

    let state = createInitialTimerState(CONFIG, { subjectId: "java", taskId: "task-1" });
    state = startTimer(state, CONFIG, t0, genId);

    // Reabriu 40 min depois (15 min após o término dos 25 min)
    const t40m = t0 + 40 * 60_000;
    expect(hasPomodoroCompleted(state, t40m)).toBe(true);
    expect(getDisplaySeconds(state, CONFIG, t40m)).toBe(0);

    const { nextState, record } = completeCurrentPhase(state, CONFIG, t40m, genId);
    expect(record).toEqual({
      clientId: "session-1",
      subjectId: "java",
      taskId: "task-1",
      sessionType: "pomodoro",
      startedAtIso: new Date(t0).toISOString(),
      endedAtIso: new Date(t0 + 25 * 60_000).toISOString(),
      durationSeconds: 25 * 60,
    });
    expect(nextState.phase).toBe("short_break");
    expect(nextState.completedFocusCycles).toBe(1);
    expect(nextState.status).toBe("idle");
  });

  it("triggers long break after 4th focus cycle and never records breaks", () => {
    const genId = makeIdFactory();
    let now = 1_700_000_000_000;
    let state = createInitialTimerState(CONFIG, { subjectId: "java" });

    for (let cycle = 1; cycle <= 4; cycle++) {
      state = startTimer(state, CONFIG, now, genId);
      now += 25 * 60_000;
      const focusDone = completeCurrentPhase(state, CONFIG, now, genId);
      expect(focusDone.record).not.toBeNull();
      state = focusDone.nextState;

      if (cycle < 4) {
        expect(state.phase).toBe("short_break");
        expect(state.completedFocusCycles).toBe(cycle);
        state = startTimer(state, CONFIG, now, genId);
        now += 5 * 60_000;
        const breakDone = completeCurrentPhase(state, CONFIG, now, genId);
        expect(breakDone.record).toBeNull();
        state = breakDone.nextState;
        expect(state.phase).toBe("focus");
      } else {
        expect(state.phase).toBe("long_break");
        expect(state.completedFocusCycles).toBe(0);
      }
    }
  });

  it("is idempotent and never duplicates a completed record", () => {
    const genId = makeIdFactory();
    const t0 = 1_700_000_000_000;
    const running = startTimer(
      createInitialTimerState(CONFIG, { subjectId: "java" }),
      CONFIG,
      t0,
      genId,
    );

    // Simula tentativa duplicada com mesmo sessionClientId já finalizado
    const duplicateCandidate = {
      ...running,
      lastFinalizedClientId: running.sessionClientId,
    };

    const result = completeCurrentPhase(
      duplicateCandidate,
      CONFIG,
      t0 + 25 * 60_000,
      genId,
    );
    expect(result.record).toBeNull();
  });
});

describe("early stop, skip, and 1-minute rule", () => {
  it("discards focus stopped at 59 seconds", () => {
    const genId = makeIdFactory();
    const t0 = 1_700_000_000_000;
    const state = startTimer(
      createInitialTimerState(CONFIG, { subjectId: "java" }),
      CONFIG,
      t0,
      genId,
    );

    const stopped = stopCurrentSession(state, CONFIG, t0 + 59_000);
    expect(stopped.record).toBeNull();
    expect(stopped.discardedShortFocus).toBe(true);
    expect(stopped.nextState.status).toBe("idle");
  });

  it("records focus stopped at exactly 60 seconds and beyond", () => {
    const genId = makeIdFactory();
    const t0 = 1_700_000_000_000;
    const state = startTimer(
      createInitialTimerState(CONFIG, { subjectId: "java" }),
      CONFIG,
      t0,
      genId,
    );

    const at60 = stopCurrentSession(state, CONFIG, t0 + 60_000);
    expect(at60.discardedShortFocus).toBe(false);
    expect(at60.record?.durationSeconds).toBe(60);

    const at185 = stopCurrentSession(state, CONFIG, t0 + 185_000);
    expect(at185.record?.durationSeconds).toBe(185);
  });

  it("records valid stopwatch sessions and ignores short ones", () => {
    const genId = makeIdFactory();
    const t0 = 1_700_000_000_000;
    let state = createInitialTimerState(CONFIG, { subjectId: "english" });
    state = switchMode(state, "stopwatch", CONFIG);
    state = startTimer(state, CONFIG, t0, genId);

    expect(getDisplaySeconds(state, CONFIG, t0 + 125_000)).toBe(125);

    const shortStop = stopCurrentSession(state, CONFIG, t0 + 30_000);
    expect(shortStop.record).toBeNull();
    expect(shortStop.discardedShortFocus).toBe(true);

    const validStop = stopCurrentSession(state, CONFIG, t0 + 125_000);
    expect(validStop.record?.sessionType).toBe("stopwatch");
    expect(validStop.record?.durationSeconds).toBe(125);
  });

  it("saves valid focus when skipping to break and never saves skipped breaks", () => {
    const genId = makeIdFactory();
    const t0 = 1_700_000_000_000;
    let state = startTimer(
      createInitialTimerState(CONFIG, { subjectId: "math" }),
      CONFIG,
      t0,
      genId,
    );

    const skipFocus = skipPomodoroPhase(state, CONFIG, t0 + 5 * 60_000);
    expect(skipFocus.record?.durationSeconds).toBe(300);
    expect(skipFocus.nextState.phase).toBe("short_break");

    state = startTimer(skipFocus.nextState, CONFIG, t0 + 5 * 60_000, genId);
    const skipBreak = skipPomodoroPhase(state, CONFIG, t0 + 7 * 60_000);
    expect(skipBreak.record).toBeNull();
    expect(skipBreak.nextState.phase).toBe("focus");
  });
});

describe("formatTabTitle", () => {
  it("formats idle, running, and paused tab titles", () => {
    const genId = makeIdFactory();
    const t0 = 1_700_000_000_000;
    const idle = createInitialTimerState(CONFIG, { subjectId: "math" });
    expect(formatTabTitle(idle, CONFIG, t0)).toBe("Foco — Diário de Foco");

    const running = startTimer(idle, CONFIG, t0, genId);
    expect(formatTabTitle(running, CONFIG, t0 + 60_000)).toBe(
      "24:00 • Foco — Diário de Foco",
    );

    const paused = pauseTimer(running, t0 + 60_000);
    expect(formatTabTitle(paused, CONFIG, t0 + 120_000)).toBe(
      "24:00 • Foco (Pausado) — Diário de Foco",
    );
  });
});
