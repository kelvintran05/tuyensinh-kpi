import { Fragment, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  CalendarPlus,
  History,
  Lock,
  LockOpen,
  MoreHorizontal,
  Pencil,
  Plus,
  Target,
  Trash2,
  Users,
} from 'lucide-react';
import { api, getErrorMessage } from '../api/client';
import type {
  AuditLog,
  DashboardSummary,
  EmployeeOption,
  KpiPeriod,
  KpiYear,
  Team,
} from '../lib/types';
import {
  actionLabel,
  dateInputValue,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatPercent,
} from '../lib/format';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorBlock,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  ProgressBar,
  SectionCard,
  Select,
  TableWrap,
  Textarea,
} from '../components/ui';

const formatAmountInput = (value: string) => {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';
  return `${digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} VND`;
};

const amountDigits = (value: string) => value.replace(/\D/g, '');

export default function KpiPage() {
  const { isAdmin, canConfigureKpi } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const canConfigure = canConfigureKpi;

  const [selectedYearId, setSelectedYearId] = useState('');
  const [yearForm, setYearForm] = useState<{ open: boolean; year: KpiYear | null }>({
    open: false,
    year: null,
  });
  const [periodForm, setPeriodForm] = useState<{ open: boolean; period: KpiPeriod | null }>({
    open: false,
    period: null,
  });
  const [targetsPeriod, setTargetsPeriod] = useState<KpiPeriod | null>(null);
  const [historyPeriod, setHistoryPeriod] = useState<KpiPeriod | null>(null);
  const [closeTarget, setCloseTarget] = useState<KpiPeriod | null>(null);
  const [unlockTarget, setUnlockTarget] = useState<KpiPeriod | null>(null);
  const [deletePeriodTarget, setDeletePeriodTarget] = useState<KpiPeriod | null>(null);
  const [deleteYearTarget, setDeleteYearTarget] = useState<KpiYear | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionMenuId, setActionMenuId] = useState<string | null>(null);

  const yearsQuery = useQuery({
    queryKey: ['kpi-years'],
    queryFn: () => api.get<KpiYear[]>('/kpi/years').then((r) => r.data),
  });

  const { data: teams } = useQuery({
    queryKey: ['teams'],
    queryFn: () => api.get<Team[]>('/teams').then((r) => r.data),
  });

  const { data: employees } = useQuery({
    queryKey: ['employee-options'],
    queryFn: () => api.get<EmployeeOption[]>('/employees/options').then((r) => r.data),
  });

  const years = useMemo(() => yearsQuery.data ?? [], [yearsQuery.data]);

  useEffect(() => {
    if (years.length === 0) return;
    if (!selectedYearId || !years.some((year) => year.id === selectedYearId)) {
      setSelectedYearId(years[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [years]);

  const selectedYear = years.find((year) => year.id === selectedYearId) ?? null;

  const summaryQuery = useQuery({
    queryKey: ['kpi-summary', selectedYear?.year],
    queryFn: () =>
      api
        .get<DashboardSummary>('/dashboard/summary', { params: { year: selectedYear?.year } })
        .then((r) => r.data),
    enabled: !!selectedYear,
  });

  const revenueByPeriod = useMemo(() => {
    const map = new Map<string, DashboardSummary['byPeriod'][number]>();
    for (const row of summaryQuery.data?.byPeriod ?? []) map.set(row.periodId, row);
    return map;
  }, [summaryQuery.data]);

  const periods = useMemo(
    () =>
      [...(selectedYear?.periods ?? [])].sort((a, b) => (a.startDate < b.startDate ? -1 : 1)),
    [selectedYear],
  );

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['kpi-years'] });
    queryClient.invalidateQueries({ queryKey: ['kpi-summary'] });
    queryClient.invalidateQueries({ queryKey: ['kpi-periods-year'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
  };

  const runAction = async (action: () => Promise<unknown>, successMessage: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(successMessage);
      refresh();
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error));
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={isAdmin ? 'Quản lý KPI' : 'Quản lý KPI team'}
        description={
          isAdmin
            ? 'Cấu hình KPI theo năm hoặc theo từng kỳ/tháng; phân bổ chỉ tiêu cho nhóm hoặc nhân viên.'
            : 'Theo dõi và phân bổ KPI cho team trong phạm vi được phép.'
        }
        actions={
          canConfigure ? (
            <Button icon={CalendarPlus} onClick={() => setYearForm({ open: true, year: null })}>
              Thêm KPI năm
            </Button>
          ) : null
        }
      />

      <div className="card mb-5 grid gap-3 p-4 md:grid-cols-3">
        <div className="rounded-lg bg-violet-50 px-3 py-3">
          <p className="text-xs font-bold uppercase tracking-wide text-violet-600">1. KPI năm</p>
          <p className="mt-1 text-sm text-slate-600">Chọn “Thêm KPI năm”, nhập năm và tổng chỉ tiêu doanh thu.</p>
        </div>
        <div className="rounded-lg bg-blue-50 px-3 py-3">
          <p className="text-xs font-bold uppercase tracking-wide text-blue-600">2. KPI theo tháng/kỳ</p>
          <p className="mt-1 text-sm text-slate-600">Chọn năm, bấm “Thêm kỳ KPI”, đặt ngày đầu–cuối và chỉ tiêu kỳ.</p>
        </div>
        <div className="rounded-lg bg-emerald-50 px-3 py-3">
          <p className="text-xs font-bold uppercase tracking-wide text-emerald-600">3. Phân bổ nhân viên</p>
          <p className="mt-1 text-sm text-slate-600">Bấm “Chỉ tiêu” ở kỳ, nhập mục tiêu cho Uyên, Kim hoặc Lan.</p>
        </div>
      </div>

      {yearsQuery.isLoading ? (
        <div className="card">
          <LoadingBlock />
        </div>
      ) : yearsQuery.isError ? (
        <div className="card">
          <ErrorBlock message={getErrorMessage(yearsQuery.error)} onRetry={() => yearsQuery.refetch()} />
        </div>
      ) : years.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Target}
            title="Chưa có KPI năm nào"
            description="Tạo KPI năm trước, sau đó thêm các kỳ KPI và phân bổ chỉ tiêu cho nhân viên."
            action={
              canConfigure ? (
                <Button icon={CalendarPlus} onClick={() => setYearForm({ open: true, year: null })}>
                  Thêm KPI năm
                </Button>
              ) : null
            }
          />
        </div>
      ) : (
        <div className="space-y-5">
          <div className="card flex flex-wrap items-end gap-3 p-4">
            <Field label="KPI năm" className="min-w-[240px]">
              <Select value={selectedYearId} onChange={(e) => setSelectedYearId(e.target.value)}>
                {years.map((year) => (
                  <option key={year.id} value={year.id}>
                    {year.name} ({year.year})
                  </option>
                ))}
              </Select>
            </Field>
            {selectedYear ? (
              <div className="flex flex-wrap items-center gap-2 pb-0.5">
                <Badge color="violet">Chỉ tiêu năm: {formatCurrency(selectedYear.totalTarget)}</Badge>
                <Badge color="slate">{periods.length} kỳ KPI</Badge>
                {canConfigure ? (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={Pencil}
                      onClick={() => setYearForm({ open: true, year: selectedYear })}
                    >
                      Sửa năm
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={Trash2}
                      className="text-rose-600 hover:bg-rose-50"
                      onClick={() => setDeleteYearTarget(selectedYear)}
                    >
                      Xóa năm
                    </Button>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>

          <SectionCard
            title={
              <span className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-brand-600" /> Các kỳ KPI
              </span>
            }
            description="Kỳ KPI có thể không trùng tháng dương lịch. Các kỳ trong cùng năm không được chồng lấn."
            actions={
              selectedYear && canConfigure ? (
                <Button
                  size="sm"
                  icon={Plus}
                  onClick={() => setPeriodForm({ open: true, period: null })}
                >
                  Thêm kỳ KPI
                </Button>
              ) : null
            }
            bodyClassName="p-0"
          >
            {periods.length === 0 ? (
              <EmptyState
                icon={CalendarClock}
                title="Chưa có kỳ KPI"
                description="Thêm kỳ KPI (ví dụ 10/01 → 10/02) rồi phân bổ chỉ tiêu."
              />
            ) : (
              <TableWrap>
                <thead className="bg-slate-50">
                  <tr>
                    <th className="table-th sticky left-0 z-20 min-w-[176px] border-r border-slate-200 bg-slate-50">
                      Thao tác
                    </th>
                    <th className="table-th">Kỳ KPI</th>
                    <th className="table-th">Thời gian</th>
                    <th className="table-th text-right">Chỉ tiêu kỳ</th>
                    <th className="table-th text-right">Đã phân bổ</th>
                    <th className="table-th text-right">Thực thu</th>
                    <th className="table-th min-w-[140px]">Hoàn thành</th>
                    <th className="table-th">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {periods.map((period) => {
                    const allocated = (period.targets ?? []).reduce(
                      (sum, target) => sum + Number(target.amount),
                      0,
                    );
                    const progress = revenueByPeriod.get(period.id);
                    const completion = progress?.completionPercent ?? 0;
                    return (
                      <Fragment key={period.id}>
                      <tr className="hover:bg-slate-50/70">
                        <td className="table-td sticky left-0 z-10 border-r border-slate-100 bg-white">
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              icon={Target}
                              onClick={() => setTargetsPeriod(period)}
                            >
                              Chỉ tiêu
                            </Button>
                            <div className="relative">
                              <Button
                                variant="secondary"
                                size="sm"
                                className="px-2"
                                title="Thao tác khác"
                                aria-label="Thao tác khác"
                                onClick={() =>
                                  setActionMenuId((current) => current === period.id ? null : period.id)
                                }
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </td>
                        <td className="table-td font-semibold text-slate-800">{period.name}</td>
                        <td className="table-td text-slate-600">
                          {formatDate(period.startDate)} → {formatDate(period.endDate)}
                        </td>
                        <td className="table-td text-right font-semibold text-slate-800">
                          {formatCurrency(period.targetAmount)}
                        </td>
                        <td className="table-td text-right">
                          <span
                            className={
                              Math.abs(allocated - Number(period.targetAmount)) > 0.5
                                ? 'font-semibold text-amber-600'
                                : 'text-slate-600'
                            }
                          >
                            {formatCurrency(allocated)}
                          </span>
                          <div className="text-[11px] text-slate-400">{(period.targets ?? []).length} dòng</div>
                        </td>
                        <td className="table-td text-right font-semibold text-emerald-700">
                          {formatCurrency(progress?.revenue ?? 0)}
                        </td>
                        <td className="table-td min-w-[140px]">
                          <div className="mb-1 flex items-center justify-between text-[11px]">
                            <span className="text-slate-500">{formatPercent(completion)}</span>
                            <span className="text-slate-400">{progress ? '' : '—'}</span>
                          </div>
                          <ProgressBar percent={completion} />
                        </td>
                        <td className="table-td">
                          <Badge color={period.status === 'CLOSED' ? 'red' : 'green'}>
                            {period.status === 'CLOSED' ? 'Đã khóa' : 'Đang mở'}
                          </Badge>
                          {period.lockedAt ? (
                            <div className="mt-0.5 text-[11px] text-slate-400">
                              {formatDateTime(period.lockedAt)}
                            </div>
                          ) : null}
                        </td>
                      </tr>
                      {actionMenuId === period.id ? (
                        <tr>
                          <td colSpan={8} className="bg-slate-50 px-3 py-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="mr-1 text-xs font-semibold text-slate-500">
                                Thao tác - {period.name}
                              </span>
                              <Button
                                variant="secondary"
                                size="sm"
                                icon={History}
                                onClick={() => {
                                  setHistoryPeriod(period);
                                  setActionMenuId(null);
                                }}
                              >
                                Lịch sử
                              </Button>
                              {canConfigure && period.status === 'OPEN' ? (
                                <>
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    icon={Pencil}
                                    onClick={() => {
                                      setPeriodForm({ open: true, period });
                                      setActionMenuId(null);
                                    }}
                                  >
                                    Sửa
                                  </Button>
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    icon={Lock}
                                    className="text-amber-700"
                                    onClick={() => {
                                      setCloseTarget(period);
                                      setActionMenuId(null);
                                    }}
                                  >
                                    Khóa
                                  </Button>
                                  <Button
                                    variant="danger"
                                    size="sm"
                                    icon={Trash2}
                                    onClick={() => {
                                      setDeletePeriodTarget(period);
                                      setActionMenuId(null);
                                    }}
                                  >
                                    Xóa
                                  </Button>
                                </>
                              ) : null}
                              {isAdmin && period.status === 'CLOSED' ? (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  icon={LockOpen}
                                  className="text-emerald-700"
                                  onClick={() => {
                                    setUnlockTarget(period);
                                    setActionMenuId(null);
                                  }}
                                >
                                  Mở khóa
                                </Button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </TableWrap>
            )}
          </SectionCard>
        </div>
      )}

      <YearFormModal
        open={yearForm.open}
        year={yearForm.year}
        years={years}
        onClose={() => setYearForm({ open: false, year: null })}
        onSaved={() => {
          setYearForm({ open: false, year: null });
          refresh();
        }}
      />

      {selectedYear ? (
        <PeriodFormModal
          open={periodForm.open}
          year={selectedYear}
          period={periodForm.period}
          onClose={() => setPeriodForm({ open: false, period: null })}
          onSaved={() => {
            setPeriodForm({ open: false, period: null });
            refresh();
          }}
        />
      ) : null}

      {targetsPeriod ? (
        <TargetsModal
          open={!!targetsPeriod}
          period={targetsPeriod}
          teams={teams ?? []}
          employees={employees ?? []}
          readOnly={!canConfigure || targetsPeriod.status === 'CLOSED'}
          onClose={() => setTargetsPeriod(null)}
          onSaved={() => {
            setTargetsPeriod(null);
            refresh();
          }}
        />
      ) : null}

      {historyPeriod ? (
        <HistoryModal period={historyPeriod} onClose={() => setHistoryPeriod(null)} />
      ) : null}

      <ConfirmDialog
        open={!!closeTarget}
        title="Khóa kỳ KPI"
        message={
          <>
            Khóa kỳ <b>{closeTarget?.name}</b>? Sau khi khóa, dữ liệu doanh thu và chỉ tiêu của kỳ sẽ không
            thể chỉnh sửa (trừ khi quản trị viên mở khóa).
          </>
        }
        confirmLabel="Khóa kỳ"
        loading={busy}
        onCancel={() => setCloseTarget(null)}
        onConfirm={async () => {
          if (!closeTarget) return;
          const ok = await runAction(
            () => api.post(`/kpi/periods/${closeTarget.id}/close`),
            'Đã khóa kỳ KPI',
          );
          if (ok) setCloseTarget(null);
        }}
      />

      <ConfirmDialog
        open={!!unlockTarget}
        title="Mở khóa kỳ KPI"
        message={
          <>
            Mở khóa kỳ <b>{unlockTarget?.name}</b> để tiếp tục chỉnh sửa? Chỉ quản trị viên thực hiện được
            thao tác này.
          </>
        }
        confirmLabel="Mở khóa"
        loading={busy}
        onCancel={() => setUnlockTarget(null)}
        onConfirm={async () => {
          if (!unlockTarget) return;
          const ok = await runAction(
            () => api.post(`/kpi/periods/${unlockTarget.id}/unlock`),
            'Đã mở khóa kỳ KPI',
          );
          if (ok) setUnlockTarget(null);
        }}
      />

      <ConfirmDialog
        open={!!deletePeriodTarget}
        title="Xóa kỳ KPI"
        message={
          <>
            Bạn có chắc muốn xóa kỳ <b>{deletePeriodTarget?.name}</b>? Các chỉ tiêu đã phân bổ của kỳ cũng sẽ
            bị xóa.
          </>
        }
        danger
        confirmLabel="Xóa kỳ"
        loading={busy}
        onCancel={() => setDeletePeriodTarget(null)}
        onConfirm={async () => {
          if (!deletePeriodTarget) return;
          const ok = await runAction(
            () => api.delete(`/kpi/periods/${deletePeriodTarget.id}`),
            'Đã xóa kỳ KPI',
          );
          if (ok) setDeletePeriodTarget(null);
        }}
      />

      <ConfirmDialog
        open={!!deleteYearTarget}
        title="Xóa KPI năm"
        message={
          <>
            Bạn có chắc muốn xóa KPI năm <b>{deleteYearTarget?.name}</b>? Chỉ có thể xóa khi năm không còn kỳ
            KPI nào.
          </>
        }
        danger
        confirmLabel="Xóa năm"
        loading={busy}
        onCancel={() => setDeleteYearTarget(null)}
        onConfirm={async () => {
          if (!deleteYearTarget) return;
          const ok = await runAction(
            () => api.delete(`/kpi/years/${deleteYearTarget.id}`),
            'Đã xóa KPI năm',
          );
          if (ok) {
            setDeleteYearTarget(null);
            setSelectedYearId('');
          }
        }}
      />
    </div>
  );
}

function YearFormModal({
  open,
  year,
  years,
  onClose,
  onSaved,
}: {
  open: boolean;
  year: KpiYear | null;
  years: KpiYear[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    year: new Date().getFullYear(),
    totalTarget: '',
    note: '',
  });

  useEffect(() => {
    if (!open) return;
    setError('');
    if (year) {
      setForm({
        name: year.name,
        year: year.year,
        totalTarget: String(Number(year.totalTarget)),
        note: year.note ?? '',
      });
    } else {
      const nextYear = years.length ? Math.max(...years.map((y) => y.year)) + 1 : new Date().getFullYear();
      setForm({ name: `KPI năm ${nextYear}`, year: nextYear, totalTarget: '', note: '' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, year]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!form.name.trim()) {
      setError('Vui lòng nhập tên KPI năm');
      return;
    }
    if (!form.totalTarget || Number(form.totalTarget) < 0) {
      setError('Vui lòng nhập chỉ tiêu doanh thu hợp lệ');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        year: Number(form.year),
        totalTarget: Number(form.totalTarget),
        note: form.note.trim() || undefined,
      };
      if (year) {
        const { year: _year, ...rest } = payload;
        void _year;
        await api.patch(`/kpi/years/${year.id}`, rest);
        toast.success('Cập nhật KPI năm thành công');
      } else {
        await api.post('/kpi/years', payload);
        toast.success('Thêm KPI năm thành công');
      }
      onSaved();
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={year ? `Cập nhật KPI năm ${year.year}` : 'Thêm KPI năm'}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button loading={saving} onClick={submit}>
            {year ? 'Lưu thay đổi' : 'Thêm KPI năm'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-3">
        {error ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        ) : null}
        <Field label="Tên KPI năm" required>
          <Input value={form.name} onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Năm" required>
            <Input
              type="number"
              value={form.year}
              disabled={!!year}
              onChange={(e) => setForm((c) => ({ ...c, year: Number(e.target.value) }))}
            />
          </Field>
          <Field label="Chỉ tiêu doanh thu (VND)" required>
            <Input
              type="text"
              inputMode="numeric"
              value={formatAmountInput(form.totalTarget)}
              onChange={(e) => setForm((c) => ({ ...c, totalTarget: amountDigits(e.target.value) }))}
            />
          </Field>
        </div>
        <Field label="Ghi chú">
          <Textarea
            value={form.note}
            onChange={(e) => setForm((c) => ({ ...c, note: e.target.value }))}
          />
        </Field>
      </form>
    </Modal>
  );
}

function PeriodFormModal({
  open,
  year,
  period,
  onClose,
  onSaved,
}: {
  open: boolean;
  year: KpiYear;
  period: KpiPeriod | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    startDate: '',
    endDate: '',
    targetAmount: '',
    note: '',
  });

  useEffect(() => {
    if (!open) return;
    setError('');
    if (period) {
      setForm({
        name: period.name,
        startDate: dateInputValue(period.startDate),
        endDate: dateInputValue(period.endDate),
        targetAmount: String(Number(period.targetAmount)),
        note: period.note ?? '',
      });
    } else {
      setForm({
        name: '',
        startDate: `${year.year}-01-01`,
        endDate: `${year.year}-12-31`,
        targetAmount: '',
        note: '',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, period, year]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!form.name.trim()) {
      setError('Vui lòng nhập tên kỳ KPI');
      return;
    }
    if (!form.startDate || !form.endDate) {
      setError('Vui lòng chọn ngày bắt đầu và kết thúc');
      return;
    }
    if (form.startDate > form.endDate) {
      setError('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc');
      return;
    }
    if (form.targetAmount === '' || Number(form.targetAmount) < 0) {
      setError('Vui lòng nhập chỉ tiêu kỳ hợp lệ');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        kpiYearId: year.id,
        name: form.name.trim(),
        startDate: form.startDate,
        endDate: form.endDate,
        targetAmount: Number(form.targetAmount),
        note: form.note.trim() || undefined,
      };
      if (period) {
        const { kpiYearId: _id, ...rest } = payload;
        void _id;
        await api.patch(`/kpi/periods/${period.id}`, rest);
        toast.success('Cập nhật kỳ KPI thành công');
      } else {
        await api.post('/kpi/periods', payload);
        toast.success('Thêm kỳ KPI thành công');
      }
      onSaved();
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={period ? `Cập nhật kỳ ${period.name}` : 'Thêm kỳ KPI'}
      description={`Kỳ KPI thuộc năm ${year.year}. Khoảng ngày có thể tùy chỉnh, không cần trùng tháng.`}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button loading={saving} onClick={submit}>
            {period ? 'Lưu thay đổi' : 'Thêm kỳ KPI'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-3">
        {error ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        ) : null}
        {!period ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2">
            <span className="mr-1 text-xs font-semibold text-slate-500">Chọn nhanh theo tháng:</span>
            {[10, 11, 12].map((month) => (
              <button
                key={month}
                type="button"
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:border-brand-300 hover:text-brand-700"
                onClick={() => {
                  const monthText = String(month).padStart(2, '0');
                  const lastDay = new Date(year.year, month, 0).getDate();
                  setForm((current) => ({
                    ...current,
                    name: `Tháng ${monthText}/${year.year}`,
                    startDate: `${year.year}-${monthText}-01`,
                    endDate: `${year.year}-${monthText}-${String(lastDay).padStart(2, '0')}`,
                  }));
                }}
              >
                Tháng {month}
              </button>
            ))}
          </div>
        ) : null}
        <Field label="Tên kỳ KPI" required>
          <Input
            value={form.name}
            onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))}
            placeholder="VD: Kỳ tuyển sinh 10/01 - 10/02"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Từ ngày" required>
            <Input
              type="date"
              value={form.startDate}
              onChange={(e) => setForm((c) => ({ ...c, startDate: e.target.value }))}
            />
          </Field>
          <Field label="Đến ngày" required>
            <Input
              type="date"
              value={form.endDate}
              onChange={(e) => setForm((c) => ({ ...c, endDate: e.target.value }))}
            />
          </Field>
        </div>
        <Field label="Chỉ tiêu doanh thu kỳ (VND)" required>
          <Input
            type="text"
            inputMode="numeric"
            value={formatAmountInput(form.targetAmount)}
            onChange={(e) => setForm((c) => ({ ...c, targetAmount: amountDigits(e.target.value) }))}
          />
        </Field>
        <Field label="Ghi chú">
          <Textarea
            value={form.note}
            onChange={(e) => setForm((c) => ({ ...c, note: e.target.value }))}
          />
        </Field>
      </form>
    </Modal>
  );
}

function TargetsModal({
  open,
  period,
  teams,
  employees,
  readOnly,
  onClose,
  onSaved,
}: {
  open: boolean;
  period: KpiPeriod;
  teams: Team[];
  employees: EmployeeOption[];
  readOnly: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [amounts, setAmounts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    const initial: Record<string, string> = {};
    for (const target of period.targets ?? []) {
      const key = target.employeeId ? `e:${target.employeeId}` : `t:${target.teamId}`;
      initial[key] = String(Number(target.amount));
    }
    setAmounts(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, period]);

  const total = Object.values(amounts).reduce((sum, value) => sum + (Number(value) || 0), 0);
  const targetTotal = Number(period.targetAmount);
  const diff = total - targetTotal;

  const submit = async () => {
    setSaving(true);
    try {
      const targets = Object.entries(amounts)
        .map(([key, value]) => ({ key, amount: Number(value) || 0 }))
        .filter((item) => item.amount > 0)
        .map((item) => {
          const [kind, id] = item.key.split(':');
          return kind === 'e'
            ? { employeeId: id, amount: item.amount }
            : { teamId: id, amount: item.amount };
        });
      await api.put(`/kpi/periods/${period.id}/targets`, { targets });
      toast.success('Đã lưu phân bổ chỉ tiêu');
      onSaved();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const setValue = (key: string, value: string) =>
    setAmounts((current) => ({ ...current, [key]: value }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Phân bổ chỉ tiêu - ${period.name}`}
      description={`Chỉ tiêu kỳ: ${formatCurrency(period.targetAmount)}. Nhập chỉ tiêu cho từng nhóm hoặc nhân viên.`}
      size="xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {readOnly ? 'Đóng' : 'Hủy'}
          </Button>
          {!readOnly ? (
            <Button loading={saving} onClick={submit}>
              Lưu phân bổ
            </Button>
          ) : null}
        </>
      }
    >
      <div
        className={`mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${
          Math.abs(diff) > 0.5
            ? 'border-amber-200 bg-amber-50 text-amber-700'
            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
        }`}
      >
        <span>
          Đã phân bổ: <b>{formatCurrency(total)}</b> / {formatCurrency(targetTotal)}
        </span>
        <span>{Math.abs(diff) <= 0.5 ? 'Khớp chỉ tiêu kỳ' : `Lệch ${formatCurrency(diff)}`}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div>
          <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Users className="h-4 w-4 text-blue-600" /> Theo nhóm
          </h4>
          {teams.length === 0 ? (
            <p className="text-xs text-slate-500">Chưa có nhóm.</p>
          ) : (
            <div className="space-y-2">
              {teams.map((team) => {
                const key = `t:${team.id}`;
                return (
                  <div key={team.id} className="flex items-center gap-2">
                    <span className="flex-1 truncate text-sm text-slate-700" title={team.name}>
                      {team.name}
                      <span className="ml-1 text-[11px] text-slate-400">({team.code})</span>
                    </span>
                    <Input
                      type="text"
                      inputMode="numeric"
                      className="w-36 text-right"
                      value={formatAmountInput(amounts[key] ?? '')}
                      disabled={readOnly}
                      placeholder="0"
                      onChange={(e) => setValue(key, amountDigits(e.target.value))}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Target className="h-4 w-4 text-violet-600" /> Theo nhân viên
          </h4>
          {employees.length === 0 ? (
            <p className="text-xs text-slate-500">Chưa có nhân viên.</p>
          ) : (
            <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {employees.map((employee) => {
                const key = `e:${employee.id}`;
                return (
                  <div key={employee.id} className="flex items-center gap-2">
                    <span className="flex-1 truncate text-sm text-slate-700" title={employee.fullName}>
                      {employee.fullName}
                      <span className="ml-1 text-[11px] text-slate-400">({employee.code})</span>
                    </span>
                    <Input
                      type="text"
                      inputMode="numeric"
                      className="w-36 text-right"
                      value={formatAmountInput(amounts[key] ?? '')}
                      disabled={readOnly}
                      placeholder="0"
                      onChange={(e) => setValue(key, amountDigits(e.target.value))}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

function HistoryModal({ period, onClose }: { period: KpiPeriod; onClose: () => void }) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['kpi-history', period.id],
    queryFn: () =>
      api.get<AuditLog[]>(`/kpi/periods/${period.id}/history`).then((r) => r.data),
  });

  return (
    <Modal open onClose={onClose} title={`Lịch sử thay đổi - ${period.name}`} size="lg">
      {isLoading ? (
        <LoadingBlock />
      ) : isError ? (
        <ErrorBlock message={getErrorMessage(error)} onRetry={() => refetch()} />
      ) : !data || data.length === 0 ? (
        <EmptyState icon={History} title="Chưa có lịch sử thay đổi" />
      ) : (
        <ol className="relative space-y-3 border-l border-slate-200 pl-4">
          {data.map((log) => (
            <li key={log.id} className="relative">
              <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-brand-500" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-800">
                  {actionLabel(log.action)}
                  {log.actorName ? <span className="font-normal text-slate-500"> • {log.actorName}</span> : null}
                </span>
                <span className="text-xs text-slate-400">{formatDateTime(log.createdAt)}</span>
              </div>
              {log.after ? (
                <pre className="mt-1 max-h-24 overflow-auto rounded-lg bg-slate-50 p-2 text-[11px] text-slate-500">
                  {JSON.stringify(log.after, null, 2)}
                </pre>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </Modal>
  );
}
