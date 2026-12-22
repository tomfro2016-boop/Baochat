// Thư viện ảnh AI trên máy (IndexedDB). Ảnh không lưu trên máy chủ.
export type ImgMeta = { id: string; prompt: string; aspect: string; createdAt: number; mime: string };
const DB = 'bc_images', S_M = 'meta', S_B = 'blob';

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(S_M, { keyPath: 'id' }); r.result.createObjectStore(S_B); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
const done = (t: IDBTransaction) => new Promise<void>((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
const req = <T,>(r: IDBRequest<T>) => new Promise<T>((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const b64ToBlob = (b64: string, mime: string) => {
  const bin = atob(b64), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Blob([u], { type: mime });
};
export const blobToDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(b); });

export async function saveImg(meta: ImgMeta, blob: Blob) {
  const db = await open();
  const t = db.transaction([S_M, S_B], 'readwrite');
  t.objectStore(S_M).put(meta); t.objectStore(S_B).put(blob, meta.id);
  await done(t); db.close();
}
export async function listImgs(): Promise<ImgMeta[]> {
  const db = await open();
  const all = await req(db.transaction(S_M).objectStore(S_M).getAll() as IDBRequest<ImgMeta[]>);
  db.close();
  return all.sort((a, b) => b.createdAt - a.createdAt);
}
export async function getImgBlob(id: string): Promise<Blob | undefined> {
  const db = await open();
  const b = await req(db.transaction(S_B).objectStore(S_B).get(id) as IDBRequest<Blob | undefined>);
  db.close();
  return b;
}
export async function deleteImg(id: string) {
  const db = await open();
  const t = db.transaction([S_M, S_B], 'readwrite');
  t.objectStore(S_M).delete(id); t.objectStore(S_B).delete(id);
  await done(t); db.close();
}
