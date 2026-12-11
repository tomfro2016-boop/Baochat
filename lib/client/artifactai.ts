import { api } from './api';
import { buildPreviewHtml } from './util';

// Nhờ AI tạo hoặc sửa một trang HTML. Dùng chung đường tạo website của Studio (có tính token như Studio).
export async function aiArtifact(prompt: string, base?: { title: string; code: string }): Promise<{ title: string; code: string }> {
  let text = prompt.trim();
  if (base) {
    if (base.code.length > 6000) throw new Error('Mã quá dài để nhờ AI sửa trực tiếp (giới hạn khoảng 6.000 ký tự). Hãy sửa tay hoặc chia nhỏ.');
    text = `Sửa trang HTML một file sau theo yêu cầu, giữ nguyên phần không được nhắc tới. Yêu cầu: ${text}\n\nMã hiện tại:\n${base.code}`;
  }
  const r = await api<{ item: { title: string; payload: { files: { path: string; content: string }[] } } }>('/api/studio/generate', { body: { kind: 'website', prompt: text, framework: 'html' } });
  const files = r.item.payload?.files || [];
  if (!files.length) throw new Error('AI chưa trả về trang nào, hãy thử mô tả lại.');
  return { title: r.item.title || base?.title || 'Trang AI', code: buildPreviewHtml(files) };
}
