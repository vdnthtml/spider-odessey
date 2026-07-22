import type { MediaAsset } from './types'

const DB_NAME = 'linkedin-1m-sprint-media'
const STORE_NAME = 'assets'

const openDb = () => new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open(DB_NAME, 1)
  request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME)
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})

const transaction = async <T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) => {
  const db = await openDb()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode)
    const request = action(tx.objectStore(STORE_NAME))
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    tx.oncomplete = () => db.close()
  })
}

export const putMediaBlob = (id: string, file: Blob) => transaction('readwrite', (store) => store.put(file, id))
export const getMediaBlob = (id: string) => transaction<Blob | undefined>('readonly', (store) => store.get(id))
export const deleteMediaBlob = (id: string) => transaction('readwrite', (store) => store.delete(id))

export const mediaKind = (mimeType: string): MediaAsset['kind'] => mimeType.startsWith('image/') ? 'image' : mimeType.startsWith('video/') ? 'video' : mimeType === 'application/pdf' ? 'document' : 'other'
