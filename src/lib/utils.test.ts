import { describe, expect, it } from "vitest";
import { formatDuration, formatTimerClock } from "./utils";

describe("formatTimerClock", () => {
  it("formats zero and negative values as 00:00", () => {
    expect(formatTimerClock(0)).toBe("00:00");
    expect(formatTimerClock(-15)).toBe("00:00");
  });

  it("formats values under one hour as MM:SS", () => {
    expect(formatTimerClock(59)).toBe("00:59");
    expect(formatTimerClock(60)).toBe("01:00");
    expect(formatTimerClock(1500)).toBe("25:00");
    expect(formatTimerClock(3599)).toBe("59:59");
  });

  it("formats values of one hour or more as HH:MM:SS", () => {
    expect(formatTimerClock(3600)).toBe("01:00:00");
    expect(formatTimerClock(3661)).toBe("01:01:01");
  });

  it("floors fractional seconds", () => {
    expect(formatTimerClock(61.9)).toBe("01:01");
  });
});

describe("formatDuration", () => {
  it("formats minutes below one hour", () => {
    expect(formatDuration(0)).toBe("0 min");
    expect(formatDuration(-10)).toBe("0 min");
    expect(formatDuration(25)).toBe("25 min");
    expect(formatDuration(59)).toBe("59 min");
  });

  it("formats exact hours without trailing minutes", () => {
    expect(formatDuration(60)).toBe("1h");
    expect(formatDuration(120)).toBe("2h");
  });

  it("formats hours and remaining minutes", () => {
    expect(formatDuration(135)).toBe("2h 15min");
  });
});
