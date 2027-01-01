import { playDefaultLuxuryChime } from './adminSound.js';

const DB_NAME = 'garba_admin_audio_db';
const STORE_NAME = 'sounds';
const SOUND_KEY = 'custom_alert';

function openAudioDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

export async function saveCustomAlertSound(file) {
  if (!file) return null;
  const buffer = await file.arrayBuffer();
  const record = {
    name: file.name || 'custom_alert.mp3',
    type: file.type || 'audio/mpeg',
    buffer,
  };

  try {
    const db = await openAudioDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record, SOUND_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Graceful fallback if IndexedDB is blocked
  }

  return record.name;
}

export async function getCustomAlertSound() {
  try {
    const db = await openAudioDB();
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(SOUND_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    db.close();

    if (!record || !record.buffer) return null;
    const blob = new Blob([record.buffer], { type: record.type || 'audio/mpeg' });
    return { name: record.name, type: record.type, blob };
  } catch {
    return null;
  }
}

export async function clearCustomAlertSound() {
  try {
    const db = await openAudioDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(SOUND_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage errors
  }
}

export async function playAdminAlertSound(audioCtx) {
  playDefaultLuxuryChime(audioCtx);
}
