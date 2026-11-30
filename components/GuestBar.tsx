'use client';

import { useApp } from './Providers';

// Thanh trên cùng cho Khách + bảng chặn khi hết lượt dùng thử.
export default function GuestBar() {
  const { me, tr } = useApp();
  if (!me?.user.isGuest) return null;
  const left = me.tokens?.balance ?? 0;
  const out = left <= 0;
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-surface2 px-4 py-1.5 text-sm">
        <span>
          {tr('Bạn đang dùng với tư cách Khách', 'You are using Baochat as a Guest')} - {tr('Còn lại', 'Left')}: <b className="font-medium">{left.toLocaleString('vi-VN')}</b> token
        </span>
        <a href="/api/auth/google" className="ml-auto text-primary hover:underline">{tr('Đăng nhập Google để lưu vĩnh viễn', 'Sign in with Google to keep your chats')}</a>
      </div>
      {out && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl border border-line bg-surface p-6 text-center">
            <p className="text-lg font-medium">{tr('Bạn đã hết lượt dùng thử', 'Your free trial is over')}</p>
            <p className="mt-2 text-sm text-muted">{tr('Hãy đăng nhập bằng Google để tiếp tục. Các cuộc trò chuyện hiện tại sẽ được giữ lại trong tài khoản của bạn.', 'Sign in with Google to continue. Your current chats will be kept in your account.')}</p>
            <a href="/api/auth/google" className="btn btn-primary mt-4 w-full">{tr('Đăng nhập bằng Google', 'Sign in with Google')}</a>
          </div>
        </div>
      )}
    </>
  );
}
