import { authApiKey } from '@/lib/apikeys';
import { listAvailableModels } from '@/lib/ai/providers';
import { v1Error } from '@/lib/v1';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    await authApiKey(req);
    const ms = await listAvailableModels();
    return Response.json({ object: 'list', data: ms.map((m) => ({ id: m.id, object: 'model', owned_by: 'baochat', name: m.label, max_output_tokens: m.max_output })) });
  } catch (e) { return v1Error(e); }
}
