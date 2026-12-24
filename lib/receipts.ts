import { getActiveUser } from "@/lib/data/store";

// Фото чеков лежат в IndexedDB: в localStorage для них мало места
const STORE = "receipts";

function run<T>(mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("hisob-receipts", 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => {
        db.close();
        resolve(request.result);
      };
      tx.onerror = tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}

const key = (txId: string) => `${getActiveUser()}:${txId}`;

export const getReceipt = (txId: string) =>
  run<Blob | undefined>("readonly", (s) => s.get(key(txId)));
export const removeReceipt = (txId: string) => run("readwrite", (s) => s.delete(key(txId)));

/** Уменьшает фото до 1280 px, чтобы не занимать лишнее место */
export async function saveReceipt(txId: string, file: File): Promise<void> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.8));
  if (!blob) throw new Error("Не удалось обработать фото");
  await run("readwrite", (s) => s.put(blob, key(txId)));
}