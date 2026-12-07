/* AgroCalc IndexedDB Persistence Layer (agrocalc_db) with one-time localStorage migration */
(function (global) {
  const DB_NAME = 'agrocalc_db';
  const DB_VERSION = 1;
  const STORES = ['history', 'farm', 'rates', 'meta'];
  let dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          STORES.forEach((s) => {
            if (!db.objectStoreNames.contains(s)) db.createObjectStore(s);
          });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return dbPromise;
  }

  async function get(store, key) {
    const db = await openDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(store, 'readonly');
        const req = tx.objectStore(store).get(key);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async function set(store, key, value) {
    const db = await openDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).put(value, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  async function migrateFromLocalStorage() {
    try {
      if (typeof localStorage === 'undefined') return;
      const done = await get('meta', 'ls_migrated_v1');
      if (done) return;
      const mappings = [
        ['history', 'omni_history'],
        ['history', 'omni_favs'],
        ['farm', 'agro_farm_records_v1'],
        ['farm', 'agrocalc_saved_comparisons_v1'],
        ['rates', 'agrocalc_bullion_latest_v1'],
        ['rates', 'agrocalc_live_rates_cache_v1']
      ];
      for (const [store, lsKey] of mappings) {
        const raw = localStorage.getItem(lsKey);
        if (raw) {
          try { await set(store, lsKey, JSON.parse(raw)); } catch { await set(store, lsKey, raw); }
        }
      }
      await set('meta', 'ls_migrated_v1', new Date().toISOString());
    } catch {}
  }

  global.AgroDB = { get, set, openDb, migrateFromLocalStorage };
  if (typeof window !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', migrateFromLocalStorage);
    else migrateFromLocalStorage();
  }
})(typeof window !== 'undefined' ? window : globalThis);
