import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  FileSpreadsheet,
  Target,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  BarChart,
  Legend,
} from 'recharts';
import { api, getErrorMessage } from '../api/client';
import type { AnalyticsFilters, DashboardSummary } from '../lib/types';
import {
  buildAnalyticsParams,
  currentYear,
  formatCompactCurrency,
  formatCurrency,
  formatDate,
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
import { useAuth } from '../contexts/AuthContext';

const PIE_COLORS = ['#2563eb', '#0ea5e9', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444', '#64748b'];

interface DrillState {
  open: boolean;
  kind: 'customers' | 'payments';
  title?: string;
  extraParams?: Record<string, string | number>;
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { isManager } = useAuth();
  const [filters, setFilters] = useState<AnalyticsFilters>({
    year: currentYear(),
    mode: 'custom',
    from: '2026-12-07',
    to: '2026-12-31',
  });
  const [drill, setDrill] = useState<DrillState>({ open: false, kind: 'customers' });

  const params = useMemo(() => buildAnalyticsParams(filters), [filters]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['dashboard-summary', params],
    queryFn: () => api.get<DashboardSummary>('/dashboard/summary', { params }).then((r) => r.data),
  });

  const openDrill = (kind: 'customers' | 'payments', extraParams?: Record<string, string | number>, title?: string) =>
    setDrill({ open: true, kind, extraParams, title });

  const pieData =
    data?.byEmployee
      .filter((employee) => employee.revenue > 0)
      .map((employee) => ({ name: employee.employeeName, value: employee.revenue })) ?? [];

  const completion = data?.kpi.completionPercent ?? 0;

  return (
    <div>
      <PageHeader
        title={isManager ? 'Tổng quan KPI team tuyển sinh' : 'Bảng điều hành tuyển sinh'}
        description={
          isManager
            ? 'Theo dõi KPI, doanh thu và hiệu suất Uyên – Kim – Lan trong phạm vi team.'
            : 'Kết quả thực tế của nhóm tư vấn Việt Giao theo thời gian đã chọn.'
        }
        actions={
          <Button variant="secondary" icon={FileSpreadsheet} onClick={() => navigate('/reports')}>
            Xuất báo cáo Excel
          </Button>
        }
      />

      <PeriodFilter value={filters} onChange={setFilters} />

      {isLoading ? (
        <div className="card">
          <LoadingBlock label="Đang tính toán số liệu KPI..." />
        </div>
      ) : isError || !data ? (
        <div className="card">
          <ErrorBlock message={getErrorMessage(error)} onRetry={() => refetch()} />
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
            <div className="flex flex-wrap items-center gap-2">
              <Badge color="blue">{data.filters.rangeLabel}</Badge>
              <span>
                Đang xem: <b className="text-slate-700">{data.filters.rangeLabel}</b>
              </span>
            </div>
            <span className="text-xs">
              Cách tính doanh thu:{' '}
              <b className="text-slate-700">
                {data.revenueDateMode === 'CUSTOMER_DATE'
                  ? 'Ngày tính doanh thu của khách'
                  : 'Ngày thu tiền'}
              </b>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <button
              onClick={() => openDrill('customers', undefined, 'Khách hàng có doanh thu trong kỳ')}
              className="card group p-4 text-left transition hover:-translate-y-0.5 hover:border-brand-300"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Khách hàng
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <Users className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">{formatNumber(data.totals.customerCount)}</p>
              <p className="mt-1 text-xs text-slate-500">
                {formatNumber(data.totals.paymentCount)} khoản thu hợp lệ
                <ChevronRight className="ml-1 inline h-3 w-3 opacity-0 transition group-hover:opacity-100" />
              </p>
            </button>

            <button
              onClick={() => openDrill('payments', undefined, 'Các khoản thu trong kỳ')}
              className="card group p-4 text-left transition hover:-translate-y-0.5 hover:border-brand-300"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Tổng thực thu
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <Wallet className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-2 text-xl font-bold text-emerald-700">{formatCurrency(data.totals.revenue)}</p>
              <p className="mt-1 text-xs text-slate-500">
                Xem danh sách khoản thu
                <ChevronRight className="ml-1 inline h-3 w-3 opacity-0 transition group-hover:opacity-100" />
              </p>
            </button>

            <div className="card p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  KPI doanh thu
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                  <Target className="h-4.5 w-4.5" />
                </span>
              </div>
              {data.kpi.assigned ? (
                <>
                  <p className="mt-2 text-xl font-bold text-slate-900">{formatCurrency(data.kpi.amount)}</p>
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
                <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-700">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Chưa gán KPI cho phạm vi này
                </div>
              )}
            </div>

            <div className="card p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Còn thiếu
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                  <TrendingUp className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-2 text-xl font-bold text-amber-600">{formatCurrency(data.kpi.remaining)}</p>
              <p className="mt-1 text-xs text-slate-500">max(KPI − thực thu, 0)</p>
            </div>

            <div className="card p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Vượt KPI
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-2 text-xl font-bold text-emerald-600">{formatCurrency(data.kpi.exceeded)}</p>
              <p className="mt-1 text-xs text-slate-500">max(thực thu − KPI, 0)</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <SectionCard
              className="xl:col-span-2"
              title="Doanh thu thực thu theo nhân viên"
              description="Nhấn vào cột để xem chi tiết khoản thu"
            >
              <div className="h-[300px] px-2 py-3">
                {data.byEmployee.every((employee) => employee.revenue === 0) ? (
                  <EmptyState title="Chưa có doanh thu trong kỳ" />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.byEmployee}
                      margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                      onClick={(state: any) => {
                        const employeeId = state?.activePayload?.[0]?.payload?.employeeId;
                        if (employeeId) {
                          openDrill('payments', { employeeId }, 'Khoản thu theo nhân viên');
                        }
                      }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="employeeName"
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        interval={0}
                        angle={-15}
                        textAnchor="end"
                        height={54}
                      />
                      <YAxis
                        tickFormatter={(value) => formatCompactCurrency(value)}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        width={62}
                      />
                      <Tooltip
                        formatter={(value: any) => [formatCurrency(value), 'Doanh thu']}
                        labelStyle={{ fontWeight: 600 }}
                      />
                      <Bar dataKey="revenue" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={54} cursor="pointer">
                        {data.byEmployee.map((employee) => (
                          <Cell key={employee.employeeId} fill={employee.revenue > 0 ? '#2563eb' : '#cbd5e1'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </SectionCard>

            <SectionCard title="Tỷ lệ đóng góp doanh thu" description="Trên tổng doanh thu phạm vi đang lọc">
              <div className="h-[300px] px-2 py-2">
                {pieData.length === 0 ? (
                  <EmptyState title="Chưa có doanh thu" />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={58}
                        outerRadius={90}
                        paddingAngle={2}
                      >
                        {pieData.map((entry, index) => (
                          <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value: any) => formatCurrency(value)} />
                      <Legend
                        formatter={(value) => <span className="text-xs text-slate-600">{value}</span>}
                        wrapperStyle={{ fontSize: 12 }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </SectionCard>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <SectionCard
              className="xl:col-span-2"
              title="Kết quả lũy kế năm"
              description={`Doanh thu tháng và lũy kế năm ${data.filters.year}`}
            >
              <div className="h-[280px] px-2 py-3">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={data.yearCumulative} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis
                      tickFormatter={(value) => formatCompactCurrency(value)}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      width={62}
                    />
                    <Tooltip formatter={(value: any) => formatCurrency(value)} />
                    <Bar dataKey="revenue" name="Doanh thu tháng" fill="#93c5fd" radius={[4, 4, 0, 0]} maxBarSize={28} />
                    <Line
                      type="monotone"
                      dataKey="cumulative"
                      name="Lũy kế"
                      stroke="#1d4ed8"
                      strokeWidth={2.5}
                      dot={{ r: 2 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard title="Phân bố khách theo mức tư vấn" description="Số khách có doanh thu trong kỳ">
              <div className="space-y-3 p-4">
                {data.byLevel.map((level) => {
                  const max = Math.max(...data.byLevel.map((item) => item.customerCount), 1);
                  return (
                    <div key={level.levelId}>
                      <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2">
                          <span
                            className="flex h-6 w-6 items-center justify-center rounded-md text-xs font-bold"
                            style={{ backgroundColor: `${level.color}1f`, color: level.color }}
                          >
                            {level.code}
                          </span>
                          <span className="max-w-[150px] truncate text-slate-700">{level.name}</span>
                        </div>
                        <div className="text-right">
                          <span className="font-semibold text-slate-800">{level.customerCount}</span>
                          <span className="ml-1 text-xs text-slate-400">KH</span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${(level.customerCount / max) * 100}%`,
                            backgroundColor: level.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
                <div className="border-t border-slate-100 pt-3 text-right text-xs text-slate-500">
                  Tổng: <b className="text-slate-700">{formatNumber(data.totals.customerCount)}</b> khách hàng
                </div>
              </div>
            </SectionCard>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <SectionCard
              title="Bảng KPI theo nhân viên"
              description="Nhấn vào doanh thu để xem khoản thu tương ứng"
              bodyClassName="overflow-hidden"
              actions={
                <Badge color="slate">
                  <UserCheck className="mr-1 h-3 w-3" /> {data.byEmployee.length} nhân viên
                </Badge>
              }
            >
              <TableWrap>
                <thead className="bg-slate-50">
                  <tr>
                    <th className="table-th">Nhân viên</th>
                    <th className="table-th text-right">Số KH</th>
                    <th className="table-th text-right">Doanh thu</th>
                    <th className="table-th text-right">KPI</th>
                    <th className="table-th text-right">Hoàn thành</th>
                    <th className="table-th text-right">Đóng góp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.byEmployee.map((employee) => (
                    <tr key={employee.employeeId} className="hover:bg-slate-50/70">
                      <td className="table-td">
                        <div className="font-semibold text-slate-800">{employee.employeeName}</div>
                        <div className="font-mono text-[11px] text-slate-400">{employee.employeeCode}</div>
                      </td>
                      <td className="table-td text-right">{formatNumber(employee.customerCount)}</td>
                      <td className="table-td text-right">
                        <button
                          onClick={() =>
                            openDrill(
                              'payments',
                              { employeeId: employee.employeeId },
                              `Khoản thu của ${employee.employeeName}`,
                            )
                          }
                          className="font-semibold text-brand-700 underline-offset-2 hover:underline"
                        >
                          {formatCurrency(employee.revenue)}
                        </button>
                      </td>
                      <td className="table-td text-right text-slate-500">
                        {employee.kpiAssigned ? formatCurrency(employee.kpiAmount) : 'Chưa gán'}
                      </td>
                      <td className="table-td text-right">
                        {employee.kpiAssigned ? formatPercent(employee.completionPercent) : '—'}
                      </td>
                      <td className="table-td text-right">
                        <span className="inline-flex min-w-[54px] justify-end font-semibold text-slate-700">
                          {formatPercent(employee.contributionPercent)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            </SectionCard>

            <SectionCard
              title="Kết quả theo từng kỳ KPI"
              description={`Các kỳ KPI năm ${data.filters.year}`}
              bodyClassName="overflow-hidden"
            >
              <TableWrap>
                <thead className="bg-slate-50">
                  <tr>
                    <th className="table-th">Kỳ</th>
                    <th className="table-th">Thời gian</th>
                    <th className="table-th text-right">Thực thu</th>
                    <th className="table-th text-right">KPI</th>
                    <th className="table-th text-right">Hoàn thành</th>
                    <th className="table-th" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.byPeriod.map((period) => (
                    <tr key={period.periodId} className="hover:bg-slate-50/70">
                      <td className="table-td">
                        <div className="flex items-center gap-2">
                          <span className="max-w-[170px] truncate font-semibold text-slate-800">
                            {period.name}
                          </span>
                          <Badge color={period.status === 'CLOSED' ? 'amber' : 'green'}>
                            {period.status === 'CLOSED' ? 'Đã khóa' : 'Đang mở'}
                          </Badge>
                        </div>
                      </td>
                      <td className="table-td text-xs text-slate-500">
                        {formatDate(period.startDate)} → {formatDate(period.endDate)}
                      </td>
                      <td className="table-td text-right font-semibold text-emerald-700">
                        {formatCurrency(period.revenue)}
                      </td>
                      <td className="table-td text-right text-slate-500">
                        {period.kpiAssigned ? formatCurrency(period.kpiAmount) : 'Chưa gán'}
                      </td>
                      <td className="table-td text-right">
                        <span
                          className={
                            period.completionPercent >= 100
                              ? 'font-semibold text-emerald-600'
                              : 'font-semibold text-slate-700'
                          }
                        >
                          {period.kpiAssigned ? formatPercent(period.completionPercent) : '—'}
                        </span>
                      </td>
                      <td className="table-td text-right">
                        <button
                          onClick={() =>
                            openDrill(
                              'payments',
                              { periodId: period.periodId },
                              `Khoản thu kỳ ${period.name}`,
                            )
                          }
                          className="rounded-md p-1 text-slate-400 transition hover:bg-brand-50 hover:text-brand-700"
                          title="Xem chi tiết kỳ"
                        >
                          <ArrowUpRight className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            </SectionCard>
          </div>
        </div>
      )}

      {data ? (
        <DrilldownModal
          open={drill.open}
          onClose={() => setDrill((current) => ({ ...current, open: false }))}
          filters={filters}
          initialKind={drill.kind}
          extraParams={drill.extraParams}
          title={drill.title}
        />
      ) : null}
    </div>
  );
}
