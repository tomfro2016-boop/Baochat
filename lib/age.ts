// Tính tuổi, dùng chung cho máy chủ và trình duyệt.
/** Tuổi tròn tính đến ngày `today` (giờ Việt Nam). `birth` dạng YYYY-MM-DD. */
export function ageOn(birth: string, today: Date = new Date(Date.now() + 7 * 3600e3)): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birth);
  if (!m) return NaN;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const probe = new Date(Date.UTC(y, mo - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d) return NaN; // ngày không tồn tại
  let age = today.getUTCFullYear() - y;
  if (today.getUTCMonth() + 1 < mo || (today.getUTCMonth() + 1 === mo && today.getUTCDate() < d)) age--;
  return age;
}
