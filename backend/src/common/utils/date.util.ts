/**
 * Toàn bộ hệ thống dùng múi giờ Asia/Ho_Chi_Minh (UTC+7, không có DST).
 * - Trường DATE (kỳ KPI, ngày tính doanh thu) lưu ở dạng "calendar date" (UTC midnight)
 * - Trường timestamp (paidAt, createdAt...) lưu timestamptz
 * - Ranh giới kỳ được đổi sang khoảng UTC để so sánh chính xác, bao gồm cả ngày kết thúc.
 */
export const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';
const VN_OFFSET = '+07:00';

/** '2026-01-10' -> Date (UTC midnight) để ghi vào cột @db.Date */
export function parseDateOnly(value: string): Date {
  return new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
}

/** Date/ISO -> 'YYYY-MM-DD' (dùng cho cột @db.Date) */
export function formatDateOnly(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (typeof value === 'string') return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

/** 00:00:00.000 ngày `date` theo giờ Việt Nam, trả về Date UTC tương ứng */
export function startOfDayVN(date: string): Date {
  return new Date(`${date.slice(0, 10)}T00:00:00.000${VN_OFFSET}`);
}

/** 00:00:00.000 của ngày kế tiếp theo giờ Việt Nam (dùng cho điều kiện `<`) */
export function endExclusiveVN(date: string): Date {
  const d = parseDateOnly(date);
  d.setUTCDate(d.getUTCDate() + 1);
  const next = d.toISOString().slice(0, 10);
  return startOfDayVN(next);
}

/** Ngày lịch theo giờ Việt Nam của một timestamp -> 'YYYY-MM-DD' */
export function localDateString(value: Date | string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: VN_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function todayVN(): string {
  return localDateString(new Date());
}

/** dd/mm/yyyy theo giờ Việt Nam */
export function formatVNDate(value: Date | string | null | undefined): string {
  if (!value) return '';
  const date = typeof value === 'string' ? new Date(value) : value;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: VN_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('day')}/${get('month')}/${get('year')}`;
}

export function parseNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function isDateString(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

export function assertDateRange(from: string, to: string): void {
  if (from > to) {
    throw new Error('Ngày bắt đầu không được sau ngày kết thúc');
  }
}

export function daysBetween(from: string, to: string): number {
  const a = parseDateOnly(from).getTime();
  const b = parseDateOnly(to).getTime();
  return Math.floor((b - a) / 86_400_000) + 1;
}

/** Tạo danh sách tháng 'YYYY-MM' trong khoảng năm */
export function monthsOfYear(year: number): string[] {
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
}

export function formatCurrencyVN(value: number): string {
  return `${Math.round(value).toLocaleString('vi-VN')} đ`;
}
