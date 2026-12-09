/**
 * Armazenamento local mínimo em IndexedDB (nunca localStorage, nunca tokens).
 * - "ops": operações pendentes de sincronização (uma por hábito/dia — a mais recente substitui a anterior).
 * - "failed": operações rejeitadas pelo servidor, guardadas para o utilizador decidir.
 * - "snapshot": cópia reduzida dos hábitos de hoje para consulta offline (sem diário nem notas).
 */
const DB_NAME = "habitpro";
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("ops")) db.createObjectStore("ops", { keyPath: "key" }).createIndex("userId", "userId");
      if (!db.objectStoreNames.contains("failed")) db.createObjectStore("failed", { keyPath: "opId" }).createIndex("userId", "userId");
      if (!db.objectStoreNames.contains("snapshot")) db.createObjectStore("snapshot", { keyPath: "userId" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

/** Apenas para testes: fecha a ligação e apaga a base local. */
export async function _resetDbForTests(): Promise<void> {
  if (dbPromise) (await dbPromise).close();
  dbPromise = null;
  await new Promise<void>((resolve, reject) => {
    const r = indexedDB.deleteDatabase(DB_NAME);
    r.onsuccess = () => resolve();
    r.onerror = () => reject(r.error);
  });
}

export async function tx<T>(
  stores: string[],
  mode: IDBTransactionMode,
  fn: (t: IDBTransaction) => T | Promise<T>,
): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(stores, mode);
    let result: T;
    Promise.resolve(fn(t)).then((r) => (result = r), reject);
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
