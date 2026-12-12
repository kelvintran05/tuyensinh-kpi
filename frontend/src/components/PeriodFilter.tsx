import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarRange, Filter, RotateCcw } from 'lucide-react';
import { api } from '../api/client';
import type { AnalyticsFilters, EmployeeOption, KpiPeriod, ReportOptions, Team } from '../lib/types';
import { currentYear, todayInput } from '../lib/format';
import { Button, Field, Input, Select } from './ui';
import { useAuth } from '../contexts/AuthContext';

interface PeriodFilterProps {
  value: AnalyticsFilters;
  onChange: (value: AnalyticsFilters) => void;
  showLevel?: boolean;
  compact?: boolean;
}

export default function PeriodFilter({ value, onChange }: PeriodFilterProps) {
  const { isManager } = useAuth();
  const { data: options } = useQuery({
    queryKey: ['report-options'],
    queryFn: () => api.get<ReportOptions>('/reports/options').then((r) => r.data),
  });
  const { data: employees } = useQuery({
    queryKey: ['employee-options'],
    queryFn: () => api.get<EmployeeOption[]>('/employees/options').then((r) => r.data),
  });
  const { data: teams } = useQuery({
    queryKey: ['teams'],
    queryFn: () => api.get<Team[]>('/teams').then((r) => r.data),
  });
  const { data: periods } = useQuery({
    queryKey: ['kpi-periods-year', value.year],
    queryFn: () => api.get<KpiPeriod[]>('/kpi/periods', { params: { year: value.year } }).then((r) => r.data),
    enabled: !!value.year,
  });

  const years = Array.from(
    new Set([currentYear(), ...(options?.years.map((y) => y.year) ?? []), value.year]),
  ).sort((a, b) => b - a);

  useEffect(() => {
    if (value.mode === 'period' && !value.periodId && periods?.length) {
      onChange({ ...value, periodId: periods[0].id });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value.mode, value.periodId, periods]);

  useEffect(() => {
    if (isManager && !value.teamId && teams?.length === 1) {
      onChange({ ...value, teamId: teams[0].id });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isManager, teams]);

  const changeYear = (year: number) => {
    onChange({
      ...value,
      year,
      mode: 'year',
      periodId: undefined,
      from: undefined,
      to: undefined,
    });
  };

  const setMode = (mode: AnalyticsFilters['mode']) => {
    if (mode === 'custom') {
      onChange({
        ...value,
        mode,
        periodId: undefined,
        from: value.from ?? `${value.year}-01-01`,
        to: value.to ?? todayInput(),
      });
      return;
    }
    if (mode === 'period') {
      onChange({ ...value, mode, periodId: value.periodId ?? periods?.[0]?.id });
      return;
    }
    onChange({ ...value, mode, periodId: undefined, from: undefined, to: undefined });
  };

  return (
    <div className="card mb-5 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Filter className="h-4 w-4 text-brand-600" />
          Bộ lọc kỳ & phạm vi
        </div>
        <Button
          variant="ghost"
          size="sm"
          icon={RotateCcw}
          onClick={() =>
            onChange({
              year: currentYear(),
              mode: 'year',
              employeeId: undefined,
              teamId: undefined,
              educationType: undefined,
              course: undefined,
            })
          }
        >
          Đặt lại
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Field label="Năm">
          <Select value={value.year} onChange={(e) => changeYear(Number(e.target.value))}>
            {years.map((year) => (
              <option key={year} value={year}>
                Năm {year}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Cách xem kỳ" className="sm:col-span-2">
          <div className="flex h-[38px] rounded-lg border border-slate-300 bg-slate-50 p-0.5">
            {[
              { key: 'year', label: 'Cả năm' },
              { key: 'period', label: 'Theo kỳ KPI' },
              { key: 'custom', label: 'Khoảng ngày' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setMode(item.key as AnalyticsFilters['mode'])}
                className={`flex-1 rounded-md px-2 text-xs font-semibold transition ${
                  value.mode === item.key
                    ? 'bg-white text-brand-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </Field>

        {value.mode === 'period' ? (
          <Field label="Kỳ KPI" className="sm:col-span-2">
            <Select
              value={value.periodId ?? ''}
              onChange={(e) => onChange({ ...value, periodId: e.target.value || undefined })}
            >
              <option value="">-- Chọn kỳ KPI --</option>
              {periods?.map((period) => (
                <option key={period.id} value={period.id}>
                  {period.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}

        {value.mode === 'custom' ? (
          <>
            <Field label="Từ ngày">
              <Input
                type="date"
                value={value.from ?? ''}
                onChange={(e) => onChange({ ...value, from: e.target.value })}
              />
            </Field>
            <Field label="Đến ngày">
              <Input
                type="date"
                value={value.to ?? ''}
                onChange={(e) => onChange({ ...value, to: e.target.value })}
              />
            </Field>
          </>
        ) : null}

        {value.mode !== 'period' ? (
          <div className="flex items-end pb-1 text-xs text-slate-400 sm:col-span-2">
            <CalendarRange className="mr-1.5 h-4 w-4" />
            {value.mode === 'custom'
              ? 'Kỳ tùy chỉnh có thể không trùng tháng dương lịch (VD: 10/01 → 10/02).'
              : 'Toàn bộ kết quả trong năm đã chọn.'}
          </div>
        ) : null}

        <Field label="Nhân viên">
          <Select
            value={value.employeeId ?? ''}
            onChange={(e) => onChange({ ...value, employeeId: e.target.value || undefined })}
          >
            <option value="">Tất cả nhân viên</option>
            {employees?.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.fullName} ({employee.code})
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Nhóm / Phòng">
          <Select
            value={value.teamId ?? ''}
            onChange={(e) => onChange({ ...value, teamId: e.target.value || undefined })}
          >
            <option value="">Tất cả nhóm</option>
            {teams?.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Hệ đào tạo">
          <Select
            value={value.educationType ?? ''}
            onChange={(e) => onChange({ ...value, educationType: e.target.value || undefined })}
          >
            <option value="">Tất cả hệ</option>
            {options?.educationTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Khóa học / Ngành">
          <Select
            value={value.course ?? ''}
            onChange={(e) => onChange({ ...value, course: e.target.value || undefined })}
          >
            <option value="">Tất cả khóa</option>
            {options?.courses.map((course) => (
              <option key={course} value={course}>
                {course}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </div>
  );
}
