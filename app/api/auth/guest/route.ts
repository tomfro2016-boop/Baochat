import { handler, json, clientIp } from '@/lib/http';
import { rateLimit } from '@/lib/ratelimit';
import { createGuest } from '@/lib/guest';
import { createSession, getSessionUserRow } from '@/lib/session';

export const POST = handler(async (req) => {
  const ip = clientIp(req);
  await rateLimit(`guest:${ip}`, 10, 3600);
  const cur = await getSessionUserRow();
  if (cur) return json({ ok: true, existing: true });
  const u = await createGuest(ip);
  await createSession(u.id, req);
  return json({ ok: true });
});
