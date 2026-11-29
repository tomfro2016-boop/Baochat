// Tùy chọn lưu trên thiết bị này (localStorage), an toàn khi chạy phía máy chủ.
export type VoicePrefs = { voice: 'female' | 'male'; speed: 'slow' | 'normal' | 'fast' };
const get = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const set = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {}
};

export function getVoicePrefs(): VoicePrefs {
  const v = get('bc_voice');
  const s = get('bc_speed');
  return { voice: v === 'male' ? 'male' : 'female', speed: s === 'slow' || s === 'fast' ? s : 'normal' };
}
export function setVoicePrefs(p: VoicePrefs) {
  set('bc_voice', p.voice);
  set('bc_speed', p.speed);
}
export const SPEED_RATE: Record<VoicePrefs['speed'], number> = { slow: 0.75, normal: 0.95, fast: 1.25 };

export const APPNAME_EVENT = 'bc-appname';
export const getAppName = () => (get('bc_appname') || '').trim().slice(0, 24) || 'Baochat';
export function setAppName(n: string) {
  set('bc_appname', n.trim().slice(0, 24));
  window.dispatchEvent(new Event(APPNAME_EVENT));
}

export type SavedPrompt = { id: string; title: string; text: string };
export function loadPrompts(): SavedPrompt[] {
  try {
    const a = JSON.parse(get('bc_prompts') || '[]');
    return Array.isArray(a) ? a.filter((x) => x && typeof x.text === 'string').slice(0, 50) : [];
  } catch {
    return [];
  }
}
export const savePrompts = (l: SavedPrompt[]) => set('bc_prompts', JSON.stringify(l.slice(0, 50)));
