// Kho ảnh hoá đơn trên máy (IndexedDB). Ảnh không rời khỏi thiết bị.
const DB = 'bc_receipts', ST = 'img';
function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((res, rej) => {
    const rq = fn(db.transaction(ST, mode).objectStore(ST));
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}
export const putImg = (id: string, b: Blob) => run('readwrite', (s) => s.put(b, id));
export const getImg = (id: string) => run<Blob | undefined>('readonly', (s) => s.get(id));
export const delImg = (id: string) => run('readwrite', (s) => s.delete(id));

/** Thu nhỏ ảnh còn tối đa 900px, JPEG chất lượng 0.6 (~50-120 KB). */
export async function shrinkImage(file: File, max = 900): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Không xử lý được ảnh'))), 'image/jpeg', 0.6));
}
