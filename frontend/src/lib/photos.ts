// Photos people add to their reviews. They stay on this device, in IndexedDB:
// there's no server, so nobody else can see them and there's nothing to spam.
import { useEffect, useState } from "react";

const DB = "glutenscout-photos";
const STORE = "photos";
// Photos just saved are kept here too, so a new review shows its photo at once
// instead of waiting for the database write.
const cache = new Map<number, Blob>();

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = action(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Storage can be blocked (private windows, some browsers), so every call fails
// quietly: the review still posts, it just won't keep its photo after a reload.
export async function savePhoto(id: number, photo: Blob) {
  cache.set(id, photo);
  try { await run("readwrite", (s) => s.put(photo, id)); } catch { /* kept for this visit only */ }
}
export async function getPhoto(id: number): Promise<Blob | undefined> {
  if (cache.has(id)) return cache.get(id);
  try { return await run<Blob | undefined>("readonly", (s) => s.get(id)); } catch { return undefined; }
}
export async function deletePhoto(id: number) {
  cache.delete(id);
  try { await run("readwrite", (s) => s.delete(id)); } catch { /* nothing to remove */ }
}
export async function clearPhotos() {
  cache.clear();
  try { await run("readwrite", (s) => s.clear()); } catch { /* nothing to remove */ }
}

// Shrinks a phone photo before it's stored. Drawing it onto a canvas and saving
// a new JPEG also drops the file's hidden details, like where it was taken.
export async function resizePhoto(file: File, maxSide = 1200, quality = 0.8): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("not an image");
  const image = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("couldn't save"))), "image/jpeg", quality));
}

// A temporary address for a stored photo, released when it's no longer shown.
export function usePhotoUrl(id: number | undefined): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (id === undefined) return;
    let current: string | undefined;
    let live = true;
    getPhoto(id).then((blob) => {
      if (!live || !blob) return;
      current = URL.createObjectURL(blob);
      setUrl(current);
    });
    return () => {
      live = false;
      if (current) URL.revokeObjectURL(current);
      setUrl(undefined);
    };
  }, [id]);
  return url;
}
