import type { FitTrackDB } from '../types/fittrack';

const DB_NAME = 'fittrack-offline-db';
const DB_VERSION = 1;
const STORE_STATE = 'state';
const STORE_QUEUE = 'syncQueue';

export interface SyncQueueItem {
  id: string;
  section: keyof FitTrackDB;
  data: unknown;
  timestamp: number;
}

function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_STATE)) {
        db.createObjectStore(STORE_STATE);
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function cacheStateOffline(state: FitTrackDB): Promise<void> {
  try {
    const db = await openIDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_STATE, 'readwrite');
      tx.objectStore(STORE_STATE).put(state, 'latest');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export async function readOfflineState(): Promise<FitTrackDB | null> {
  try {
    const db = await openIDB();
    const result = await new Promise<FitTrackDB | null>((resolve, reject) => {
      const tx = db.transaction(STORE_STATE, 'readonly');
      const req = tx.objectStore(STORE_STATE).get('latest');
      req.onsuccess = () => resolve((req.result as FitTrackDB) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function enqueueOfflineSync(section: keyof FitTrackDB, data: unknown): Promise<void> {
  try {
    const db = await openIDB();
    const item: SyncQueueItem = {
      id: `${section}-${Date.now()}`,
      section,
      data,
      timestamp: Date.now(),
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      tx.objectStore(STORE_QUEUE).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

export async function flushOfflineQueue(): Promise<number> {
  try {
    const db = await openIDB();
    const items = await new Promise<SyncQueueItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readonly');
      const req = tx.objectStore(STORE_QUEUE).getAll();
      req.onsuccess = () => resolve((req.result as SyncQueueItem[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    if (items.length === 0) {
      db.close();
      return 0;
    }
    // Keep only latest snapshot per section to prevent redundant replays
    const latestBySection = new Map<string, SyncQueueItem>();
    for (const item of items.sort((a, b) => a.timestamp - b.timestamp)) {
      latestBySection.set(item.section, item);
    }
    let synced = 0;
    for (const item of latestBySection.values()) {
      const res = await fetch(`/api/section/${item.section}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: item.data }),
      });
      if (res.ok) synced++;
    }
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      tx.objectStore(STORE_QUEUE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return synced;
  } catch {
    return 0;
  }
}
