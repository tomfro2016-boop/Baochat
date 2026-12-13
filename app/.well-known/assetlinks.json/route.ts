import { NextResponse } from 'next/server';

// Digital Asset Links cho ứng dụng Android (TWA).
// Cấu hình bằng biến môi trường trên server:
//   ANDROID_PACKAGE_NAME=com.ten_cua_ban.baochat
//   ANDROID_SHA256_FINGERPRINTS=AA:BB:...,CC:DD:...   (nhiều dấu vân tay thì cách nhau bằng dấu phẩy)
export const dynamic = 'force-dynamic';

export function GET() {
  const pkg = (process.env.ANDROID_PACKAGE_NAME || '').trim();
  const fps = (process.env.ANDROID_SHA256_FINGERPRINTS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const body =
    pkg && fps.length
      ? [
          {
            relation: ['delegate_permission/common.handle_all_urls'],
            target: { namespace: 'android_app', package_name: pkg, sha256_cert_fingerprints: fps },
          },
        ]
      : [];
  return NextResponse.json(body, { headers: { 'Cache-Control': 'public, max-age=300' } });
}
