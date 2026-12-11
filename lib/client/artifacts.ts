// Artifact: sản phẩm (trang HTML / SVG) do AI tạo trong chat hoặc lấy từ Khám phá. Lưu cục bộ trên thiết bị này.
export type Ver = { at: number; code: string; note?: string };
export type Artifact = { id: string; title: string; lang: 'html' | 'svg'; code: string; at: number; pin?: boolean; vers?: Ver[] };
export const ARTIFACT_EVENT = 'bc-artifact-open';
export const ARTIFACT_STORE_EVENT = 'bc-artifact-store';
const KEY = 'bc_artifacts';
const MAX = 60;
const MAX_VERS = 8;

export function listArtifacts(): Artifact[] {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(a) ? (a as Artifact[]) : [];
  } catch { return []; }
}
export const getArtifact = (id: string) => listArtifacts().find((x) => x.id === id) || null;
function put(a: Artifact[]): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, MAX))); window.dispatchEvent(new Event(ARTIFACT_STORE_EVENT)); return true; } catch { return false; }
}
export function saveArtifact(x: { id?: string; title: string; lang: 'html' | 'svg'; code: string; note?: string }): Artifact | null {
  const all = listArtifacts();
  const id = x.id || Math.random().toString(36).slice(2, 10);
  const old = all.find((y) => y.id === id);
  let vers = old?.vers || [];
  if (old && old.code !== x.code) vers = [{ at: old.at, code: old.code, note: x.note }, ...vers].slice(0, MAX_VERS);
  const item: Artifact = { id, title: x.title.trim() || 'Artifact không tên', lang: x.lang, code: x.code, at: Date.now(), pin: old?.pin, vers };
  const next = [item, ...all.filter((y) => y.id !== id)];
  return put(next) ? item : null;
}
export function removeArtifact(id: string) { put(listArtifacts().filter((y) => y.id !== id)); }
export function togglePin(id: string) { put(listArtifacts().map((y) => (y.id === id ? { ...y, pin: !y.pin } : y))); }
export function duplicateArtifact(id: string): Artifact | null {
  const a = getArtifact(id);
  return a ? saveArtifact({ title: a.title + ' (bản sao)', lang: a.lang, code: a.code }) : null;
}
export function openArtifact(x: { id?: string; title: string; lang: 'html' | 'svg'; code: string }) {
  window.dispatchEvent(new CustomEvent(ARTIFACT_EVENT, { detail: x }));
}
export function toDoc(lang: 'html' | 'svg', code: string): string {
  if (lang === 'svg') return `<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#fff">${code}`;
  return code;
}
/** Chèn bộ bắt lỗi để khung xem báo lỗi JavaScript về bảng điều khiển. */
export function withProbe(doc: string): string {
  const probe = `<script>(function(){function s(t,m){try{parent.postMessage({bcArt:t,m:String(m).slice(0,300)},'*')}catch(e){}}window.addEventListener('error',function(e){s('err',e.message+(e.lineno?' (dòng '+e.lineno+')':''))});window.addEventListener('unhandledrejection',function(e){s('err',e.reason)});var l=console.log,r=console.error;console.log=function(){s('log',[].join.call(arguments,' '));l.apply(console,arguments)};console.error=function(){s('err',[].join.call(arguments,' '));r.apply(console,arguments)}})()<\/script>`;
  return /<head[^>]*>/i.test(doc) ? doc.replace(/<head[^>]*>/i, (m) => m + probe) : probe + doc;
}
export function download(name: string, text: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
export function openInTab(doc: string) {
  const u = URL.createObjectURL(new Blob([doc], { type: 'text/html;charset=utf-8' }));
  window.open(u, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
export async function importFile(f: File): Promise<Artifact | null> {
  const text = await f.text();
  const svg = /\.svg$/i.test(f.name) || /^\s*<svg/i.test(text);
  return saveArtifact({ title: f.name.replace(/\.[^.]+$/, ''), lang: svg ? 'svg' : 'html', code: text });
}
