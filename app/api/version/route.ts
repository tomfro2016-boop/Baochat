import { NextResponse } from 'next/server';

// Trả về mã bản dựng hiện hành. Trình duyệt / app so sánh với mã đã đóng trong mã đang chạy để biết web có bản mới.
export const dynamic = 'force-dynamic';

export function GET() {
  return NextResponse.json({ v: process.env.NEXT_PUBLIC_BUILD_ID || 'dev' }, { headers: { 'Cache-Control': 'no-store' } });
}
