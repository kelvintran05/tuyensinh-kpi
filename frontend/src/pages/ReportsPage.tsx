import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BadgeDollarSign,
  Download,
  FileSpreadsheet,
  Layers,
  Receipt,
  Target,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';
import { api, downloadReport, getErrorMessage } from '../api/client';
import type { AnalyticsFilters, DashboardSummary } from '../lib/types';
import {
  buildAnalyticsParams,
  currentYear,
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
  formatPercent,
} from '../lib/format';
import PeriodFilter from '../components/PeriodFilter';
import DrilldownModal from '../components/DrilldownModal';
import {
  Badge,
  Button,
  EmptyState,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  ProgressBar,
  SectionCard,
  TableWrap,
} from '../components/ui';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';

type ReportType = 'kpi' | 'employees' | 'customers' | 'payments' | 'levels';

const REPORTS: { type: ReportType; label: string; description: string; icon: typeof Download }[] = [
  { type: 'kpi', label: 'Báo cáo KPI tổng hợp', description: 'Doanh thu, chỉ tiêu và % hoàn thành theo kỳ', icon: Target },
  { type: 'employees', label: 'Báo cáo theo nhân viên', description: 'Doanh thu, số khách hàng, % đóng góp', icon: UserRound },
  { type: 'customers', label: 'Danh sách khách hàng', description: 'Chi tiết khách hàng trong phạm vi lọc', icon: Users },
  { type: 'payments', label: 'Danh sách khoản thu', description: 'Các khoản thu hợp lệ và ngày tính doanh thu', icon: Receipt },
  { type: 'levels', label: 'Báo cáo theo mức tư vấn', description: 'Số khách hàng và doanh thu theo mức A–F', icon: Layers },
];

export default function ReportsPage() {
  const toast = useToast();
  const { isManager } = useAuth();
  const [filters, setFilters] = useState<AnalyticsFilters>({ year: currentYear(), mode: 'year' });
  const [exporting, setExporting] = useState<ReportType | null>(null);
  const [drill, setDrill] = useState<{ open: boolean; kind: 'customers' | 'payments' }>({
    open: false,
    kind: 'customers',
  });

  const params = useMemo(() => buildAnalyticsParams(filters), [filters]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['report-summary', params],
    queryFn: () => api.get<DashboardSummary>('/reports/summary', { params }).then((r) => r.data),
  });

  const handleExport = async (type: ReportType) => {
    setExporting(type);
    try {
      await downloadReport(type, filters);
      toast.success('Đã tạo và tải báo cáo Excel');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(null);
    }
  };

  const completion = data?.kpi.completionPercent ?? 0;

  return (
    <div>
      <PageHeader
        title={isManager ? 'Báo cáo Team & báo cáo sếp' : 'Báo cáo & xuất Excel'}
        description={
          isManager
            ? 'Tổng hợp KPI team, hiệu suất từng nhân viên và dữ liệu đối sánh để trình báo cấp trên.'
            : 'Xem trước số liệu tổng hợp và xuất báo cáo Excel theo kỳ, nhân viên, nhóm và mức tư vấn.'
        }
      />

      <PeriodFilter value={filters} onChange={setFilters} />

      <SectionCard
        title={
          <span className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-brand-600" /> Xuất báo cáo Excel
          </span>
        }
        description={data ? `Số liệu kỳ: ${data.filters.rangeLabel}` : 'Chọn kỳ và phạm vi ở bộ lọc phía trên.'}
        bodyClassName="p-4"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {REPORTS.map((report) => {
            const Icon = report.icon;
            const displayLabel =
              isManager && report.type === 'kpi'
                ? 'Báo cáo tổng quan cho sếp'
                : report.label;
            return (
              <div
                key={report.type}
                className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3"
              >
                <div className="flex items-start gap-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-brand-600 shadow-sm">
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800">{displayLabel}</p>
                    <p className="text-xs text-slate-500">{report.description}</p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={Download}
                  className="mt-auto"
                  loading={exporting === report.type}
                  disabled={exporting !== null}
                  onClick={() => handleExport(report.type)}
                >
                  Xuất Excel
                </Button>
              </div>
            );
          })}
        </div>
      </SectionCard>

      <div className="mt-5">
        {isLoading ? (
          <div className="card">
            <LoadingBlock label="Đang tổng hợp số liệu báo cáo..." />
          </div>
        ) : isError || !data ? (
          <div className="card">
            <ErrorBlock message={getErrorMessage(error)} onRetry={() => refetch()} />
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="card p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Khách hàng
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                    <Users className="h-4.5 w-4.5" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {formatNumber(data.totals.customerCount)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {formatNumber(data.totals.paymentCount)} khoản thu hợp lệ
                </p>
              </div>

              <button
                onClick={() => setDrill({ open: true, kind: 'payments' })}
                className="card p-4 text-left transition hover:-translate-y-0.5 hover:border-brand-300"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Tổng thực thu
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <Wallet className="h-4.5 w-4.5" />
                  </span>
                </div>
                <p className="mt-2 text-xl font-bold text-emerald-700">
                  {formatCurrency(data.totals.revenue)}
                </p>
                <p className="mt-1 text-xs text-slate-500">Nhấn để xem các khoản thu</p>
              </button>

              <div className="card p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Chỉ tiêu KPI
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                    <Target className="h-4.5 w-4.5" />
                  </span>
                </div>
                {data.kpi.assigned ? (
                  <>
                    <p className="mt-2 text-xl font-bold text-slate-900">
                      {formatCurrency(data.kpi.amount)}
                    </p>
                    <div className="mt-2">
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="text-slate-500">Hoàn thành</span>
                        <b className={completion >= 100 ? 'text-emerald-600' : 'text-brand-700'}>
                          {formatPercent(completion)}
                        </b>
                      </div>
                      <ProgressBar percent={completion} />
                    </div>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-amber-600">Chưa gán KPI cho phạm vi này</p>
                )}
              </div>

              <div className="card p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {data.kpi.exceeded > 0 ? 'Vượt chỉ tiêu' : 'Còn thiếu'}
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                    <BadgeDollarSign className="h-4.5 w-4.5" />
                  </span>
                </div>
                <p
                  className={`mt-2 text-xl font-bold ${
                    data.kpi.exceeded > 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {formatCurrency(data.kpi.exceeded > 0 ? data.kpi.exceeded : data.kpi.remaining)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {data.revenueDateMode === 'CUSTOMER_DATE'
                    ? 'Tính theo ngày doanh thu của khách'
                    : 'Tính theo ngày thu tiền'}
                </p>
              </div>
            </div>

            <SectionCard title="Doanh thu theo nhân viên" bodyClassName="p-0">
              {data.byEmployee.length === 0 ? (
                <EmptyState title="Chưa có dữ liệu nhân viên trong kỳ" />
              ) : (
                <TableWrap>
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="table-th">Mã NV</th>
                      <th className="table-th">Nhân viên</th>
                      <th className="table-th text-right">Khách hàng</th>
                      <th className="table-th text-right">Doanh thu</th>
                      <th className="table-th text-right">Chỉ tiêu</th>
                      <th className="table-th min-w-[150px]">Hoàn thành</th>
                      <th className="table-th text-right">Đóng góp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.byEmployee.map((row) => (
                      <tr key={row.employeeId} className="hover:bg-slate-50/70">
                        <td className="table-td font-mono text-xs text-slate-500">{row.employeeCode}</td>
                        <td className="table-td font-semibold text-slate-800">{row.employeeName}</td>
                        <td className="table-td text-right">{formatNumber(row.customerCount)}</td>
                        <td className="table-td text-right font-semibold text-emerald-700">
                          {formatCurrency(row.revenue)}
                        </td>
                        <td className="table-td text-right">
                          {row.kpiAssigned ? formatCurrency(row.kpiAmount) : <span className="text-slate-400">—</span>}
                        </td>
                        <td className="table-td min-w-[150px]">
                          {row.kpiAssigned ? (
                            <>
                              <div className="mb-1 text-right text-[11px] text-slate-500">
                                {formatPercent(row.completionPercent)}
                              </div>
                              <ProgressBar percent={row.completionPercent} />
                            </>
                          ) : (
                            <span className="text-xs text-slate-400">Chưa gán</span>
                          )}
                        </td>
                        <td className="table-td text-right">{formatPercent(row.contributionPercent)}</td>
                      </tr>
                    ))}
                  </tbody>
                </TableWrap>
              )}
            </SectionCard>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <SectionCard title="Doanh thu theo mức tư vấn" bodyClassName="p-0">
                {data.byLevel.length === 0 ? (
                  <EmptyState title="Chưa có dữ liệu mức tư vấn" />
                ) : (
                  <TableWrap>
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="table-th">Mức</th>
                        <th className="table-th text-right">Khách hàng</th>
                        <th className="table-th text-right">Doanh thu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.byLevel.map((row) => (
                        <tr key={row.levelId} className="hover:bg-slate-50/70">
                          <td className="table-td">
                            <span className="inline-flex items-center gap-2">
                              <span
                                className="inline-block h-3 w-3 rounded-full"
                                style={{ backgroundColor: row.color }}
                              />
                              <span className="font-semibold text-slate-800">{row.code}</span>
                              <span className="text-slate-500">{row.name}</span>
                            </span>
                          </td>
                          <td className="table-td text-right">{formatNumber(row.customerCount)}</td>
                          <td className="table-td text-right font-semibold text-emerald-700">
                            {formatCurrency(row.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </TableWrap>
                )}
              </SectionCard>

              <SectionCard title="Tiến độ theo kỳ KPI" bodyClassName="p-0">
                {data.byPeriod.length === 0 ? (
                  <EmptyState title="Năm chưa có kỳ KPI" />
                ) : (
                  <TableWrap>
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="table-th">Kỳ</th>
                        <th className="table-th text-right">Thực thu</th>
                        <th className="table-th text-right">Chỉ tiêu</th>
                        <th className="table-th min-w-[120px]">Hoàn thành</th>
                        <th className="table-th">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.byPeriod.map((row) => (
                        <tr key={row.periodId} className="hover:bg-slate-50/70">
                          <td className="table-td font-semibold text-slate-800">{row.name}</td>
                          <td className="table-td text-right text-emerald-700">
                            {formatCompactCurrency(row.revenue)}
                          </td>
                          <td className="table-td text-right">{formatCompactCurrency(row.kpiAmount)}</td>
                          <td className="table-td min-w-[120px]">
                            <div className="mb-1 text-right text-[11px] text-slate-500">
                              {formatPercent(row.completionPercent)}
                            </div>
                            <ProgressBar percent={row.completionPercent} />
                          </td>
                          <td className="table-td">
                            <Badge color={row.status === 'CLOSED' ? 'red' : 'green'}>
                              {row.status === 'CLOSED' ? 'Đã khóa' : 'Đang mở'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </TableWrap>
                )}
              </SectionCard>
            </div>

            {data.generatedAt ? (
              <p className="text-right text-xs text-slate-400">
                Số liệu tổng hợp lúc {new Date(data.generatedAt).toLocaleString('vi-VN')}
              </p>
            ) : null}
          </div>
        )}
      </div>

      <DrilldownModal
        open={drill.open}
        onClose={() => setDrill((current) => ({ ...current, open: false }))}
        filters={filters}
        initialKind={drill.kind}
        title="Chi tiết phát sinh trong kỳ"
      />
    </div>
  );
}
