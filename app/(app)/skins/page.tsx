import { redirect } from 'next/navigation';

// Giao diện tổng thể đã chuyển vào Cài đặt.
export default function SkinsRedirect() {
  redirect('/settings');
}
