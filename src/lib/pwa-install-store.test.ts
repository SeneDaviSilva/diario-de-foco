import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  bindGlobalInstallListeners,
  clearInstallPrompt,
  getInstallPromptServerSnapshot,
  getInstallPromptSnapshot,
  subscribeInstallPrompt,
  type BeforeInstallPromptEvent,
} from "./pwa-install-store";

describe("pwa-install-store", () => {
  beforeEach(() => {
    clearInstallPrompt();
    bindGlobalInstallListeners();
  });

  it("captures beforeinstallprompt globally and notifies subscribers", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeInstallPrompt(listener);

    const fakeEvent = new Event("beforeinstallprompt", {
      cancelable: true,
    }) as BeforeInstallPromptEvent;
    fakeEvent.prompt = vi.fn().mockResolvedValue(undefined);
    fakeEvent.userChoice = Promise.resolve({ outcome: "accepted" });

    window.dispatchEvent(fakeEvent);

    expect(fakeEvent.defaultPrevented).toBe(true);
    expect(getInstallPromptSnapshot()).toBe(fakeEvent);
    expect(getInstallPromptServerSnapshot()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
  });

  it("clears the stored prompt on clearInstallPrompt and appinstalled", () => {
    const fakeEvent = new Event("beforeinstallprompt", {
      cancelable: true,
    }) as BeforeInstallPromptEvent;
    fakeEvent.prompt = vi.fn().mockResolvedValue(undefined);
    fakeEvent.userChoice = Promise.resolve({ outcome: "accepted" });

    window.dispatchEvent(fakeEvent);
    expect(getInstallPromptSnapshot()).toBe(fakeEvent);

    window.dispatchEvent(new Event("appinstalled"));
    expect(getInstallPromptSnapshot()).toBeNull();

    window.dispatchEvent(fakeEvent);
    expect(getInstallPromptSnapshot()).toBe(fakeEvent);
    clearInstallPrompt();
    expect(getInstallPromptSnapshot()).toBeNull();
  });
});
