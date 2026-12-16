import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { api, getErrorMessage } from '../api/client';
import type {
  AnalyticsFilters,
  ConsultationLevel,
  Customer,
  CustomerStatus,
  EmployeeOption,
  Paginated,
  Payment,
  ReportOptions,
  Team,
} from '../lib/types';
import {
  dateInputValue,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  customerStatusLabel,
  todayInput,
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
  LevelBadge,
  LoadingBlock,
  Modal,
  PageHeader,
  Pagination,
  Select,
  TableWrap,
  Textarea,
} from '../components/ui';

interface CustomerQuery {
  page: number;
  pageSize: number;
  search: string;
  employeeId: string;
  teamId: string;
  educationType: string;
  course: string;
  levelId: string;
  status: string;
  from: string;
  to: string;
  sortBy: 'registeredAt' | 'fullName' | 'createdAt' | 'code' | 'phone';
  sortOrder: 'asc' | 'desc';
}

const EMPTY_QUERY: CustomerQuery = {
  page: 1,
  pageSize: 20,
  search: '',
  employeeId: '',
  teamId: '',
  educationType: '',
  course: '',
  levelId: '',
  status: '',
  from: '',
  to: '',
  sortBy: 'registeredAt',
  sortOrder: 'desc',
};

const STATUS_OPTIONS: { value: CustomerStatus; label: string }[] = [
  { value: 'ACTIVE', label: 'Đang theo dõi' },
  { value: 'CONVERTED', label: 'Đã chuyển đổi' },
  { value: 'LOST', label: 'Không tiếp tục' },
];

export default function CustomersPage() {
  const { user, isAdmin, isManager } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();

  const [query, setQuery] = useState<CustomerQuery>(EMPTY_QUERY);
  const [searchInput, setSearchInput] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const customerId = (location.state as { editCustomerId?: string } | null)?.editCustomerId;
    if (!customerId) return;
    api
      .get<Customer>(`/customers/${customerId}`)
      .then((response) => {
        setEditing(response.data);
        setFormOpen(true);
        window.history.replaceState({}, document.title);
      })
      .catch((error) => toast.error(getErrorMessage(error)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery((current) => (current.search === searchInput ? current : { ...current, search: searchInput, page: 1 }));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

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

  const params = useMemo(() => {
    const result: Record<string, string | number> = {
      page: query.page,
      pageSize: query.pageSize,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    };
    for (const key of [
      'search',
      'employeeId',
      'teamId',
      'educationType',
      'course',
      'levelId',
      'status',
      'from',
      'to',
    ] as const) {
      if (query[key]) result[key] = query[key];
    }
    return result;
  }, [query]);

  const listQuery = useQuery({
    queryKey: ['customers', params],
    queryFn: () => api.get<Paginated<Customer>>('/customers', { params }).then((r) => r.data),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['customers'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    queryClient.invalidateQueries({ queryKey: ['report-options'] });
  };

  const deleteCustomer = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/customers/${deleteTarget.id}`);
      toast.success('Đã xóa khách hàng');
      setDeleteTarget(null);
      refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  const toggleSort = (field: CustomerQuery['sortBy']) => {
    setQuery((current) => ({
      ...current,
      sortBy: field,
      sortOrder: current.sortBy === field && current.sortOrder === 'desc' ? 'asc' : 'desc',
      page: 1,
    }));
  };

  const sortIcon = (field: CustomerQuery['sortBy']) =>
    query.sortBy === field ? (
      query.sortOrder === 'desc' ? (
        <ChevronDown className="ml-1 inline h-3 w-3" />
      ) : (
        <ChevronUp className="ml-1 inline h-3 w-3" />
      )
    ) : null;

  const activeFilterCount = Object.entries(query).filter(
    ([key, value]) =>
      !['page', 'pageSize', 'sortBy', 'sortOrder'].includes(key) && value !== '' && value !== undefined,
  ).length;

  return (
    <div>
      <PageHeader
        title="Khách hàng tiềm năng"
        description="Quản lý thông tin khách hàng, mức độ tư vấn, khoản thu và lịch sử chuyển giao."
        actions={
          <Button
            icon={UserPlus}
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            Thêm khách hàng
          </Button>
        }
      />

      <div className="card mb-4 p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Tìm theo mã, tên, số điện thoại, CCCD..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <Badge color="slate">{activeFilterCount} bộ lọc</Badge>
          {activeFilterCount > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchInput('');
                setQuery(EMPTY_QUERY);
              }}
            >
              Xóa bộ lọc
            </Button>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <Select
            value={query.employeeId}
            onChange={(e) => setQuery((q) => ({ ...q, employeeId: e.target.value, page: 1 }))}
            aria-label="Nhân viên"
          >
            <option value="">Tất cả nhân viên</option>
            {employees?.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.fullName}
              </option>
            ))}
          </Select>
          <Select
            value={query.teamId}
            onChange={(e) => setQuery((q) => ({ ...q, teamId: e.target.value, page: 1 }))}
            aria-label="Nhóm"
          >
            <option value="">Tất cả nhóm</option>
            {teams?.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </Select>
          <Select
            value={query.educationType}
            onChange={(e) => setQuery((q) => ({ ...q, educationType: e.target.value, page: 1 }))}
            aria-label="Hệ đào tạo"
          >
            <option value="">Tất cả hệ</option>
            {options?.educationTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </Select>
          <Select
            value={query.course}
            onChange={(e) => setQuery((q) => ({ ...q, course: e.target.value, page: 1 }))}
            aria-label="Khóa học"
          >
            <option value="">Tất cả khóa</option>
            {options?.courses.map((course) => (
              <option key={course} value={course}>
                {course}
              </option>
            ))}
          </Select>
          <Select
            value={query.levelId}
            onChange={(e) => setQuery((q) => ({ ...q, levelId: e.target.value, page: 1 }))}
            aria-label="Mức tư vấn"
          >
            <option value="">Tất cả mức</option>
            {options?.levels.map((level) => (
              <option key={level.id} value={level.id}>
                {level.code} - {level.name}
              </option>
            ))}
          </Select>
          <Select
            value={query.status}
            onChange={(e) => setQuery((q) => ({ ...q, status: e.target.value, page: 1 }))}
            aria-label="Trạng thái"
          >
            <option value="">Tất cả trạng thái</option>
            {STATUS_OPTIONS.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </Select>
          <div className="col-span-2 flex items-center gap-2 sm:col-span-3 lg:col-span-2">
            <Input
              type="date"
              value={query.from}
              onChange={(e) => setQuery((q) => ({ ...q, from: e.target.value, page: 1 }))}
              aria-label="Từ ngày ghi nhận"
            />
            <span className="text-xs text-slate-400">→</span>
            <Input
              type="date"
              value={query.to}
              onChange={(e) => setQuery((q) => ({ ...q, to: e.target.value, page: 1 }))}
              aria-label="Đến ngày ghi nhận"
            />
          </div>
          <div className="col-span-2 flex items-center gap-2 sm:col-span-3 lg:col-span-4">
            <span className="text-xs text-slate-500">Hiển thị</span>
            <Select
              className="w-24"
              value={query.pageSize}
              onChange={(e) => setQuery((q) => ({ ...q, pageSize: Number(e.target.value), page: 1 }))}
            >
              {[10, 20, 50, 100].map((size) => (
                <option key={size} value={size}>
                  {size} dòng
                </option>
              ))}
            </Select>
            <span className="text-xs text-slate-400">Sắp xếp theo cột có mũi tên</span>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        {listQuery.isLoading ? (
          <LoadingBlock />
        ) : listQuery.isError ? (
          <ErrorBlock message={getErrorMessage(listQuery.error)} onRetry={() => listQuery.refetch()} />
        ) : !listQuery.data || listQuery.data.data.length === 0 ? (
          <EmptyState
            title="Không có khách hàng phù hợp"
            description="Thử thay đổi bộ lọc hoặc thêm khách hàng mới."
            action={
              <Button
                icon={Plus}
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                Thêm khách hàng
              </Button>
            }
          />
        ) : (
          <>
            <TableWrap>
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-th cursor-pointer" onClick={() => toggleSort('code')}>
                    Mã KH {sortIcon('code')}
                  </th>
                  <th className="table-th cursor-pointer" onClick={() => toggleSort('fullName')}>
                    Khách hàng {sortIcon('fullName')}
                  </th>
                  <th className="table-th cursor-pointer" onClick={() => toggleSort('phone')}>
                    Số điện thoại {sortIcon('phone')}
                  </th>
                  <th className="table-th">Nhân viên</th>
                  <th className="table-th">Khóa học / Hệ</th>
                  <th className="table-th">Mức tư vấn</th>
                  <th className="table-th cursor-pointer" onClick={() => toggleSort('registeredAt')}>
                    Ngày ghi nhận {sortIcon('registeredAt')}
                  </th>
                  <th className="table-th text-right">Tổng thực thu</th>
                  <th className="table-th">Trạng thái</th>
                  <th className="table-th text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {listQuery.data.data.map((customer) => (
                  <tr key={customer.id} className="hover:bg-slate-50/70">
                    <td className="table-td font-mono text-xs text-slate-500">{customer.code}</td>
                    <td className="table-td">
                      <button
                        onClick={() => setDetailId(customer.id)}
                        className="text-left font-semibold text-slate-800 hover:text-brand-700"
                      >
                        {customer.fullName}
                      </button>
                      {customer.identityNumber ? (
                        <div className="text-[11px] text-slate-400">CCCD: {customer.identityNumber}</div>
                      ) : null}
                    </td>
                    <td className="table-td">{customer.phone}</td>
                    <td className="table-td">{customer.employee.fullName}</td>
                    <td className="table-td">
                      <div className="max-w-[180px] truncate">{customer.course ?? '—'}</div>
                      <div className="text-[11px] text-slate-400">{customer.educationType ?? '—'}</div>
                    </td>
                    <td className="table-td">
                      <LevelBadge
                        code={customer.consultationLevel?.code}
                        name={customer.consultationLevel?.name}
                        color={customer.consultationLevel?.color}
                      />
                    </td>
                    <td className="table-td text-slate-500">{formatDate(customer.registeredAt)}</td>
                    <td className="table-td text-right">
                      <div className="font-semibold text-emerald-700">
                        {formatCurrency(customer.totalCollected ?? 0)}
                      </div>
                      <div className="text-[11px] text-slate-400">{customer.paymentCount ?? 0} khoản</div>
                    </td>
                    <td className="table-td">
                      <Badge
                        color={
                          customer.status === 'CONVERTED' ? 'green' : customer.status === 'LOST' ? 'red' : 'slate'
                        }
                      >
                        {customerStatusLabel(customer.status)}
                      </Badge>
                    </td>
                    <td className="table-td text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => setDetailId(customer.id)}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-700"
                          title="Xem chi tiết"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() =>
                            navigate('/payments', { state: { customerId: customer.id } })
                          }
                          className="rounded-md p-1.5 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
                          title="Ghi nhận khoản thu"
                        >
                          <Wallet className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => {
                            setEditing(customer);
                            setFormOpen(true);
                          }}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-amber-50 hover:text-amber-700"
                          title="Sửa"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {isAdmin ? (
                          <button
                            onClick={() => setDeleteTarget(customer)}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                            title="Xóa"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <Pagination
              page={listQuery.data.meta.page}
              totalPages={listQuery.data.meta.totalPages}
              total={listQuery.data.meta.total}
              onChange={(page) => setQuery((q) => ({ ...q, page }))}
            />
          </>
        )}
      </div>

      <CustomerFormModal
        open={formOpen}
        customer={editing}
        levels={options?.levels ?? []}
        educationTypes={options?.educationTypes ?? []}
        courses={options?.courses ?? []}
        employees={employees ?? []}
        currentEmployeeId={user?.employeeId ?? null}
        isStaff={user?.role === 'STAFF'}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          refresh();
          if (editing) listQuery.refetch();
        }}
      />

      <CustomerDetailModal
        open={!!detailId}
        customerId={detailId}
        employees={employees ?? []}
        canTransfer={isAdmin || isManager}
        onClose={() => setDetailId(null)}
        onEdit={(customer) => {
          setDetailId(null);
          setEditing(customer);
          setFormOpen(true);
        }}
        onChanged={() => {
          refresh();
          listQuery.refetch();
        }}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Xóa khách hàng"
        message={
          <>
            Bạn có chắc muốn xóa khách hàng <b>{deleteTarget?.fullName}</b> ({deleteTarget?.code})? Thao tác
            này không thể hoàn tác. Khách hàng đã có khoản thu sẽ không thể xóa.
          </>
        }
        danger
        loading={deleting}
        confirmLabel="Xóa khách hàng"
        onConfirm={deleteCustomer}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

interface CustomerFormProps {
  open: boolean;
  customer: Customer | null;
  levels: ConsultationLevel[];
  educationTypes: string[];
  courses: string[];
  employees: EmployeeOption[];
  currentEmployeeId: string | null;
  isStaff: boolean;
  onClose: () => void;
  onSaved: () => void;
}

function CustomerFormModal({
  open,
  customer,
  levels,
  educationTypes,
  courses,
  employees,
  currentEmployeeId,
  isStaff,
  onClose,
  onSaved,
}: CustomerFormProps) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [duplicateWarning, setDuplicateWarning] = useState<string[]>([]);
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    address: '',
    identityNumber: '',
    employeeId: '',
    registeredAt: todayInput(),
    revenueDate: '',
    source: '',
    course: '',
    educationType: '',
    consultationLevelId: '',
    status: 'ACTIVE' as CustomerStatus,
    notes: '',
  });

  useEffect(() => {
    if (!open) return;
    setError('');
    setDuplicateWarning([]);
    if (customer) {
      setForm({
        fullName: customer.fullName,
        phone: customer.phone ?? '',
        email: customer.email ?? '',
        address: customer.address ?? '',
        identityNumber: customer.identityNumber ?? '',
        employeeId: customer.employeeId,
        registeredAt: dateInputValue(customer.registeredAt),
        revenueDate: dateInputValue(customer.revenueDate),
        source: customer.source ?? '',
        course: customer.course ?? '',
        educationType: customer.educationType ?? '',
        consultationLevelId: customer.consultationLevelId ?? '',
        status: customer.status,
        notes: customer.notes ?? '',
      });
    } else {
      setForm({
        fullName: '',
        phone: '',
        email: '',
        address: '',
        identityNumber: '',
        employeeId: isStaff ? currentEmployeeId ?? '' : '',
        registeredAt: todayInput(),
        revenueDate: '',
        source: '',
        course: '',
        educationType: '',
        consultationLevelId: levels[0]?.id ?? '',
        status: 'ACTIVE',
        notes: '',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, customer]);

  const checkDuplicate = async () => {
    if (!form.phone.trim()) return;
    try {
      const res = await api.get<{
        isDuplicate: boolean;
        matches: { code: string; fullName: string; phone: string; employee: { fullName: string } }[];
      }>('/customers/check-duplicate', {
        params: {
          phone: form.phone,
          identityNumber: form.identityNumber || undefined,
          excludeId: customer?.id,
        },
      });
      if (res.data.isDuplicate) {
        setDuplicateWarning(
          res.data.matches.map(
            (match) => `${match.code} - ${match.fullName} (${match.phone}, NV: ${match.employee.fullName})`,
          ),
        );
      } else {
        setDuplicateWarning([]);
      }
    } catch {
      /* bỏ qua lỗi kiểm tra trùng */
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!form.fullName.trim() || !form.phone.trim()) {
      setError('Vui lòng nhập họ tên và số điện thoại khách hàng');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || undefined,
        address: form.address.trim() || undefined,
        identityNumber: form.identityNumber.trim() || undefined,
        employeeId: form.employeeId || undefined,
        registeredAt: form.registeredAt || undefined,
        revenueDate: form.revenueDate || undefined,
        source: form.source || undefined,
        course: form.course.trim() || undefined,
        educationType: form.educationType || undefined,
        consultationLevelId: form.consultationLevelId || undefined,
        status: form.status,
        notes: form.notes.trim() || undefined,
      };
      if (customer) {
        await api.patch(`/customers/${customer.id}`, payload);
        toast.success('Cập nhật khách hàng thành công');
      } else {
        await api.post('/customers', payload);
        toast.success('Thêm khách hàng thành công');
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
      title={customer ? `Cập nhật khách hàng ${customer.code}` : 'Thêm khách hàng mới'}
      description="Mã khách hàng được hệ thống tự sinh. Các trường có dấu * là bắt buộc."
      size="xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button loading={saving} onClick={submit}>
            {customer ? 'Lưu thay đổi' : 'Thêm khách hàng'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {error ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>
        ) : null}

        {duplicateWarning.length > 0 ? (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
            <div className="mb-1 flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-4 w-4" /> Cảnh báo khách hàng trùng
            </div>
            <ul className="list-inside list-disc space-y-0.5 text-xs">
              {duplicateWarning.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Họ tên khách hàng" required>
            <Input
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="VD: Nguyễn Văn A"
            />
          </Field>
          <Field label="Số điện thoại" required>
            <Input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              onBlur={checkDuplicate}
              placeholder="09xxxxxxxx"
            />
          </Field>
          <Field label="Email">
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="khachhang@example.com"
            />
          </Field>
          <Field label="Địa chỉ">
            <Input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Số nhà, đường, phường/xã..."
            />
          </Field>
          <Field label="CCCD / Mã định danh" hint="Dùng để cảnh báo trùng khách hàng">
            <Input
              value={form.identityNumber}
              onChange={(e) => setForm({ ...form, identityNumber: e.target.value })}
              onBlur={checkDuplicate}
            />
          </Field>
          <Field label="Nhân viên phụ trách" required>
            <Select
              value={form.employeeId}
              disabled={isStaff}
              onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
            >
              <option value="">-- Chọn nhân viên --</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.fullName} ({employee.code})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Ngày ghi nhận">
            <Input
              type="date"
              value={form.registeredAt}
              onChange={(e) => setForm({ ...form, registeredAt: e.target.value })}
            />
          </Field>
          <Field label="Ngày tính doanh thu" hint="Nếu bỏ trống, hệ thống dùng ngày thu tiền">
            <Input
              type="date"
              value={form.revenueDate}
              onChange={(e) => setForm({ ...form, revenueDate: e.target.value })}
            />
          </Field>
          <Field label="Nguồn khách hàng">
            <Input
              list="source-options"
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
              placeholder="Facebook, TikTok, Giới thiệu..."
            />
            <datalist id="source-options">
              {['Facebook', 'TikTok', 'Zalo', 'Giới thiệu', 'Walk-in', 'Website'].map((source) => (
                <option key={source} value={source} />
              ))}
            </datalist>
          </Field>
          <Field label="Khóa học / Ngành">
            <Input
              list="course-options"
              value={form.course}
              onChange={(e) => setForm({ ...form, course: e.target.value })}
              placeholder="VD: Kế toán doanh nghiệp"
            />
            <datalist id="course-options">
              {courses.map((course) => (
                <option key={course} value={course} />
              ))}
            </datalist>
          </Field>
          <Field label="Hệ đào tạo">
            <Select
              value={form.educationType}
              onChange={(e) => setForm({ ...form, educationType: e.target.value })}
            >
              <option value="">-- Chọn hệ --</option>
              {educationTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Mức độ tư vấn">
            <Select
              value={form.consultationLevelId}
              onChange={(e) => setForm({ ...form, consultationLevelId: e.target.value })}
            >
              <option value="">-- Chọn mức --</option>
              {levels.map((level) => (
                <option key={level.id} value={level.id}>
                  {level.code} - {level.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Trạng thái">
            <Select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as CustomerStatus })}
            >
              {STATUS_OPTIONS.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Ghi chú" className="sm:col-span-2">
            <Textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Thông tin thêm về nhu cầu, hoàn cảnh, lịch hẹn..."
            />
          </Field>
        </div>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

interface DetailModalProps {
  open: boolean;
  customerId: string | null;
  employees: EmployeeOption[];
  canTransfer: boolean;
  onClose: () => void;
  onEdit: (customer: Customer) => void;
  onChanged: () => void;
}

function CustomerDetailModal({
  open,
  customerId,
  employees,
  canTransfer,
  onClose,
  onEdit,
  onChanged,
}: DetailModalProps) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    paidAt: todayInput(),
    revenueDate: '',
    method: 'Chuyển khoản',
    note: '',
  });
  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [savingPayment, setSavingPayment] = useState(false);
  const [voidTarget, setVoidTarget] = useState<Payment | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferForm, setTransferForm] = useState({ toEmployeeId: '', note: '' });
  const [transferring, setTransferring] = useState(false);

  const detailQuery = useQuery({
    queryKey: ['customer-detail', customerId],
    queryFn: () => api.get<Customer>(`/customers/${customerId}`).then((r) => r.data),
    enabled: open && !!customerId,
  });

  useEffect(() => {
    if (!open) {
      setEditingPaymentId(null);
      setTransferOpen(false);
      setPaymentForm({ amount: '', paidAt: todayInput(), revenueDate: '', method: 'Chuyển khoản', note: '' });
    }
  }, [open]);

  const customer = detailQuery.data;

  const resetPaymentForm = () => {
    setEditingPaymentId(null);
    setPaymentForm({ amount: '', paidAt: todayInput(), revenueDate: '', method: 'Chuyển khoản', note: '' });
  };

  const submitPayment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!customer) return;
    const amount = Number(paymentForm.amount.replace(/[^0-9.]/g, ''));
    if (!amount || amount <= 0) {
      toast.error('Số tiền thu phải lớn hơn 0');
      return;
    }
    setSavingPayment(true);
    try {
      if (editingPaymentId) {
        await api.patch(`/payments/${editingPaymentId}`, {
          amount,
          paidAt: paymentForm.paidAt,
          revenueDate: paymentForm.revenueDate || undefined,
          method: paymentForm.method || undefined,
          note: paymentForm.note || undefined,
        });
        toast.success('Cập nhật khoản thu thành công');
      } else {
        await api.post('/payments', {
          customerId: customer.id,
          amount,
          paidAt: paymentForm.paidAt,
          revenueDate: paymentForm.revenueDate || undefined,
          method: paymentForm.method || undefined,
          note: paymentForm.note || undefined,
        });
        toast.success('Ghi nhận khoản thu thành công');
      }
      resetPaymentForm();
      detailQuery.refetch();
      onChanged();
      queryClient.invalidateQueries({ queryKey: ['payments'] });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSavingPayment(false);
    }
  };

  const voidPayment = async () => {
    if (!voidTarget) return;
    try {
      await api.delete(`/payments/${voidTarget.id}`);
      toast.success('Đã hủy khoản thu');
      setVoidTarget(null);
      detailQuery.refetch();
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const transfer = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!customer || !transferForm.toEmployeeId) return;
    setTransferring(true);
    try {
      await api.post(`/customers/${customer.id}/transfer`, {
        toEmployeeId: transferForm.toEmployeeId,
        note: transferForm.note || undefined,
      });
      toast.success('Đã chuyển giao khách hàng');
      setTransferOpen(false);
      setTransferForm({ toEmployeeId: '', note: '' });
      detailQuery.refetch();
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setTransferring(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={customer ? `Khách hàng ${customer.code}` : 'Chi tiết khách hàng'}
      description={customer ? `${customer.fullName} • ${customer.phone}` : undefined}
      size="2xl"
      footer={
        customer ? (
          <>
            {canTransfer ? (
              <Button variant="secondary" icon={ArrowLeftRight} onClick={() => setTransferOpen((value) => !value)}>
                Chuyển nhân viên
              </Button>
            ) : null}
            <Button variant="secondary" icon={Pencil} onClick={() => onEdit(customer)}>
              Sửa thông tin
            </Button>
            <Button onClick={onClose}>Đóng</Button>
          </>
        ) : null
      }
    >
      {detailQuery.isLoading ? (
        <LoadingBlock />
      ) : detailQuery.isError || !customer ? (
        <ErrorBlock message={getErrorMessage(detailQuery.error)} onRetry={() => detailQuery.refetch()} />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-3">
            <Info label="Nhân viên phụ trách" value={customer.employee.fullName} />
            <Info label="Mức tư vấn">
              <LevelBadge
                code={customer.consultationLevel?.code}
                name={customer.consultationLevel?.name}
                color={customer.consultationLevel?.color}
              />
            </Info>
            <Info label="Trạng thái">
              <Badge
                color={
                  customer.status === 'CONVERTED' ? 'green' : customer.status === 'LOST' ? 'red' : 'slate'
                }
              >
                {customerStatusLabel(customer.status)}
              </Badge>
            </Info>
            <Info label="Khóa học" value={customer.course ?? '—'} />
            <Info label="Hệ đào tạo" value={customer.educationType ?? '—'} />
            <Info label="Nguồn khách" value={customer.source ?? '—'} />
            <Info label="Ngày ghi nhận" value={formatDate(customer.registeredAt)} />
            <Info label="Ngày tính doanh thu" value={customer.revenueDate ? formatDate(customer.revenueDate) : 'Theo ngày thu tiền'} />
            <Info
              label="Tổng thực thu"
              value={<span className="font-bold text-emerald-700">{formatCurrency(customer.totalCollected ?? 0)}</span>}
            />
            {customer.notes ? (
              <div className="col-span-2 sm:col-span-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Ghi chú</p>
                <p className="mt-0.5 whitespace-pre-wrap text-slate-700">{customer.notes}</p>
              </div>
            ) : null}
          </div>

          {transferOpen && canTransfer ? (
            <form onSubmit={transfer} className="rounded-xl border border-brand-200 bg-brand-50/50 p-4">
              <p className="mb-2 text-sm font-semibold text-slate-800">Chuyển nhân viên phụ trách</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <Select
                  value={transferForm.toEmployeeId}
                  onChange={(e) => setTransferForm({ ...transferForm, toEmployeeId: e.target.value })}
                  required
                >
                  <option value="">-- Chọn nhân viên nhận --</option>
                  {employees
                    .filter((employee) => employee.id !== customer.employeeId && employee.status === 'ACTIVE')
                    .map((employee) => (
                      <option key={employee.id} value={employee.id}>
                        {employee.fullName} ({employee.code})
                      </option>
                    ))}
                </Select>
                <div className="flex gap-2">
                  <Input
                    placeholder="Ghi chú bàn giao"
                    value={transferForm.note}
                    onChange={(e) => setTransferForm({ ...transferForm, note: e.target.value })}
                  />
                  <Button type="submit" loading={transferring}>
                    Chuyển
                  </Button>
                </div>
              </div>
            </form>
          ) : null}

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <Wallet className="h-4 w-4 text-brand-600" />
                Lịch sử khoản thu ({customer.payments?.length ?? 0})
              </h3>
              <span className="text-xs text-slate-500">
                Chỉ khoản hợp lệ được tính vào tổng thực thu
              </span>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <TableWrap>
                <thead className="bg-slate-50">
                  <tr>
                    <th className="table-th">Ngày thu</th>
                    <th className="table-th">Ngày tính DT</th>
                    <th className="table-th text-right">Số tiền</th>
                    <th className="table-th">Phương thức</th>
                    <th className="table-th">Ghi chú</th>
                    <th className="table-th">Trạng thái</th>
                    <th className="table-th text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(customer.payments ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-sm text-slate-400">
                        Chưa có khoản thu nào
                      </td>
                    </tr>
                  ) : (
                    customer.payments?.map((payment) => (
                      <tr key={payment.id} className={payment.status === 'VOID' ? 'bg-rose-50/40' : ''}>
                        <td className="table-td">{formatDate(payment.paidAt)}</td>
                        <td className="table-td">{payment.revenueDate ? formatDate(payment.revenueDate) : '—'}</td>
                        <td
                          className={`table-td text-right font-semibold ${
                            payment.status === 'VOID' ? 'text-slate-400 line-through' : 'text-emerald-700'
                          }`}
                        >
                          {formatCurrency(payment.amount)}
                        </td>
                        <td className="table-td">{payment.method ?? '—'}</td>
                        <td className="table-td max-w-[180px] truncate" title={payment.note ?? ''}>
                          {payment.note ?? '—'}
                        </td>
                        <td className="table-td">
                          <Badge color={payment.status === 'VOID' ? 'red' : 'green'}>
                            {payment.status === 'VOID' ? 'Đã hủy' : 'Hợp lệ'}
                          </Badge>
                        </td>
                        <td className="table-td text-right">
                          {payment.status === 'VALID' ? (
                            <div className="flex justify-end gap-1">
                              <button
                                title="Sửa khoản thu"
                                className="rounded p-1 text-slate-400 hover:bg-amber-50 hover:text-amber-700"
                                onClick={() => {
                                  setEditingPaymentId(payment.id);
                                  setPaymentForm({
                                    amount: String(Number(payment.amount)),
                                    paidAt: dateInputValue(payment.paidAt),
                                    revenueDate: dateInputValue(payment.revenueDate),
                                    method: payment.method ?? '',
                                    note: payment.note ?? '',
                                  });
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                title="Hủy khoản thu"
                                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                                onClick={() => setVoidTarget(payment)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </TableWrap>
            </div>

            <form onSubmit={submitPayment} className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                {editingPaymentId ? 'Sửa khoản thu' : 'Ghi nhận khoản thu mới'}
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                <Field label="Số tiền (đ)" required>
                  <Input
                    inputMode="numeric"
                    placeholder="VD: 5000000"
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                    required
                  />
                </Field>
                <Field label="Ngày thu" required>
                  <Input
                    type="date"
                    value={paymentForm.paidAt}
                    onChange={(e) => setPaymentForm({ ...paymentForm, paidAt: e.target.value })}
                    required
                  />
                </Field>
                <Field label="Ngày tính DT">
                  <Input
                    type="date"
                    value={paymentForm.revenueDate}
                    onChange={(e) => setPaymentForm({ ...paymentForm, revenueDate: e.target.value })}
                  />
                </Field>
                <Field label="Phương thức">
                  <Select
                    value={paymentForm.method}
                    onChange={(e) => setPaymentForm({ ...paymentForm, method: e.target.value })}
                  >
                    {['Tiền mặt', 'Chuyển khoản', 'QR Code', 'Khác'].map((method) => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Ghi chú">
                  <Input
                    value={paymentForm.note}
                    onChange={(e) => setPaymentForm({ ...paymentForm, note: e.target.value })}
                  />
                </Field>
              </div>
              <div className="mt-2 flex justify-end gap-2">
                {editingPaymentId ? (
                  <Button variant="secondary" size="sm" type="button" onClick={resetPaymentForm}>
                    Hủy sửa
                  </Button>
                ) : null}
                <Button size="sm" type="submit" loading={savingPayment} icon={Plus}>
                  {editingPaymentId ? 'Lưu khoản thu' : 'Thêm khoản thu'}
                </Button>
              </div>
            </form>
          </div>

          <div>
            <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-800">
              <ArrowLeftRight className="h-4 w-4 text-brand-600" />
              Lịch sử chuyển giao nhân viên
            </h3>
            {(customer.assignments ?? []).length === 0 ? (
              <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-400">
                Khách hàng chưa từng được chuyển giao.
              </p>
            ) : (
              <div className="space-y-2">
                {customer.assignments?.map((assignment) => (
                  <div key={assignment.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                    <span className="text-slate-500">{formatDateTime(assignment.createdAt)}</span>
                    <span className="font-medium text-slate-700">
                      {assignment.fromEmployee?.fullName ?? '—'} → {assignment.toEmployee?.fullName ?? '—'}
                    </span>
                    {assignment.note ? <span className="text-xs text-slate-500">• {assignment.note}</span> : null}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="text-xs text-slate-400">
            Cập nhật lần cuối: {formatDateTime(customer.updatedAt)}
            {customer.updatedBy ? ` bởi ${customer.updatedBy.fullName}` : ''}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!voidTarget}
        title="Hủy khoản thu"
        message={
          <>
            Hủy khoản thu <b>{formatCurrency(voidTarget?.amount)}</b> ngày{' '}
            {formatDate(voidTarget?.paidAt)}? Khoản thu sẽ không được tính vào doanh thu nhưng vẫn lưu lịch sử.
          </>
        }
        danger
        confirmLabel="Hủy khoản thu"
        onConfirm={voidPayment}
        onCancel={() => setVoidTarget(null)}
      />
    </Modal>
  );
}

function Info({
  label,
  value,
  children,
}: {
  label: string;
  value?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <div className="mt-0.5 font-medium text-slate-700">{value ?? children}</div>
    </div>
  );
}
