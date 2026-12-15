import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, JetBrains_Mono, Source_Serif_4 } from 'next/font/google';
import 'highlight.js/styles/github-dark.css';
import './globals.css';
import Providers from '@/components/Providers';
import Splash from '@/components/Splash';
import UpdateWatcher from '@/components/UpdateWatcher';

const sans = Be_Vietnam_Pro({ subsets: ['latin', 'vietnamese'], weight: ['300', '400', '500', '600', '700'], variable: '--font-sans', display: 'swap' });
const serif = Source_Serif_4({ subsets: ['latin', 'vietnamese'], weight: ['400', '500', '600'], variable: '--font-serif', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin', 'vietnamese'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  title: 'Baochat',
  description: 'Baochat: trợ lý AI đa năng — trò chuyện, tìm kiếm Internet, tạo website, tài liệu, slide và bảng tính.',
  icons: { icon: '/icon.png', apple: '/pwa-192.png' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#F9F6F0',
};

// Áp dụng theme trước khi React hydrate để tránh nháy màu.
const themeScript = `try{var t=localStorage.getItem('bc_theme');if(t){document.documentElement.dataset.theme=t}var u=JSON.parse(localStorage.getItem('bc_ui')||'{}');var d=document.documentElement.dataset;['density','width','size','motion'].forEach(function(k){if(u[k])d[k]=u[k]})}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" data-theme="light" className={`${sans.variable} ${serif.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <Providers>
          <Splash />
          <UpdateWatcher />
          {children}
        </Providers>
      </body>
    </html>
  );
}
