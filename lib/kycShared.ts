// Phần của lib/kyc dùng được cả trong trình duyệt (không có mã hoá, không dùng node:crypto).
export type DocType = 'cccd' | 'driver_license' | 'passport';
export type Side = 'front' | 'back';
export const DOC_LABEL: Record<DocType, string> = { cccd: 'Căn cước công dân / căn cước', driver_license: 'Giấy phép lái xe', passport: 'Hộ chiếu' };
export const requiredSides = (t: DocType): Side[] => (t === 'passport' ? ['front'] : ['front', 'back']);
