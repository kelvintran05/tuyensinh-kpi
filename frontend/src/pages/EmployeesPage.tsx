import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  KeyRound,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserRound,
  Users,
} from 'lucide-react';
import { api, getErrorMessage } from '../api/client';
import type {
  Employee,
  EmployeeOption,
  EmployeeStatus,
  Paginated,
  Role,
  Team,
} from '../lib/types';
import { dateInputValue, formatDate, roleLabel } from '../lib/format';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  ErrorBlock,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Pagination,
  SectionCard,
  Select,
  TableWrap,
  Textarea,
} from '../components/ui';

const STATUS_LABELS: Record<EmployeeStatus, string> = {
  ACTIVE: 'Đang làm việc',
  INACTIVE: 'Ngưng hoạt động',
};

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: 'STAFF', label: 'Nhân viên' },
  { value: 'MANAGER', label: 'Trưởng phòng' },
  { value: 'ADMIN', label: 'Quản trị viên' },
];

export default function EmployeesPage() {
  const { user, isAdmin, isManager } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const canManage = isAdmin || isManager;

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [teamId, setTeamId] = useState('');

  const [employeeForm, setEmployeeForm] = useState<{ open: boolean; employee: Employee | null }>({
    open: false,
    employee: null,
  });
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [teamForm, setTeamForm] = useState<{ open: boolean; team: Team | null }>({
    open: false,
    team: null,
  });
  const [deleteTeamTarget, setDeleteTeamTarget] = useState<Team | null>(null);
  const [deletingTeam, setDeletingTeam] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch((current) => {
        if (current !== searchInput) setPage(1);
        return searchInput;
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data: teams } = useQuery({
    queryKey: ['teams'],
    queryFn: () => api.get<Team[]>('/teams').then((r) => r.data),
  });

  const { data: employeeOptions } = useQuery({
    queryKey: ['employee-options'],
    queryFn: () => api.get<EmployeeOption[]>('/employees/options').then((r) => r.data),
  });

  const params = useMemo(() => {
    const result: Record<string, string | number> = { page, pageSize };
    if (search) result.search = search;
    if (status) result.status = status;
    if (teamId) result.teamId = teamId;
    return result;
  }, [page, pageSize, search, status, teamId]);

  const listQuery = useQuery({
    queryKey: ['employees', params],
    queryFn: () => api.get<Paginated<Employee>>('/employees', { params }).then((r) => r.data),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['employees'] });
    queryClient.invalidateQueries({ queryKey: ['employee-options'] });
    queryClient.invalidateQueries({ queryKey: ['teams'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
  };

  const removeEmployee = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/employees/${deleteTarget.id}`);
      toast.success('Đã xóa nhân viên');
      setDeleteTarget(null);
      refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  const removeTeam = async () => {
    if (!deleteTeamTarget) return;
    setDeletingTeam(true);
    try {
      await api.delete(`/teams/${deleteTeamTarget.id}`);
      toast.success('Đã xóa nhóm');
      setDeleteTeamTarget(null);
      refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeletingTeam(false);
    }
  };

  const canEditEmployee = (employee: Employee) =>
    isAdmin || isManager || (user?.employeeId != null && user.employeeId === employee.id);

  return (
    <div>
      <PageHeader
        title="Nhân viên & nhóm"
        description="Quản lý hồ sơ nhân viên, tài khoản đăng nhập, nhóm làm việc và phạm vi dữ liệu."
        actions={
          canManage ? (
            <Button
              icon={Plus}
              onClick={() => setEmployeeForm({ open: true, employee: null })}
            >
              Thêm nhân viên
            </Button>
          ) : null
        }
      />

      <div className="card mb-4 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Tìm theo mã, họ tên, email, số điện thoại..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <Select className="w-44" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang làm việc</option>
            <option value="INACTIVE">Ngưng hoạt động</option>
          </Select>
          <Select className="w-48" value={teamId} onChange={(e) => { setTeamId(e.target.value); setPage(1); }}>
            <option value="">Tất cả nhóm</option>
            {teams?.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </Select>
          <Select className="w-28" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
            {[10, 20, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size} dòng
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="card mb-6 overflow-hidden">
        {listQuery.isLoading ? (
          <LoadingBlock />
        ) : listQuery.isError ? (
          <ErrorBlock message={getErrorMessage(listQuery.error)} onRetry={() => listQuery.refetch()} />
        ) : !listQuery.data || listQuery.data.data.length === 0 ? (
          <EmptyState
            title="Chưa có nhân viên phù hợp"
            description="Thử thay đổi bộ lọc hoặc thêm nhân viên mới."
            icon={UserRound}
            action={
              canManage ? (
                <Button icon={Plus} onClick={() => setEmployeeForm({ open: true, employee: null })}>
                  Thêm nhân viên
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            <TableWrap>
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-th">Mã NV</th>
                  <th className="table-th">Nhân viên</th>
                  <th className="table-th">Chức vụ</th>
                  <th className="table-th">Nhóm</th>
                  <th className="table-th">Tài khoản</th>
                  <th className="table-th">Ngày vào làm</th>
                  <th className="table-th">Trạng thái</th>
                  <th className="table-th text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {listQuery.data.data.map((employee) => (
                  <tr key={employee.id} className="hover:bg-slate-50/70">
                    <td className="table-td font-mono text-xs text-slate-500">{employee.code}</td>
                    <td className="table-td">
                      <div className="font-semibold text-slate-800">{employee.fullName}</div>
                      <div className="text-[11px] text-slate-400">
                        {employee.email ?? '—'}
                        {employee.phone ? ` • ${employee.phone}` : ''}
                      </div>
                    </td>
                    <td className="table-td">{employee.position ?? '—'}</td>
                    <td className="table-td">
                      {employee.teamAssignments.length === 0 ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {employee.teamAssignments.map((assignment) => (
                            <Badge key={assignment.id} color="blue">
                              {assignment.team.name}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="table-td">
                      {employee.user ? (
                        <div className="flex flex-col gap-0.5">
                          <span className="text-xs font-medium text-slate-700">{employee.user.email}</span>
                          <span className="text-[11px] text-slate-400">
                            {roleLabel(employee.user.role)}
                            {employee.user.role === 'MANAGER' && employee.user.canConfigureKpi
                              ? ' • Cấu hình KPI'
                              : ''}
                          </span>
                          {!employee.user.isActive ? (
                            <Badge color="red">Tài khoản khóa</Badge>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Chưa có tài khoản</span>
                      )}
                    </td>
                    <td className="table-td">{employee.startDate ? formatDate(employee.startDate) : '—'}</td>
                    <td className="table-td">
                      <Badge color={employee.status === 'ACTIVE' ? 'green' : 'slate'}>
                        {STATUS_LABELS[employee.status]}
                      </Badge>
                    </td>
                    <td className="table-td text-right">
                      <div className="flex items-center justify-end gap-1">
                        {canEditEmployee(employee) ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={Pencil}
                            onClick={() => setEmployeeForm({ open: true, employee })}
                          >
                            Sửa
                          </Button>
                        ) : null}
                        {canManage ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={Trash2}
                            className="text-rose-600 hover:bg-rose-50"
                            onClick={() => setDeleteTarget(employee)}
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
            <Pagination
              page={listQuery.data.meta.page}
              totalPages={listQuery.data.meta.totalPages}
              total={listQuery.data.meta.total}
              onChange={setPage}
            />
          </>
        )}
      </div>

      <SectionCard
        title={
          <span className="flex items-center gap-2">
            <Users className="h-4 w-4 text-brand-600" /> Nhóm làm việc
          </span>
        }
        description="Nhóm dùng để phân quyền xem dữ liệu cho trưởng phòng và phân bổ KPI."
        actions={
          canManage ? (
            <Button size="sm" icon={Plus} onClick={() => setTeamForm({ open: true, team: null })}>
              Thêm nhóm
            </Button>
          ) : null
        }
      >
        {!teams || teams.length === 0 ? (
          <EmptyState title="Chưa có nhóm nào" description="Tạo nhóm để gán nhân viên và phân quyền." />
        ) : (
          <TableWrap>
            <thead className="bg-slate-50">
              <tr>
                <th className="table-th">Mã nhóm</th>
                <th className="table-th">Tên nhóm</th>
                <th className="table-th">Mô tả</th>
                <th className="table-th">Thành viên</th>
                <th className="table-th text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {teams.map((team) => (
                <tr key={team.id} className="hover:bg-slate-50/70">
                  <td className="table-td font-mono text-xs text-slate-500">{team.code}</td>
                  <td className="table-td font-semibold text-slate-800">{team.name}</td>
                  <td className="table-td text-slate-500">{team.description ?? '—'}</td>
                  <td className="table-td">
                    {team.members.length === 0 ? (
                      <span className="text-slate-400">Chưa có thành viên</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {team.members.map((member) => (
                          <Badge key={member.id} color="slate">
                            {member.employee.fullName}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="table-td text-right">
                    <div className="flex items-center justify-end gap-1">
                      {canManage ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Pencil}
                          onClick={() => setTeamForm({ open: true, team })}
                        >
                          Sửa
                        </Button>
                      ) : null}
                      {isAdmin ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Trash2}
                          className="text-rose-600 hover:bg-rose-50"
                          onClick={() => setDeleteTeamTarget(team)}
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

      <EmployeeFormModal
        open={employeeForm.open}
        employee={employeeForm.employee}
        teams={teams ?? []}
        isAdmin={isAdmin}
        onClose={() => setEmployeeForm({ open: false, employee: null })}
        onSaved={() => {
          setEmployeeForm({ open: false, employee: null });
          refresh();
        }}
      />

      <TeamFormModal
        open={teamForm.open}
        team={teamForm.team}
        employeeOptions={employeeOptions ?? []}
        onClose={() => setTeamForm({ open: false, team: null })}
        onSaved={() => {
          setTeamForm({ open: false, team: null });
          refresh();
        }}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Xóa nhân viên"
        message={
          <>
            Bạn có chắc muốn xóa nhân viên <b>{deleteTarget?.fullName}</b> ({deleteTarget?.code})? Nhân viên
            đã có khách hàng hoặc KPI sẽ không thể xóa, hãy chuyển sang "Ngưng hoạt động".
          </>
        }
        danger
        loading={deleting}
        confirmLabel="Xóa nhân viên"
        onConfirm={removeEmployee}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={!!deleteTeamTarget}
        title="Xóa nhóm"
        message={
          <>
            Bạn có chắc muốn xóa nhóm <b>{deleteTeamTarget?.name}</b>? Các thành viên sẽ được gỡ khỏi nhóm.
          </>
        }
        danger
        loading={deletingTeam}
        confirmLabel="Xóa nhóm"
        onConfirm={removeTeam}
        onCancel={() => setDeleteTeamTarget(null)}
      />
    </div>
  );
}

interface EmployeeFormState {
  code: string;
  fullName: string;
  email: string;
  phone: string;
  position: string;
  startDate: string;
  endDate: string;
  status: EmployeeStatus;
  teamIds: string[];
  enableAccount: boolean;
  accountEmail: string;
  accountPassword: string;
  accountRole: Role;
  accountCanConfigureKpi: boolean;
  accountActive: boolean;
}

function EmployeeFormModal({
  open,
  employee,
  teams,
  isAdmin,
  onClose,
  onSaved,
}: {
  open: boolean;
  employee: Employee | null;
  teams: Team[];
  isAdmin: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState<EmployeeFormState>({
    code: '',
    fullName: '',
    email: '',
    phone: '',
    position: '',
    startDate: '',
    endDate: '',
    status: 'ACTIVE',
    teamIds: [],
    enableAccount: false,
    accountEmail: '',
    accountPassword: '',
    accountRole: 'STAFF',
    accountCanConfigureKpi: false,
    accountActive: true,
  });

  useEffect(() => {
    if (!open) return;
    setError('');
    if (employee) {
      setForm({
        code: employee.code,
        fullName: employee.fullName,
        email: employee.email ?? '',
        phone: employee.phone ?? '',
        position: employee.position ?? '',
        startDate: dateInputValue(employee.startDate),
        endDate: dateInputValue(employee.endDate),
        status: employee.status,
        teamIds: employee.teamAssignments.map((assignment) => assignment.team.id),
        enableAccount: !!employee.user,
        accountEmail: employee.user?.email ?? '',
        accountPassword: '',
        accountRole: employee.user?.role ?? 'STAFF',
        accountCanConfigureKpi: employee.user?.canConfigureKpi ?? false,
        accountActive: employee.user?.isActive ?? true,
      });
    } else {
      setForm({
        code: '',
        fullName: '',
        email: '',
        phone: '',
        position: '',
        startDate: '',
        endDate: '',
        status: 'ACTIVE',
        teamIds: [],
        enableAccount: false,
        accountEmail: '',
        accountPassword: '',
        accountRole: 'STAFF',
        accountCanConfigureKpi: false,
        accountActive: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, employee]);

  const update = <K extends keyof EmployeeFormState>(key: K, value: EmployeeFormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const toggleTeam = (teamId: string) => {
    setForm((current) => ({
      ...current,
      teamIds: current.teamIds.includes(teamId)
        ? current.teamIds.filter((id) => id !== teamId)
        : [...current.teamIds, teamId],
    }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!form.fullName.trim()) {
      setError('Vui lòng nhập họ tên nhân viên');
      return;
    }
    if (form.enableAccount) {
      if (!form.accountEmail.trim()) {
        setError('Vui lòng nhập email tài khoản đăng nhập');
        return;
      }
      if (!employee?.user && form.accountPassword.length < 6) {
        setError('Mật khẩu tài khoản mới tối thiểu 6 ký tự');
        return;
      }
      if (form.accountPassword && form.accountPassword.length < 6) {
        setError('Mật khẩu tài khoản tối thiểu 6 ký tự');
        return;
      }
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        code: form.code.trim() || undefined,
        fullName: form.fullName.trim(),
        email: form.email.trim() || undefined,
        phone: form.phone.trim() || undefined,
        position: form.position.trim() || undefined,
        startDate: form.startDate || undefined,
        endDate: form.endDate || undefined,
        status: form.status,
        teamIds: form.teamIds,
        account: form.enableAccount
          ? {
              email: form.accountEmail.trim(),
              password: form.accountPassword || undefined,
              role: form.accountRole,
              canConfigureKpi: form.accountRole === 'MANAGER' ? form.accountCanConfigureKpi : false,
              isActive: form.accountActive,
            }
          : undefined,
      };

      if (employee) {
        await api.patch(`/employees/${employee.id}`, payload);
        toast.success('Cập nhật nhân viên thành công');
      } else {
        await api.post('/employees', payload);
        toast.success('Thêm nhân viên thành công');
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
      title={employee ? `Cập nhật nhân viên ${employee.code}` : 'Thêm nhân viên mới'}
      description="Mã nhân viên được hệ thống tự sinh nếu để trống."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button loading={saving} onClick={submit}>
            {employee ? 'Lưu thay đổi' : 'Thêm nhân viên'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {error ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Mã nhân viên">
            <Input
              value={form.code}
              onChange={(e) => update('code', e.target.value)}
              placeholder="Tự sinh nếu để trống"
            />
          </Field>
          <Field label="Họ tên" required>
            <Input value={form.fullName} onChange={(e) => update('fullName', e.target.value)} />
          </Field>
          <Field label="Email liên hệ">
            <Input type="email" value={form.email} onChange={(e) => update('email', e.target.value)} />
          </Field>
          <Field label="Số điện thoại">
            <Input value={form.phone} onChange={(e) => update('phone', e.target.value)} />
          </Field>
          <Field label="Chức vụ">
            <Input value={form.position} onChange={(e) => update('position', e.target.value)} />
          </Field>
          <Field label="Trạng thái">
            <Select value={form.status} onChange={(e) => update('status', e.target.value as EmployeeStatus)}>
              <option value="ACTIVE">Đang làm việc</option>
              <option value="INACTIVE">Ngưng hoạt động</option>
            </Select>
          </Field>
          <Field label="Ngày vào làm">
            <Input type="date" value={form.startDate} onChange={(e) => update('startDate', e.target.value)} />
          </Field>
          <Field label="Ngày nghỉ việc">
            <Input type="date" value={form.endDate} onChange={(e) => update('endDate', e.target.value)} />
          </Field>
        </div>

        <Field label="Nhóm làm việc">
          {teams.length === 0 ? (
            <p className="text-xs text-slate-500">Chưa có nhóm. Hãy tạo nhóm ở phần bên dưới.</p>
          ) : (
            <div className="flex flex-wrap gap-3 rounded-lg border border-slate-200 p-3">
              {teams.map((team) => (
                <Checkbox
                  key={team.id}
                  label={team.name}
                  checked={form.teamIds.includes(team.id)}
                  onChange={() => toggleTeam(team.id)}
                />
              ))}
            </div>
          )}
        </Field>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <Checkbox
            label={
              <span className="flex items-center gap-1.5 font-semibold">
                <KeyRound className="h-3.5 w-3.5" /> Tạo / cập nhật tài khoản đăng nhập
              </span>
            }
            checked={form.enableAccount}
            onChange={(checked) => update('enableAccount', checked)}
          />

          {form.enableAccount ? (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Email đăng nhập" required>
                <Input
                  type="email"
                  value={form.accountEmail}
                  onChange={(e) => update('accountEmail', e.target.value)}
                />
              </Field>
              <Field
                label="Mật khẩu"
                hint={employee?.user ? 'Để trống nếu không đổi mật khẩu' : 'Tối thiểu 6 ký tự'}
              >
                <Input
                  type="password"
                  value={form.accountPassword}
                  onChange={(e) => update('accountPassword', e.target.value)}
                  placeholder={employee?.user ? '••••••' : ''}
                />
              </Field>
              <Field label="Vai trò">
                <Select
                  value={form.accountRole}
                  onChange={(e) => update('accountRole', e.target.value as Role)}
                  disabled={!isAdmin && form.accountRole === 'ADMIN'}
                >
                  {ROLE_OPTIONS.filter((option) => isAdmin || option.value !== 'ADMIN').map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Trạng thái tài khoản">
                <Select
                  value={form.accountActive ? 'ACTIVE' : 'INACTIVE'}
                  onChange={(e) => update('accountActive', e.target.value === 'ACTIVE')}
                >
                  <option value="ACTIVE">Kích hoạt</option>
                  <option value="INACTIVE">Khóa</option>
                </Select>
              </Field>
              {form.accountRole === 'MANAGER' ? (
                <div className="sm:col-span-2">
                  <Checkbox
                    label="Cho phép cấu hình KPI (tạo kỳ, phân bổ chỉ tiêu, khóa kỳ)"
                    checked={form.accountCanConfigureKpi}
                    onChange={(checked) => update('accountCanConfigureKpi', checked)}
                  />
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}

function TeamFormModal({
  open,
  team,
  employeeOptions,
  onClose,
  onSaved,
}: {
  open: boolean;
  team: Team | null;
  employeeOptions: EmployeeOption[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    code: '',
    name: '',
    description: '',
    memberIds: [] as string[],
  });

  useEffect(() => {
    if (!open) return;
    setError('');
    if (team) {
      setForm({
        code: team.code,
        name: team.name,
        description: team.description ?? '',
        memberIds: team.members.map((member) => member.employee.id),
      });
    } else {
      setForm({ code: '', name: '', description: '', memberIds: [] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, team]);

  const toggleMember = (employeeId: string) => {
    setForm((current) => ({
      ...current,
      memberIds: current.memberIds.includes(employeeId)
        ? current.memberIds.filter((id) => id !== employeeId)
        : [...current.memberIds, employeeId],
    }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!form.name.trim()) {
      setError('Vui lòng nhập tên nhóm');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        code: form.code.trim() || undefined,
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        memberIds: form.memberIds,
      };
      if (team) {
        await api.patch(`/teams/${team.id}`, payload);
        toast.success('Cập nhật nhóm thành công');
      } else {
        await api.post('/teams', payload);
        toast.success('Thêm nhóm thành công');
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
      title={team ? `Cập nhật nhóm ${team.name}` : 'Thêm nhóm mới'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button loading={saving} onClick={submit}>
            {team ? 'Lưu thay đổi' : 'Thêm nhóm'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {error ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        ) : null}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Mã nhóm">
            <Input
              value={form.code}
              onChange={(e) => setForm((c) => ({ ...c, code: e.target.value }))}
              placeholder="Tự sinh nếu để trống"
            />
          </Field>
          <Field label="Tên nhóm" required>
            <Input value={form.name} onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))} />
          </Field>
        </div>
        <Field label="Mô tả">
          <Textarea
            value={form.description}
            onChange={(e) => setForm((c) => ({ ...c, description: e.target.value }))}
          />
        </Field>
        <Field label="Thành viên">
          {employeeOptions.length === 0 ? (
            <p className="text-xs text-slate-500">Chưa có nhân viên để chọn.</p>
          ) : (
            <div className="grid max-h-60 grid-cols-1 gap-2 overflow-y-auto rounded-lg border border-slate-200 p-3 sm:grid-cols-2">
              {employeeOptions.map((option) => (
                <Checkbox
                  key={option.id}
                  label={`${option.fullName} (${option.code})`}
                  checked={form.memberIds.includes(option.id)}
                  onChange={() => toggleMember(option.id)}
                />
              ))}
            </div>
          )}
        </Field>
      </form>
    </Modal>
  );
}
