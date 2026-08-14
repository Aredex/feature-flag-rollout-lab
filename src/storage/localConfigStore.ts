import type { FeatureFlag } from '../domain/types';

/**
 * Minimal IndexedDB wrapper for the ONE opt-in local persistence feature: remembering the
 * visitor's last edited flag configuration in their own browser. Nothing is ever sent to a
 * server. Storage only happens after the visitor explicitly opts in (see the "Guardar en este
 * navegador" toggle in the UI); there is always a visible "Eliminar datos locales" action.
 */

const DB_NAME = 'feature-flag-rollout-lab';
const DB_VERSION = 1;
const STORE_NAME = 'flag-config';
const RECORD_KEY = 'last-flag';

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('No se pudo abrir el almacenamiento local.'));
  });
}

export async function saveLocalFlagConfig(flag: FeatureFlag): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(flag, RECORD_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('No se pudo guardar la configuración local.'));
  });
  db.close();
}

export async function loadLocalFlagConfig(): Promise<FeatureFlag | null> {
  if (!isIndexedDbAvailable()) return null;
  const db = await openDb();
  const result = await new Promise<FeatureFlag | null>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).get(RECORD_KEY);
    request.onsuccess = () => resolve((request.result as FeatureFlag | undefined) ?? null);
    request.onerror = () =>
      reject(request.error ?? new Error('No se pudo leer la configuración local.'));
  });
  db.close();
  return result;
}

/** "Eliminar datos locales" — always visible, always available, no confirmation dance beyond
 * the button itself. Deletes the whole database so nothing lingers. */
export async function deleteLocalData(): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () =>
      reject(request.error ?? new Error('No se pudo eliminar el almacenamiento local.'));
    request.onblocked = () => resolve();
  });
}
