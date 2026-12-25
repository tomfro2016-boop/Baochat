export type BadgeKind = 'maker' | 'business' | null | undefined;
export const BADGE_LABEL = { maker: 'Nhà sản xuất', business: 'Doanh nghiệp' } as const;

/** Huy hiệu tích vàng cho tài khoản đã được Baochat xác minh là nhà sản xuất hoặc doanh nghiệp. */
export default function VerifiedBadge({ kind, label = false, size = 15 }: { kind: BadgeKind; label?: boolean; size?: number }) {
  if (!kind) return null;
  const text = BADGE_LABEL[kind];
  return (
    <span className="inline-flex shrink-0 items-center gap-1 align-middle" title={`${text} đã được Baochat xác minh`}>
      <svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={`${text} đã xác minh`}>
        <path d="M12 1.8l2.4 1.7 2.9-.2 1.2 2.7 2.6 1.4-.4 2.9L22 12l-1.3 1.9.4 2.9-2.6 1.4-1.2 2.7-2.9-.2L12 22.2l-2.4-1.7-2.9.2-1.2-2.7-2.6-1.4.4-2.9L2 12l1.3-1.9-.4-2.9 2.6-1.4 1.2-2.7 2.9.2L12 1.8z" fill="#F5B301" />
        <path d="M7.8 12.3l3 3 5.6-6" fill="none" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label && <span className="rounded-full bg-[#F5B301]/15 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[#9A6B00]">{text}</span>}
    </span>
  );
}
