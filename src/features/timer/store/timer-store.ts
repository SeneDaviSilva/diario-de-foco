import { createInitialTimerState } from "../domain/timer-engine";
import {
  loadTimerState,
  saveTimerState,
  TIMER_STORAGE_KEY,
} from "../domain/timer-storage";
import { DEFAULT_TIMER_CONFIG, type PersistedTimerState } from "../domain/types";

type Listener = () => void;

const SERVER_SNAPSHOT: PersistedTimerState = createInitialTimerState(
  DEFAULT_TIMER_CONFIG,
);

let clientSnapshot: PersistedTimerState | null = null;
const listeners = new Set<Listener>();
let storageListenerBound = false;

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

function ensureStorageListener() {
  if (storageListenerBound || typeof window === "undefined") {
    return;
  }
  storageListenerBound = true;

  window.addEventListener("storage", (event) => {
    if (event.key !== TIMER_STORAGE_KEY) {
      return;
    }
    clientSnapshot = loadTimerState(SERVER_SNAPSHOT);
    notify();
  });
}

export function getTimerSnapshot(): PersistedTimerState {
  if (typeof window === "undefined") {
    return SERVER_SNAPSHOT;
  }

  ensureStorageListener();

  if (clientSnapshot === null) {
    clientSnapshot = loadTimerState(SERVER_SNAPSHOT);
  }

  return clientSnapshot;
}

export function getTimerServerSnapshot(): PersistedTimerState {
  return SERVER_SNAPSHOT;
}

export function subscribeTimerStore(listener: Listener): () => void {
  ensureStorageListener();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function commitTimerState(
  updater:
    | PersistedTimerState
    | ((current: PersistedTimerState) => PersistedTimerState),
): PersistedTimerState {
  const current = getTimerSnapshot();
  const next = typeof updater === "function" ? updater(current) : updater;

  if (next === current) {
    return current;
  }

  clientSnapshot = next;
  saveTimerState(next);
  notify();
  return next;
}
