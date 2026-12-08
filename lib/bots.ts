import { z } from 'zod';
import { ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { CATEGORY_IDS, PERSONA_IDS } from '@/lib/bot-meta';

export const botFields = z.object({
  name: z.string().trim().min(1).max(40),
  emoji: z.string().trim().min(1).max(8).default('🤖'),
  tagline: z.string().trim().max(80).default(''),
  intro: z.string().trim().max(600).default(''),
  personality: z.string().trim().max(1000).default(''),
  persona: z.enum(PERSONA_IDS),
  categories: z.array(z.enum(CATEGORY_IDS)).min(1, 'Hãy chọn ít nhất 1 phân loại').max(3, 'Tối đa 3 phân loại'),
  instructions: z.string().trim().max(4000).default(''),
  greeting: z.string().trim().max(300).default(''),
  starters: z.array(z.string().trim().min(1).max(80)).max(4).default([]),
  ui_mode: z.enum(['default', 'html']).default('default'),
  html: z.string().max(300_000).nullable().optional(),
  // undefined: giữ nguyên, null: xóa, chuỗi: ảnh mới (data URL đã thu nhỏ ở trình duyệt)
  cover: z.string().max(450_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, 'Ảnh bìa không hợp lệ').nullable().optional(),
  is_public: z.boolean().default(false),
});

export const COVER_RE = /^data:image\/(jpeg|png|webp);base64,/;

export function checkBot(b: { ui_mode?: string; html?: string | null; is_public?: boolean; tagline?: string }) {
  if (b.ui_mode === 'html' && (!b.html || b.html.trim().length < 20)) throw new ApiError(400, 'Hãy tải lên hoặc dán mã HTML giao diện');
  if (b.is_public && !b.tagline) throw new ApiError(400, 'Chatbot công khai cần có mô tả ngắn để người khác tìm thấy');
}

// Tự tạo hồ sơ tác giả (từ tên hiển thị) khi người dùng công khai chatbot lần đầu
export async function ensureAuthor(userId: string) {
  const ex = await q1<{ id: string }>('SELECT id FROM author_profiles WHERE user_id = $1', [userId]);
  if (ex) return ex.id;
  const u = await q1<{ display_name: string }>('SELECT display_name FROM users WHERE id = $1', [userId]);
  const name = (u?.display_name || 'Tác giả').slice(0, 30);
  const r = await q1<{ id: string }>('INSERT INTO author_profiles (user_id, pen_name) VALUES ($1,$2) ON CONFLICT (user_id) DO UPDATE SET pen_name = author_profiles.pen_name RETURNING id', [userId, name]);
  return r!.id;
}

// Báo lỗi dễ hiểu khi chưa chạy SQL tạo bảng
export async function dbGuard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    const c = (e as { code?: string }).code;
    if (c === '42P01' || c === '42703') throw new ApiError(503, 'Cơ sở dữ liệu chưa có bảng chatbot. Hãy chạy SQL Đợt 26 trong Supabase SQL Editor rồi thử lại.');
    throw e;
  }
}

export const LIST_COLS = `b.id, b.name, b.emoji, b.tagline, b.ui_mode, b.uses, b.is_public, b.created_at, b.owner_id, b.categories, b.persona, b.likes,
  (b.cover IS NOT NULL) AS has_cover, (extract(epoch FROM b.updated_at))::bigint AS ver,
  u.display_name AS owner_name, ap.id AS author_id, ap.pen_name AS author_name`;
export const LIST_JOIN = 'FROM bots b JOIN users u ON u.id = b.owner_id LEFT JOIN author_profiles ap ON ap.user_id = b.owner_id';

export function shapeList(rows: Record<string, any>[], userId: string): Record<string, any>[] {
  return rows.map((r) => ({ ...r, mine: r.owner_id === userId, owner_id: undefined, author_name: r.author_name || r.owner_name, owner_name: undefined }));
}
