import axios, { AxiosError } from 'axios';
import type { AnalyticsFilters } from '../lib/types';
import { buildAnalyticsParams } from '../lib/format';

export const TOKEN_KEY = 'tk_token';
export const USER_KEY = 'tk_user';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL
    ? `${String(import.meta.env.VITE_API_URL).replace(/\/$/, '')}/api`
    : '/api',
  timeout: 60_000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      const isLogin = error.config?.url?.includes('/auth/login');
      if (!isLogin) {
        window.dispatchEvent(new Event('auth:logout'));
      }
    }
    return Promise.reject(error);
  },
);

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string | string[] } | undefined;
    if (data?.message) {
      return Array.isArray(data.message) ? data.message.join('. ') : data.message;
    }
    if (error.code === 'ERR_NETWORK') return 'Không kết nối được máy chủ. Vui lòng kiểm tra backend.';
    return error.message;
  }
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi';
}

export async function downloadReport(
  type: string,
  filters: AnalyticsFilters,
): Promise<void> {
  const params = { ...buildAnalyticsParams(filters), type };
  const response = await api.get('/reports/export', { params, responseType: 'blob' });
  const disposition = response.headers['content-disposition'] as string | undefined;
  let filename = `Bao_cao_${type}.xlsx`;
  const match = disposition?.match(/filename="?([^";]+)"?/);
  if (match?.[1]) filename = match[1];

  const blob = new Blob([response.data], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function downloadKpiEntriesReport(
  filters: { from: string; to: string; employeeId?: string },
): Promise<void> {
  const response = await api.get('/reports/kpi-entries/export', {
    params: filters,
    responseType: 'blob',
  });
  const disposition = response.headers['content-disposition'] as string | undefined;
  const match = disposition?.match(/filename="?([^";]+)"?/);
  const filename = match?.[1] ?? `Bao_cao_tuyen_sinh_${filters.from}_${filters.to}.xlsx`;
  const blob = new Blob([response.data], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
