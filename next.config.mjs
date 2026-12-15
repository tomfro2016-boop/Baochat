/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Mã bản dựng (commit trên Vercel) để app biết khi web có bản mới
  env: { NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA || 'dev' },
  poweredByHeader: false,
  serverExternalPackages: ['pg', 'pdfkit', 'exceljs', 'pptxgenjs', 'docx', 'nodemailer', 'mammoth', 'bcryptjs'],
  outputFileTracingIncludes: {
    '/api/studio/**': ['./assets/fonts/**'],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '12mb'
    },
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // ĐÃ XÓA dòng X-Frame-Options: DENY ở đây, vì nó chặn Extension
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self' chrome-extension://*" },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
        ],
      },
    ];
  },
};

export default nextConfig;