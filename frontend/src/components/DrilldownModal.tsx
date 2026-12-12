import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, getErrorMessage } from '../api/client';
import type { AnalyticsFilters, CustomerDetails } from '../lib/types';
import {
  buildAnalyticsParams,
  customerStatusLabel,
  formatCurrency,
  formatDate,
  formatNumber,
} from '../lib/format';
import {
  EmptyState,
  ErrorBlock,
  LevelBadge,
  LoadingBlock,
  Modal,
  TableWrap,
  Badge,
} from './ui';

interface DrilldownModalProps {
  open: boolean;
  onClose: () => void;
  filters: AnalyticsFilters;
  initialKind?: 'customers' | 'payments';
  extraParams?: Record<string, string | number>;
  title?: string;
}

export default function DrilldownModal({
  open,
  onClose,
  filters,
  initialKind = 'customers',
  extraParams,
  title,
}: DrilldownModalProps) {
  const [kind, setKind] = useState<'customers' | 'payments'>(initialKind);

  useEffect(() => {
    if (open) setKind(initialKind);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialKind]);

  const params = {
    ...buildAnalyticsParams(filters),
    ...(extraParams ?? {}),
    kind,
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['drilldown', params],
    queryFn: () => api.get<CustomerDetails>('/dashboard/details', { params }).then((r) => r.data),
    enabled: open,
  });

  const customers = kind === 'customers' && data ? (data.data as CustomerDetails['data'] as any[]) : [];
  const payments = kind === 'payments' && data ? (data.data as CustomerDetails['data'] as any[]) : [];
  const total = customers.reduce((sum, row) => sum + Number(row.revenue), 0) ||
    payments.reduce((sum, row) => sum + Number(row.amount), 0);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title ?? 'Chi tiết số liệu'}
      description={data ? `Kỳ: ${data.range.label}` : undefined}
      size="xl"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          <button
            onClick={() => setKind('customers')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              kind === 'customers' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500'
            }`}
          >
            Khách hàng
          </button>
          <button
            onClick={() => setKind('payments')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              kind === 'payments' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500'
            }`}
          >
            Khoản thu
          </button>
        </div>
        <div className="text-sm text-slate-500">
          Tổng cộng: <b className="text-slate-800">{formatCurrency(total)}</b>
        </div>
      </div>

      {isLoading ? (
        <LoadingBlock />
      ) : isError ? (
        <ErrorBlock message={getErrorMessage(error)} onRetry={() => refetch()} />
      ) : kind === 'customers' ? (
        customers.length === 0 ? (
          <EmptyState title="Không có khách hàng phát sinh trong kỳ" />
        ) : (
          <TableWrap>
            <thead className="bg-slate-50">
              <tr>
                <th className="table-th">Mã KH</th>
                <th className="table-th">Khách hàng</th>
                <th className="table-th">Nhân viên</th>
                <th className="table-th">Mức</th>
                <th className="table-th">Khóa học</th>
                <th className="table-th text-right">Số khoản</th>
                <th className="table-th text-right">Doanh thu</th>
                <th className="table-th">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {customers.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/60">
                  <td className="table-td font-mono text-xs text-slate-500">{row.code}</td>
                  <td className="table-td">
                    <div className="font-semibold text-slate-800">{row.fullName}</div>
                    <div className="text-xs text-slate-400">{row.phone}</div>
                  </td>
                  <td className="table-td">{row.employeeName}</td>
                  <td className="table-td">
                    <LevelBadge code={row.levelCode} name={row.levelName} color={row.levelColor} />
                  </td>
                  <td className="table-td max-w-[180px] truncate">{row.course ?? '—'}</td>
                  <td className="table-td text-right">{formatNumber(row.paymentCount)}</td>
                  <td className="table-td text-right font-semibold text-emerald-700">
                    {formatCurrency(row.revenue)}
                  </td>
                  <td className="table-td">
                    <Badge color={row.status === 'CONVERTED' ? 'green' : row.status === 'LOST' ? 'red' : 'slate'}>
                      {customerStatusLabel(row.status)}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )
      ) : payments.length === 0 ? (
        <EmptyState title="Không có khoản thu trong kỳ" />
      ) : (
        <TableWrap>
          <thead className="bg-slate-50">
            <tr>
              <th className="table-th">Ngày thu</th>
              <th className="table-th">Ngày tính DT</th>
              <th className="table-th">Mã KH</th>
              <th className="table-th">Khách hàng</th>
              <th className="table-th">Nhân viên</th>
              <th className="table-th">Phương thức</th>
              <th className="table-th text-right">Số tiền</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {payments.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50/60">
                <td className="table-td">{formatDate(row.paidAt)}</td>
                <td className="table-td">{formatDate(row.attributionDate)}</td>
                <td className="table-td font-mono text-xs text-slate-500">{row.customerCode}</td>
                <td className="table-td font-medium text-slate-800">{row.customerName}</td>
                <td className="table-td">{row.employeeName}</td>
                <td className="table-td">{row.method ?? '—'}</td>
                <td className="table-td text-right font-semibold text-emerald-700">
                  {formatCurrency(row.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </Modal>
  );
}
