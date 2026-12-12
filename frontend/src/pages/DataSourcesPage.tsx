import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Database, Pencil, Plus, RotateCcw, Search, Trash2, Users, Wallet } from 'lucide-react';
import { api, getErrorMessage } from '../api/client';
import type { EmployeeOption, SourceDataSummary, Team } from '../lib/types';
import { formatCurrency, formatDate, formatNumber } from '../lib/format';
import {
  Badge,
  Button,
  EmptyState,
  ErrorBlock,
  Input,
  LoadingBlock,
  PageHeader,
  SectionCard,
  Select,
  TableWrap,
} from '../components/ui';
import { ConfirmDialog } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

export default function DataSourcesPage() {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [employeeId, setEmployeeId] = useState('');
  const [teamId, setTeamId] = useState('');
  const [source, setSource] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; fullName: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const params = useMemo(
    () => ({
      ...(employeeId ? { employeeId } : {}),
      ...(teamId ? { teamId } : {}),
      ...(source ? { source } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
    }),
    [employeeId, teamId, source, from, to],
  );

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['customer-source-summary', params],
    queryFn: () =>
      api
        .get<SourceDataSummary>('/customers/source-summary', { params })
        .then((response) => response.data),
  });
  const { data: employees } = useQuery({
    queryKey: ['employee-options'],
    queryFn: () =>
      api.get<EmployeeOption[]>('/employees/options').then((response) => response.data),
  });
  const { data: teams } = useQuery({
    queryKey: ['teams'],
    queryFn: () => api.get<Team[]>('/teams').then((response) => response.data),
  });

  const filteredCustomers = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return data?.customers ?? [];
    return (data?.customers ?? []).filter((customer) =>
      [customer.code, customer.fullName, customer.phone, customer.course, customer.source]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword)),
    );
  }, [data, search]);

  const reset = () => {
    setEmployeeId('');
    setTeamId('');
    setSource('');
    setFrom('');
    setTo('');
    setSearch('');
  };

  return (
    <div>
      <PageHeader
        title="Nguồn dữ liệu khách hàng"
        description="Tổng hợp khách hàng theo nguồn tiếp cận, nhân viên và thời gian ghi nhận."
        actions={
          <>
            <Button icon={Plus} onClick={() => navigate('/customers')}>
              Thêm khách hàng
            </Button>
            <Button variant="secondary" icon={RotateCcw} onClick={reset}>
              Đặt lại
            </Button>
          </>
        }
      />

      <div className="card mb-5 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select value={employeeId} onChange={(event) => setEmployeeId(event.target.value)}>
            <option value="">Tất cả nhân viên</option>
            {employees?.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.fullName} ({employee.code})
              </option>
            ))}
          </Select>
          <Select value={teamId} onChange={(event) => setTeamId(event.target.value)}>
            <option value="">Tất cả nhóm</option>
            {teams?.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </Select>
          <Input
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            aria-label="Từ ngày"
          />
          <Input
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
            aria-label="Đến ngày"
          />
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm khách hàng..."
            />
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="card">
          <LoadingBlock label="Đang tổng hợp nguồn dữ liệu..." />
        </div>
      ) : isError || !data ? (
        <div className="card">
          <ErrorBlock message={getErrorMessage(error)} onRetry={() => refetch()} />
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="card p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-slate-500">Tổng khách hàng</span>
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {formatNumber(data.totals.customerCount)}
              </p>
            </div>
            <div className="card p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-slate-500">Số nguồn</span>
                <Database className="h-5 w-5 text-violet-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {formatNumber(data.totals.sourceCount)}
              </p>
            </div>
            <div className="card p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-slate-500">Doanh thu</span>
                <Wallet className="h-5 w-5 text-emerald-600" />
              </div>
              <p className="mt-2 text-xl font-bold text-emerald-700">
                {formatCurrency(data.totals.revenue)}
              </p>
            </div>
          </div>

          <SectionCard title="Tổng hợp theo nguồn" description="Chọn nguồn để xem danh sách khách tương ứng">
            {data.sources.length === 0 ? (
              <EmptyState title="Chưa có dữ liệu nguồn" />
            ) : (
              <TableWrap>
                <thead className="bg-slate-50">
                  <tr>
                    <th className="table-th">Nguồn dữ liệu</th>
                    <th className="table-th text-right">Số khách</th>
                    <th className="table-th text-right">Đã chuyển đổi</th>
                    <th className="table-th text-right">Doanh thu</th>
                    <th className="table-th text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.sources.map((row) => (
                    <tr key={row.source} className={source === row.source ? 'bg-brand-50' : 'hover:bg-slate-50'}>
                      <td className="table-td font-semibold text-slate-800">{row.source}</td>
                      <td className="table-td text-right">{formatNumber(row.customerCount)}</td>
                      <td className="table-td text-right">{formatNumber(row.convertedCount)}</td>
                      <td className="table-td text-right font-semibold text-emerald-700">
                        {formatCurrency(row.revenue)}
                      </td>
                      <td className="table-td text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setSource(
                              source === row.source ||
                                (row.source === 'Chưa xác định' && source === '__unknown')
                                ? ''
                                : row.source === 'Chưa xác định'
                                  ? '__unknown'
                                  : row.source,
                            )
                          }
                        >
                          {source === row.source ? 'Bỏ lọc' : 'Xem khách'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
          </SectionCard>

          <SectionCard
            title="Danh sách khách theo nguồn"
            description={source ? `Nguồn đang chọn: ${source}` : 'Tất cả nguồn dữ liệu'}
            actions={
              source ? (
                <Badge color="blue">
                  {formatNumber(filteredCustomers.length)} khách
                </Badge>
              ) : null
            }
          >
            {filteredCustomers.length === 0 ? (
              <EmptyState title="Không có khách hàng phù hợp" />
            ) : (
              <TableWrap>
                <thead className="bg-slate-50">
                  <tr>
                    <th className="table-th sticky left-0 z-20 min-w-[116px] border-r border-slate-200 bg-slate-50">
                      Thao tác
                    </th>
                    <th className="table-th">Mã KH</th>
                    <th className="table-th">Khách hàng</th>
                    <th className="table-th">Số điện thoại</th>
                    <th className="table-th">Email</th>
                    <th className="table-th">Địa chỉ</th>
                    <th className="table-th">Nguồn</th>
                    <th className="table-th">Nhân viên</th>
                    <th className="table-th">Khóa học</th>
                    <th className="table-th">Ngày ghi nhận</th>
                    <th className="table-th text-right">Đã thu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCustomers.map((customer) => (
                    <tr key={customer.id} className="hover:bg-slate-50">
                      <td className="table-td sticky left-0 z-10 border-r border-slate-100 bg-white">
                        <div className="flex justify-start gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={Pencil}
                            onClick={() =>
                              navigate('/customers', { state: { editCustomerId: customer.id } })
                            }
                          >
                            Sửa
                          </Button>
                          {isAdmin ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={Trash2}
                              className="text-rose-600 hover:bg-rose-50"
                              onClick={() =>
                                setDeleteTarget({ id: customer.id, fullName: customer.fullName })
                              }
                            >
                              Xóa
                            </Button>
                          ) : null}
                        </div>
                      </td>
                      <td className="table-td font-mono text-xs text-slate-500">{customer.code}</td>
                      <td className="table-td font-semibold text-slate-800">{customer.fullName}</td>
                      <td className="table-td">{customer.phone || '—'}</td>
                      <td className="table-td">{customer.email || '—'}</td>
                      <td className="table-td min-w-[180px] whitespace-normal">{customer.address || '—'}</td>
                      <td className="table-td">
                        <Badge color="slate">{customer.source?.trim() || 'Chưa xác định'}</Badge>
                      </td>
                      <td className="table-td">{customer.employee.fullName}</td>
                      <td className="table-td">{customer.course || '—'}</td>
                      <td className="table-td">{formatDate(customer.registeredAt)}</td>
                      <td className="table-td text-right font-semibold text-emerald-700">
                        {formatCurrency(customer.totalCollected)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
          </SectionCard>
        </div>
      )}
      <ConfirmDialog
        open={!!deleteTarget}
        title="Xóa khách hàng"
        message={
          <>
            Bạn có chắc muốn xóa khách hàng <b>{deleteTarget?.fullName}</b>? Thao tác này không thể hoàn tác.
          </>
        }
        danger
        confirmLabel="Xóa khách"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await api.delete(`/customers/${deleteTarget.id}`);
            toast.success('Đã xóa khách hàng');
            setDeleteTarget(null);
            await refetch();
          } catch (error) {
            toast.error(getErrorMessage(error));
          } finally {
            setDeleting(false);
          }
        }}
      />
    </div>
  );
}
