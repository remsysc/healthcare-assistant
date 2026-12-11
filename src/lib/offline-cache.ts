import { openDB, type DBSchema } from "idb";

export interface CitizenOfflineSnapshot {
  userId: string;
  updatedAt: string;
  schedule?: unknown;
  prescriptions?: unknown;
}

interface OfflineDbSchema extends DBSchema {
  citizenSnapshots: {
    key: string;
    value: CitizenOfflineSnapshot;
  };
}

const DB_NAME = "healthcare-assistant-offline";
const DB_VERSION = 1;
const STORE_NAME = "citizenSnapshots";

async function getOfflineDb() {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return null;
  }

  return openDB<OfflineDbSchema>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "userId" });
      }
    },
  });
}

export async function saveCitizenOfflineSnapshot(
  userId: string,
  patch: { schedule?: unknown; prescriptions?: unknown }
): Promise<void> {
  const db = await getOfflineDb();
  if (!db) {
    return;
  }

  const existing = await db.get(STORE_NAME, userId);
  await db.put(STORE_NAME, {
    userId,
    updatedAt: new Date().toISOString(),
    schedule: patch.schedule !== undefined ? patch.schedule : existing?.schedule,
    prescriptions:
      patch.prescriptions !== undefined
        ? patch.prescriptions
        : existing?.prescriptions,
  });
}

export async function readCitizenOfflineSnapshot(
  userId: string
): Promise<CitizenOfflineSnapshot | null> {
  const db = await getOfflineDb();
  if (!db) {
    return null;
  }
  const snapshot = await db.get(STORE_NAME, userId);
  return snapshot ?? null;
}

export async function clearAllOfflineSnapshots(): Promise<void> {
  const db = await getOfflineDb();
  if (!db) {
    return;
  }
  await db.clear(STORE_NAME);
}
