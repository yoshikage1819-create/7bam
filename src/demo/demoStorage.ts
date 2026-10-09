import type { DemoState } from './demoState';

// Device-local persistence for the demo. On web it uses IndexedDB so photos
// are not limited by the localStorage quota; elsewhere it keeps state in memory.
// Photo bytes are stored one record per photo, so saving a Doodle stroke does
// not rewrite every image.
const databaseName = '7bam-demo';
const storeName = 'kv';
const stateKey = 'state';
const photoKeyPrefix = 'photo:';

let memoryState: unknown;
const persistedPhotoIds = new Set<string>();

function openDatabase(): Promise<IDBDatabase> | undefined {
  if (typeof indexedDB === 'undefined') return undefined;
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(storeName);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Returns untrusted data; the caller must pass it through restoreDemoState.
export async function loadDemoState(): Promise<unknown> {
  const opening = openDatabase();
  if (!opening) return memoryState;
  const database = await opening;
  try {
    const store = database.transaction(storeName, 'readonly').objectStore(storeName);
    const state: unknown = await requestResult(store.get(stateKey));
    if (typeof state !== 'object' || state === null) return undefined;
    const photos: unknown = (state as { photos?: unknown }).photos;
    if (!Array.isArray(photos)) return state;

    const restoredPhotos = await Promise.all(
      photos.map(async (photo: unknown) => {
        const id =
          typeof photo === 'object' && photo !== null
            ? (photo as { id?: unknown }).id
            : undefined;
        if (typeof id !== 'string') return photo;
        const uri: unknown = await requestResult(store.get(photoKeyPrefix + id));
        if (typeof uri === 'string') persistedPhotoIds.add(id);
        return { ...(photo as object), uri };
      }),
    );
    return { ...state, photos: restoredPhotos };
  } finally {
    database.close();
  }
}

export async function saveDemoState(state: DemoState): Promise<void> {
  const opening = openDatabase();
  if (!opening) {
    memoryState = state;
    return;
  }
  const database = await opening;
  try {
    const currentIds = new Set(state.photos.map((photo) => photo.id));
    const addedPhotos = state.photos.filter(
      (photo) => !persistedPhotoIds.has(photo.id),
    );
    const removedIds = [...persistedPhotoIds].filter((id) => !currentIds.has(id));

    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      for (const photo of addedPhotos) {
        store.put(photo.uri, photoKeyPrefix + photo.id);
      }
      for (const id of removedIds) {
        store.delete(photoKeyPrefix + id);
      }
      store.put(
        {
          ...state,
          photos: state.photos.map(({ uri: _uri, ...photo }) => photo),
        },
        stateKey,
      );
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });

    for (const photo of addedPhotos) persistedPhotoIds.add(photo.id);
    for (const id of removedIds) persistedPhotoIds.delete(id);
  } finally {
    database.close();
  }
}
