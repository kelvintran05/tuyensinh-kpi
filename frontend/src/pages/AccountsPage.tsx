import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Pencil, Plus, Search, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { api, getErrorMessage } from '../api/client';
import type { EmployeeOption, Role } from '../lib/types';
import { roleLabel } from '../lib/format';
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
  SectionCard,
  Select,
  TableWrap,
} from '../components/ui';

interface Account {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  canConfigureKpi: boolean;
  isActive: boolean;
  employee: { id: string; code: string; fullName: string } | null;
  createdAt: string;
}

export default function AccountsPage() {
  const { isAdmin, isManager } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<{ open: boolean; account: Account | null }>({ open: false, account: null });
  const [deleteTarget, setDeleteTarget] = useState<Account | null>(null);
  const [deleting, setDeleting] = useState(false);

  const accountsQuery = useQuery({
    queryKey: ['accounts', search],
    queryFn: () => api.get<Account[]>('/users', { params: search ? { search } : undefined }).then((r) => r.data),
  });
  const employeesQuery = useQuery({
    queryKey: ['employee-options'],
    queryFn: () => api.get<EmployeeOption[]>('/employees/options').then((r) => r.data),
  });

  const accounts = accountsQuery.data ?? [];
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['accounts'] });
    queryClient.invalidateQueries({ queryKey: ['employees'] });
  };

  const removeAccount = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/users/${deleteTarget.id}`);
      toast.success('Đã xóa tài khoản');
      setDeleteTarget(null);
      refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Tài khoản & phân quyền"
        description={
          isManager
            ? 'Quản lý tài khoản thành viên trong team và quyền truy cập dữ liệu.'
            : 'Quản lý tài khoản, vai trò và quyền cấu hình của toàn hệ thống.'
        }
        actions={
          <Button icon={Plus} onClick={() => setForm({ open: true, account: null })}>
            Thêm tài khoản
          </Button>
        }
      />

      <div className="card mb-5 p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            className="pl-9"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Tìm email hoặc họ tên..."
          />
        </div>
      </div>

      <SectionCard title="Danh sách tài khoản" description={`${accounts.length} tài khoản trong phạm vi truy cập`}>
        {accountsQuery.isLoading ? (
          <LoadingBlock />
        ) : accountsQuery.isError ? (
          <ErrorBlock message={getErrorMessage(accountsQuery.error)} onRetry={() => accountsQuery.refetch()} />
        ) : accounts.length === 0 ? (
          <EmptyState icon={UserRound} title="Chưa có tài khoản" />
        ) : (
          <TableWrap>
            <thead className="bg-slate-50">
              <tr>
                <th className="table-th sticky left-0 z-10 border-r border-slate-200 bg-slate-50">Tài khoản</th>
                <th className="table-th">Nhân viên</th>
                <th className="table-th">Vai trò</th>
                <th className="table-th">Quyền KPI</th>
                <th className="table-th">Trạng thái</th>
                <th className="table-th text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {accounts.map((account) => (
                <tr key={account.id} className="hover:bg-slate-50">
                  <td className="table-td sticky left-0 z-10 border-r border-slate-100 bg-white">
                    <p className="font-semibold text-slate-800">{account.fullName}</p>
                    <p className="text-xs text-slate-500">{account.email}</p>
                  </td>
                  <td className="table-td">
                    {account.employee ? (
                      <span>{account.employee.fullName} <span className="text-slate-400">({account.employee.code})</span></span>
                    ) : (
                      <span className="text-slate-400">Chưa liên kết</span>
                    )}
                  </td>
                  <td className="table-td">
                    <Badge color={account.role === 'ADMIN' ? 'violet' : account.role === 'MANAGER' ? 'blue' : 'slate'}>
                      {roleLabel(account.role)}
                    </Badge>
                  </td>
                  <td className="table-td">
                    {account.canConfigureKpi ? (
                      <Badge color="green"><ShieldCheck className="h-3 w-3" /> Được cấu hình</Badge>
                    ) : (
                      <span className="text-slate-400">Không</span>
                    )}
                  </td>
                  <td className="table-td">
                    <Badge color={account.isActive ? 'green' : 'red'}>
                      {account.isActive ? 'Đang hoạt động' : 'Ngưng'}
                    </Badge>
                  </td>
                  <td className="table-td text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={Pencil}
                        onClick={() => setForm({ open: true, account })}
                      >
                        Sửa
                      </Button>
                      {isAdmin ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Trash2}
                          className="text-rose-600 hover:bg-rose-50"
                          onClick={() => setDeleteTarget(account)}
                        >
                          Xóa
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </SectionCard>

      <AccountForm
        open={form.open}
        account={form.account}
        employees={employeesQuery.data ?? []}
        isAdmin={isAdmin}
        isManager={isManager}
        onClose={() => setForm({ open: false, account: null })}
        onSaved={() => {
          setForm({ open: false, account: null });
          refresh();
        }}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        title="Xóa tài khoản"
        message={<>Bạn có chắc muốn xóa tài khoản <b>{deleteTarget?.email}</b>?</>}
        danger
        confirmLabel="Xóa tài khoản"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={removeAccount}
      />
    </div>
  );
}

function AccountForm({
  open,
  account,
  employees,
  isAdmin,
  isManager,
  onClose,
  onSaved,
}: {
  open: boolean;
  account: Account | null;
  employees: EmployeeOption[];
  isAdmin: boolean;
  isManager: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'STAFF' as Role,
    employeeId: '',
    canConfigureKpi: false,
    isActive: true,
  });

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm(account ? {
      fullName: account.fullName,
      email: account.email,
      password: '',
      role: account.role,
      employeeId: account.employee?.id ?? '',
      canConfigureKpi: account.canConfigureKpi,
      isActive: account.isActive,
    } : {
      fullName: '',
      email: '',
      password: '',
      role: 'STAFF',
      employeeId: '',
      canConfigureKpi: false,
      isActive: true,
    });
  }, [open, account]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!form.fullName.trim() || !form.email.trim() || (!account && !form.password)) {
      setError('Vui lòng nhập họ tên, email và mật khẩu');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        ...(form.password ? { password: form.password } : {}),
        role: form.role,
        employeeId: form.employeeId || undefined,
        canConfigureKpi: isAdmin ? form.canConfigureKpi : false,
        isActive: form.isActive,
      };
      if (account) {
        await api.patch(`/users/${account.id}`, payload);
        toast.success('Cập nhật tài khoản thành công');
      } else {
        await api.post('/users', payload);
        toast.success('Tạo tài khoản thành công');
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
      title={account ? 'Cập nhật tài khoản' : 'Thêm tài khoản'}
      description="Liên kết tài khoản với nhân viên để áp dụng đúng phạm vi team."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Hủy</Button>
          <Button loading={saving} onClick={submit}>{account ? 'Lưu thay đổi' : 'Tạo tài khoản'}</Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-3">
        {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Họ tên" required><Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
          <Field label="Email" required><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label={account ? 'Mật khẩu mới (bỏ trống nếu không đổi)' : 'Mật khẩu'} required={!account}>
            <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          <Field label="Nhân viên liên kết">
            <Select value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>
              <option value="">-- Chưa liên kết --</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>{employee.fullName} ({employee.code})</option>
              ))}
            </Select>
          </Field>
          <Field label="Vai trò">
            <Select value={form.role} disabled={isManager} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              {isAdmin ? (
                <>
                  <option value="STAFF">Nhân viên</option>
                  <option value="MANAGER">Trưởng phòng</option>
                  <option value="ADMIN">Quản trị viên</option>
                </>
              ) : (
                <option value="STAFF">Nhân viên</option>
              )}
            </Select>
          </Field>
          <Field label="Trạng thái">
            <Select value={form.isActive ? 'active' : 'inactive'} onChange={(e) => setForm({ ...form, isActive: e.target.value === 'active' })}>
              <option value="active">Đang hoạt động</option>
              <option value="inactive">Ngưng hoạt động</option>
            </Select>
          </Field>
        </div>
        {isAdmin ? (
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.canConfigureKpi} onChange={(e) => setForm({ ...form, canConfigureKpi: e.target.checked })} />
            Cho phép cấu hình KPI
          </label>
        ) : null}
      </form>
    </Modal>
  );
}
