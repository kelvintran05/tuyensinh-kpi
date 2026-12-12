import type { AnalyticsFilters } from './types';

export function toNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function formatCurrency(value: unknown, suffix = ' đ'): string {
  return `${Math.round(toNumber(value)).toLocaleString('vi-VN')}${suffix}`;
}

export function formatCompactCurrency(value: unknown): string {
  const n = toNumber(value);
  if (Math.abs(n) >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)} tỷ`;
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} tr`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(0)} ng`;
  return n.toString();
}

export function formatNumber(value: unknown): string {
  return Math.round(toNumber(value)).toLocaleString('vi-VN');
}

export function formatPercent(value: unknown, digits = 1): string {
  const n = toNumber(value);
  return `${n.toFixed(digits)}%`;
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '';
  const date = typeof value === 'string' ? new Date(value.length === 10 ? `${value}T00:00:00Z` : value) : value;
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function dateInputValue(value: string | Date | null | undefined): string {
  if (!value) return '';
  if (typeof value === 'string') return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

export function todayInput(): string {
  return new Date().toISOString().slice(0, 10);
}

export function currentYear(): number {
  return Number(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric' }).format(new Date()),
  );
}

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Quản trị viên',
  MANAGER: 'Trưởng phòng',
  STAFF: 'Nhân viên',
};

const CUSTOMER_STATUS: Record<string, string> = {
  ACTIVE: 'Đang theo dõi',
  CONVERTED: 'Đã chuyển đổi',
  LOST: 'Không tiếp tục',
};

const ACTION_LABELS: Record<string, string> = {
  CREATE: 'Tạo mới',
  UPDATE: 'Cập nhật',
  DELETE: 'Xóa',
  TRANSFER: 'Chuyển giao',
  VOID: 'Hủy khoản thu',
  CLOSE: 'Đóng kỳ',
  UNLOCK: 'Mở khóa kỳ',
  SET_TARGETS: 'Phân bổ chỉ tiêu',
  LOGIN: 'Đăng nhập',
  CHANGE_PASSWORD: 'Đổi mật khẩu',
};

export const roleLabel = (role?: string | null) => ROLE_LABELS[role ?? ''] ?? role ?? '';
export const customerStatusLabel = (status?: string | null) =>
  CUSTOMER_STATUS[status ?? ''] ?? status ?? '';
export const actionLabel = (action?: string | null) => ACTION_LABELS[action ?? ''] ?? action ?? '';

export function buildAnalyticsParams(filters: AnalyticsFilters): Record<string, string | number> {
  const params: Record<string, string | number> = { year: filters.year };
  if (filters.mode === 'period' && filters.periodId) params.periodId = filters.periodId;
  if (filters.mode === 'custom' && filters.from && filters.to) {
    params.from = filters.from;
    params.to = filters.to;
  }
  if (filters.employeeId) params.employeeId = filters.employeeId;
  if (filters.teamId) params.teamId = filters.teamId;
  if (filters.educationType) params.educationType = filters.educationType;
  if (filters.course) params.course = filters.course;
  return params;
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}
