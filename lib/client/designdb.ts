// Lưu thiết kế trên máy bằng IndexedDB (ảnh nằm ngay trong bản thiết kế). Không gửi lên máy chủ.
import type { Design } from '@/lib/design';

export type DesignMeta = { id: string; name: string; w: number; h: number; updatedAt: number; thumb?: string };
const DB = 'bc_design', S_D = 'designs', S_M = 'meta';

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(S_D, { keyPath: 'id' }); r.result.createObjectStore(S_M, { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
const done = (t: IDBTransaction) => new Promise<void>((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
const req = <T,>(r: IDBRequest<T>) => new Promise<T>((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export async function saveDesign(d: Design, thumb?: string) {
  const db = await open();
  const t = db.transaction([S_D, S_M], 'readwrite');
  const prev = thumb === undefined ? await req(t.objectStore(S_M).get(d.id) as IDBRequest<DesignMeta | undefined>) : undefined;
  t.objectStore(S_D).put(d);
  t.objectStore(S_M).put({ id: d.id, name: d.name, w: d.w, h: d.h, updatedAt: d.updatedAt, thumb: thumb ?? prev?.thumb } satisfies DesignMeta);
  await done(t);
  db.close();
}
export async function loadDesign(id: string): Promise<Design | null> {
  const db = await open();
  const r = await req(db.transaction(S_D).objectStore(S_D).get(id) as IDBRequest<Design | undefined>);
  db.close();
  return r ?? null;
}
export async function listDesigns(): Promise<DesignMeta[]> {
  const db = await open();
  const all = await req(db.transaction(S_M).objectStore(S_M).getAll() as IDBRequest<DesignMeta[]>);
  db.close();
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}
export async function deleteDesign(id: string) {
  const db = await open();
  const t = db.transaction([S_D, S_M], 'readwrite');
  t.objectStore(S_D).delete(id); t.objectStore(S_M).delete(id);
  await done(t);
  db.close();
}

/** Thương hiệu (màu, phông, logo) lưu trong localStorage, dùng chung cho mọi thiết kế. */
export type Brand = { colors: string[]; heading: string; body: string; logo?: string };
export const DEFAULT_BRAND: Brand = { colors: ['#C2562E', '#E0A030', '#26211B', '#F9F6F0', '#5E8F63'], heading: 'sans', body: 'sans' };
export function loadBrand(): Brand {
  try { return { ...DEFAULT_BRAND, ...JSON.parse(localStorage.getItem('bc_brand') || '{}') }; } catch { return DEFAULT_BRAND; }
}
export function saveBrand(b: Brand) { try { localStorage.setItem('bc_brand', JSON.stringify(b)); } catch { /* đầy bộ nhớ */ } }
