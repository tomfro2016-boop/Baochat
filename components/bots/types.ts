export type BotItem = {
  id: string; name: string; emoji: string; tagline: string; ui_mode: 'default' | 'html'; uses: number; likes: number; is_public: boolean;
  created_at: string; categories: string[]; persona: string; has_cover: boolean; ver: number | string; author_id: string | null; author_name: string; mine: boolean; score?: number;
};
export type AuthorItem = { id: string; name: string; bio: string; bots: number; uses: number; likes: number };

export function hueOf(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
}
