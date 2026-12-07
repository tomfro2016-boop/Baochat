import { z } from 'zod';
import { ApiError } from '@/lib/http';

export const botFields = z.object({
  name: z.string().trim().min(1).max(40),
  emoji: z.string().trim().min(1).max(8).default('🤖'),
  tagline: z.string().trim().max(80).default(''),
  intro: z.string().trim().max(600).default(''),
  personality: z.string().trim().max(1000).default(''),
  instructions: z.string().trim().max(4000).default(''),
  greeting: z.string().trim().max(300).default(''),
  starters: z.array(z.string().trim().min(1).max(80)).max(4).default([]),
  ui_mode: z.enum(['default', 'html']).default('default'),
  html: z.string().max(300_000).nullable().optional(),
  is_public: z.boolean().default(false),
});

export function checkBot(b: { ui_mode?: string; html?: string | null; is_public?: boolean; tagline?: string }) {
  if (b.ui_mode === 'html' && (!b.html || b.html.trim().length < 20)) throw new ApiError(400, 'Hãy tải lên hoặc dán mã HTML giao diện');
  if (b.is_public && !b.tagline) throw new ApiError(400, 'Chatbot công khai cần có mô tả ngắn để người khác tìm thấy');
}

