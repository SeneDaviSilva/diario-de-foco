"use client";

import { listBooks } from "@/features/books/services/books-service";
import { listStudySessions } from "@/features/journal/services/journal-service";
import {
  listSubjectGroups,
  listSubjects,
} from "@/features/subjects/services/subjects-service";
import { listTasks } from "@/features/tasks/services/tasks-service";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  buildObsidianVaultSyncPlan,
  mergeFrontmatterPreservingBody,
} from "../domain/obsidian-sync-plan";

interface FsWritable {
  write(data: string): Promise<void>;
  close(): Promise<void>;
}

interface FsFileHandle {
  getFile(): Promise<File>;
  createWritable(): Promise<FsWritable>;
}

interface FsPermissionDescriptor {
  mode?: "read" | "readwrite";
}

interface FsDirectoryHandle {
  readonly name: string;
  getDirectoryHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<FsDirectoryHandle>;
  getFileHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<FsFileHandle>;
  queryPermission(
    descriptor?: FsPermissionDescriptor,
  ): Promise<PermissionState>;
  requestPermission(
    descriptor?: FsPermissionDescriptor,
  ): Promise<PermissionState>;
}

type WindowWithDirectoryPicker = Window & {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: "read" | "readwrite";
  }) => Promise<FsDirectoryHandle>;
};

const IDB_NAME = "diario-de-foco-obsidian-db";
const IDB_STORE = "handles";
const IDB_KEY = "vault-directory";
const VAULT_NAME_STORAGE_KEY = "diario-de-foco:obsidian-vault-name";
const DEFAULT_VAULT_NAME = "Estudos_Vault";
const CHANGE_EVENT = "diario-de-foco:obsidian-vault-change";

export type ObsidianSyncStatus =
  | "synced"
  | "not-connected"
  | "unsupported"
  | "needs-permission"
  | "not-configured"
  | "error";

export interface ObsidianSyncResult {
  status: ObsidianSyncStatus;
  written: number;
  skipped: number;
  summary?: {
    mocs: number;
    dailyLogs: number;
    errorCards: number;
    books: number;
  };
  message?: string;
}

function notifyChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
}

export function subscribeObsidianVaultChange(
  callback: () => void,
): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

export function isFileSystemAccessSupported(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return (
    typeof (window as WindowWithDirectoryPicker).showDirectoryPicker ===
    "function"
  );
}

export function getSavedVaultName(): string {
  if (typeof window === "undefined") {
    return DEFAULT_VAULT_NAME;
  }
  try {
    const saved = window.localStorage.getItem(VAULT_NAME_STORAGE_KEY);
    return saved?.trim() || DEFAULT_VAULT_NAME;
  } catch {
    return DEFAULT_VAULT_NAME;
  }
}

export function setSavedVaultName(name: string): string {
  const normalized = name.trim() || DEFAULT_VAULT_NAME;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(VAULT_NAME_STORAGE_KEY, normalized);
    } catch {
      // ignora erro de quota ou modo privado
    }
    notifyChange();
  }
  return normalized;
}

function openHandleDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Falha ao abrir IndexedDB."));
  });
}

async function saveHandle(handle: FsDirectoryHandle): Promise<void> {
  const db = await openHandleDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(handle, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("Falha ao salvar pasta do cofre."));
    });
  } finally {
    db.close();
  }
}

async function loadHandle(): Promise<FsDirectoryHandle | null> {
  if (typeof indexedDB === "undefined") {
    return null;
  }
  const db = await openHandleDb();
  try {
    return await new Promise<FsDirectoryHandle | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const request = tx.objectStore(IDB_STORE).get(IDB_KEY);
      request.onsuccess = () =>
        resolve((request.result as FsDirectoryHandle | undefined) ?? null);
      request.onerror = () =>
        reject(request.error ?? new Error("Falha ao ler pasta do cofre."));
    });
  } finally {
    db.close();
  }
}

async function clearHandle(): Promise<void> {
  if (typeof indexedDB === "undefined") {
    return;
  }
  const db = await openHandleDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("Falha ao desconectar cofre."));
    });
  } finally {
    db.close();
  }
}

export async function pickObsidianVaultDirectory(): Promise<string | null> {
  if (!isFileSystemAccessSupported()) {
    throw new Error(
      "Seu navegador não permite acesso direto a pastas locais.",
    );
  }

  const picker = (window as WindowWithDirectoryPicker).showDirectoryPicker!;
  const handle = await picker({
    id: "diario-de-foco-obsidian-vault",
    mode: "readwrite",
  });
  await saveHandle(handle);
  if (handle.name) {
    setSavedVaultName(handle.name);
  } else {
    notifyChange();
  }
  return handle.name;
}

export async function getConnectedVaultDirectoryName(): Promise<string | null> {
  if (!isFileSystemAccessSupported()) {
    return null;
  }
  try {
    const handle = await loadHandle();
    return handle?.name ?? null;
  } catch {
    return null;
  }
}

export async function disconnectObsidianVault(): Promise<void> {
  await clearHandle();
  notifyChange();
}

function splitRelativePath(relativePath: string): {
  folders: string[];
  fileName: string;
} {
  const parts = relativePath
    .replace(/\\/g, "/")
    .split("/")
    .filter((part) => part.length > 0);
  const fileName = parts.pop() ?? "";
  return { folders: parts, fileName };
}

async function ensureDirectory(
  root: FsDirectoryHandle,
  folderPath: string,
): Promise<FsDirectoryHandle> {
  const parts = folderPath
    .replace(/\\/g, "/")
    .split("/")
    .filter((part) => part.length > 0);
  let current = root;
  for (const part of parts) {
    current = await current.getDirectoryHandle(part, { create: true });
  }
  return current;
}

async function readTextFileIfExists(
  root: FsDirectoryHandle,
  relativePath: string,
): Promise<string | null> {
  const { folders, fileName } = splitRelativePath(relativePath);
  if (!fileName) {
    return null;
  }
  try {
    let current = root;
    for (const folder of folders) {
      current = await current.getDirectoryHandle(folder, { create: false });
    }
    const fileHandle = await current.getFileHandle(fileName, { create: false });
    const file = await fileHandle.getFile();
    return await file.text();
  } catch {
    return null;
  }
}

async function writeTextFile(
  root: FsDirectoryHandle,
  relativePath: string,
  content: string,
): Promise<void> {
  const { folders, fileName } = splitRelativePath(relativePath);
  let current = root;
  for (const folder of folders) {
    current = await current.getDirectoryHandle(folder, { create: true });
  }
  const fileHandle = await current.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(content);
  await writable.close();
}

export async function syncObsidianVaultFromSupabase(options: {
  interactive?: boolean;
} = {}): Promise<ObsidianSyncResult> {
  const interactive = options.interactive ?? false;

  if (!isFileSystemAccessSupported()) {
    return { status: "unsupported", written: 0, skipped: 0 };
  }

  if (!isSupabaseConfigured()) {
    return { status: "not-configured", written: 0, skipped: 0 };
  }

  try {
    const handle = await loadHandle();
    if (!handle) {
      return { status: "not-connected", written: 0, skipped: 0 };
    }

    let permission = await handle.queryPermission({ mode: "readwrite" });
    if (permission !== "granted" && interactive) {
      permission = await handle.requestPermission({ mode: "readwrite" });
    }
    if (permission !== "granted") {
      return { status: "needs-permission", written: 0, skipped: 0 };
    }

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        status: "error",
        written: 0,
        skipped: 0,
        message: "Faça login para sincronizar seu cofre do Obsidian.",
      };
    }

    const [subjects, groups, tasks, sessions, books] = await Promise.all([
      listSubjects(supabase),
      listSubjectGroups(supabase),
      listTasks(supabase),
      listStudySessions(supabase),
      listBooks(supabase).catch(() => []),
    ]);

    const plan = buildObsidianVaultSyncPlan({
      subjects,
      groups,
      tasks,
      sessions,
      books,
    });

    let written = 0;
    let skipped = 0;

    for (const op of plan.ops) {
      if (op.ensureFolders) {
        for (const folder of op.ensureFolders) {
          await ensureDirectory(handle, folder);
        }
      }

      const existing = await readTextFileIfExists(handle, op.path);

      if (op.mode === "create-only") {
        if (existing !== null) {
          skipped += 1;
          continue;
        }
        await writeTextFile(handle, op.path, op.content);
        written += 1;
        continue;
      }

      const nextContent =
        op.mode === "merge-frontmatter" && existing !== null
          ? mergeFrontmatterPreservingBody(
              existing,
              op.frontmatter ?? op.content,
            )
          : op.content;

      if (existing === nextContent) {
        skipped += 1;
        continue;
      }

      await writeTextFile(handle, op.path, nextContent);
      written += 1;
    }

    return {
      status: "synced",
      written,
      skipped,
      summary: plan.summary,
    };
  } catch (err) {
    console.error("[obsidian-sync]", err);
    return {
      status: "error",
      written: 0,
      skipped: 0,
      message:
        err instanceof Error
          ? err.message
          : "Não foi possível sincronizar o cofre do Obsidian.",
    };
  }
}
