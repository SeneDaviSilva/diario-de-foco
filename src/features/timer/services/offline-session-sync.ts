import type { StudySession } from "@/types/database";
import {
  enqueuePendingSession,
  loadPendingSessions,
  removePendingSession,
} from "../domain/timer-storage";
import type { CompletedFocusRecord } from "../domain/types";

export interface SessionAuthClient {
  auth: {
    getSession: () => Promise<{
      data: {
        session: {
          user: {
            id: string;
          };
        } | null;
      };
    }>;
  };
}

export type PersistFocusResult =
  | { status: "saved"; saved: StudySession }
  | { status: "queued-offline"; message: string }
  | { status: "no-session"; message: string }
  | { status: "queued-error"; error: unknown };

export interface FlushPendingResult {
  flushedCount: number;
  remainingCount: number;
}

export const OFFLINE_QUEUED_MESSAGE =
  "Sem internet — sessão guardada neste dispositivo para reenvio automático ao reconectar.";
export const SESSION_EXPIRED_MESSAGE =
  "Sessão expirada. Faça login novamente para salvar seu foco.";

function getDefaultIsOnline(): boolean {
  if (typeof navigator === "undefined") {
    return true;
  }
  return navigator.onLine !== false;
}

export async function persistFocusSessionWithOfflineQueue<
  TClient extends SessionAuthClient,
>({
  supabase,
  record,
  recordSession,
  isOnline = getDefaultIsOnline(),
  storage = typeof window !== "undefined" ? window.localStorage : null,
}: {
  supabase: TClient;
  record: CompletedFocusRecord;
  recordSession: (
    client: TClient,
    userId: string,
    record: CompletedFocusRecord,
  ) => Promise<StudySession>;
  isOnline?: boolean;
  storage?: Storage | null;
}): Promise<PersistFocusResult> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const userId = session?.user?.id ?? null;
  if (!userId) {
    return { status: "no-session", message: SESSION_EXPIRED_MESSAGE };
  }

  if (!isOnline) {
    enqueuePendingSession({ ...record, userId }, storage);
    return { status: "queued-offline", message: OFFLINE_QUEUED_MESSAGE };
  }

  try {
    const saved = await recordSession(supabase, userId, record);
    removePendingSession(record.clientId, storage);
    return { status: "saved", saved };
  } catch (error) {
    enqueuePendingSession({ ...record, userId }, storage);
    return { status: "queued-error", error };
  }
}

export async function flushPendingFocusSessions<
  TClient extends SessionAuthClient,
>({
  supabase,
  recordSession,
  isOnline = getDefaultIsOnline(),
  storage = typeof window !== "undefined" ? window.localStorage : null,
}: {
  supabase: TClient;
  recordSession: (
    client: TClient,
    userId: string,
    record: CompletedFocusRecord,
  ) => Promise<StudySession>;
  isOnline?: boolean;
  storage?: Storage | null;
}): Promise<FlushPendingResult> {
  if (!isOnline) {
    return { flushedCount: 0, remainingCount: 0 };
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const userId = session?.user?.id ?? null;
  if (!userId) {
    return { flushedCount: 0, remainingCount: 0 };
  }

  const pending = loadPendingSessions(userId, storage);
  if (pending.length === 0) {
    return { flushedCount: 0, remainingCount: 0 };
  }

  let flushedCount = 0;

  for (const item of pending) {
    try {
      await recordSession(supabase, userId, item);
      removePendingSession(item.clientId, storage);
      flushedCount += 1;
    } catch {
      // Mantém na fila para a próxima tentativa
    }
  }

  return {
    flushedCount,
    remainingCount: pending.length - flushedCount,
  };
}

export function registerOnlineFlushListener(
  onOnline: () => void,
  target: EventTarget | null = typeof window !== "undefined" ? window : null,
): () => void {
  if (!target) {
    return () => {};
  }

  const handler = () => {
    onOnline();
  };

  target.addEventListener("online", handler);
  return () => {
    target.removeEventListener("online", handler);
  };
}
