/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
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