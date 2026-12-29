import type { AppState } from "@/domain/types";

export type StoreKind = "indexeddb" | "memory";

export interface ProjectStore {
  readonly kind: StoreKind;
  load(): Promise<AppState | null>;
  save(state: AppState): Promise<void>;
  clear(): Promise<void>;
}

const DB_NAME = "sourceguard";
const DB_VERSION = 1;
const STORE_NAME = "state";
const STATE_KEY = "app-state";

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB request failed"));
  });
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("This browser has no IndexedDB support."));
      return;
    }
    const open = indexedDB.open(DB_NAME, DB_VERSION);
    open.onupgradeneeded = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error ?? new Error("Could not open local storage."));
    open.onblocked = () => reject(new Error("Local storage is blocked by another tab."));
  });
}

export function createIndexedDbStore(): ProjectStore {
  let dbPromise: Promise<IDBDatabase> | null = null;
  const db = () => {
    if (!dbPromise) dbPromise = openDatabase();
    return dbPromise;
  };

  return {
    kind: "indexeddb",
    async load() {
      const database = await db();
      const tx = database.transaction(STORE_NAME, "readonly");
      const result = await request<AppState | undefined>(tx.objectStore(STORE_NAME).get(STATE_KEY));
      return result ?? null;
    },
    async save(state: AppState) {
      const database = await db();
      const tx = database.transaction(STORE_NAME, "readwrite");
      await request(tx.objectStore(STORE_NAME).put(state, STATE_KEY));
    },
    async clear() {
      const database = await db();
      const tx = database.transaction(STORE_NAME, "readwrite");
      await request(tx.objectStore(STORE_NAME).delete(STATE_KEY));
    },
  };
}

/** Used by tests and as a fallback when the browser refuses persistent storage. */
export function createMemoryStore(initial: AppState | null = null): ProjectStore {
  let state: AppState | null = initial;
  return {
    kind: "memory",
    async load() {
      return state;
    },
    async save(next: AppState) {
      state = next;
    },
    async clear() {
      state = null;
    },
  };
}
