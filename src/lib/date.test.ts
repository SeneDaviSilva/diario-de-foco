import { describe, expect, it } from "vitest";
import {
  getEndOfWeekSunday,
  getLocalDateKey,
  getStartOfWeekMonday,
  isSameLocalDay,
} from "./date";

describe("getLocalDateKey", () => {
  it("formats date in local timezone with padded month and day", () => {
    expect(getLocalDateKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(getLocalDateKey(new Date(2026, 11, 24, 0, 1))).toBe("2026-12-24");
  });
});

describe("getStartOfWeekMonday", () => {
  it("keeps Monday at the start of the day", () => {
    const monday = new Date(2026, 11, 21, 15, 30); // Segunda
    const result = getStartOfWeekMonday(monday);
    expect(getLocalDateKey(result)).toBe("2026-12-21");
    expect(result.getHours()).toBe(0);
    expect(result.getMinutes()).toBe(0);
  });

  it("returns the Monday of the same week for a Wednesday", () => {
    const wednesday = new Date(2026, 11, 23, 10, 0); // Quarta
    expect(getLocalDateKey(getStartOfWeekMonday(wednesday))).toBe("2026-12-21");
  });

  it("rolls Sunday back six days to the previous Monday", () => {
    const sunday = new Date(2026, 11, 27, 22, 0); // Domingo
    expect(getLocalDateKey(getStartOfWeekMonday(sunday))).toBe("2026-12-21");
  });

  it("handles month and year boundaries correctly", () => {
    const janFirst2027 = new Date(2027, 0, 1, 9, 0); // Sexta
    expect(getLocalDateKey(getStartOfWeekMonday(janFirst2027))).toBe("2026-12-28");
  });
});

describe("getEndOfWeekSunday", () => {
  it("returns Sunday at 23:59:59.999 local time", () => {
    const thursday = new Date(2026, 11, 24, 14, 0);
    const result = getEndOfWeekSunday(thursday);
    expect(getLocalDateKey(result)).toBe("2026-12-27");
    expect(result.getHours()).toBe(23);
    expect(result.getMinutes()).toBe(59);
    expect(result.getSeconds()).toBe(59);
    expect(result.getMilliseconds()).toBe(999);
  });
});

describe("isSameLocalDay", () => {
  it("compares only local year, month, and day", () => {
    expect(
      isSameLocalDay(
        new Date(2026, 11, 24, 0, 0),
        new Date(2026, 11, 24, 23, 59),
      ),
    ).toBe(true);
    expect(
      isSameLocalDay(
        new Date(2026, 11, 24, 23, 59),
        new Date(2026, 11, 25, 0, 0),
      ),
    ).toBe(false);
  });
});
