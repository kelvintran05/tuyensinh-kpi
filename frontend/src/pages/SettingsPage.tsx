import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CircleDollarSign,
  Layers,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { api, getErrorMessage } from '../api/client';
import type { ConsultationLevel } from '../lib/types';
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
  LevelBadge,
  LoadingBlock,
  Modal,
  PageHeader,
  SectionCard,
  Select,
  TableWrap,
  Textarea,
} from '../components/ui';

interface SettingsMap {
  organizationName?: string;
  revenueDateMode?: 'PAYMENT_DATE' | 'CUSTOMER_DATE';
  duplicateCheckMode?: 'warn' | 'block';
  educationTypes?: string[];
}

export default function SettingsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.get<SettingsMap>('/settings').then((r) => r.data),
  });

  const levelsQuery = useQuery({
    queryKey: ['consultation-levels'],
    queryFn: () => api.get<ConsultationLevel[]>('/settings/consultation-levels').then((r) => r.data),
  });

  const [general, setGeneral] = useState({
    organizationName: '',
    revenueDateMode: 'PAYMENT_DATE' as 'PAYMENT_DATE' | 'CUSTOMER_DATE',
    duplicateCheckMode: 'warn' as 'warn' | 'block',
  });
  const [educationTypes, setEducationTypes] = useState<string[]>([]);
  const [newEducationType, setNewEducationType] = useState('');
  const [savingGeneral, setSavingGeneral] = useState(false);
  const [savingEducation, setSavingEducation] = useState(false);

  const [levelForm, setLevelForm] = useState<{ open: boolean; level: ConsultationLevel | null }>({
    open: false,
    level: null,
  });
  const [deleteTarget, setDeleteTarget] = useState<ConsultationLevel | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    if (!settingsQuery.data) return;
    setGeneral({
      organizationName: settingsQuery.data.organizationName ?? '',
      revenueDateMode: settingsQuery.data.revenueDateMode ?? 'PAYMENT_DATE',
      duplicateCheckMode: settingsQuery.data.duplicateCheckMode ?? 'warn',
    });
    setEducationTypes(settingsQuery.data.educationTypes ?? []);
  }, [settingsQuery.data]);

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['settings'] });
    queryClient.invalidateQueries({ queryKey: ['report-options'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    queryClient.invalidateQueries({ queryKey: ['customers'] });
    queryClient.invalidateQueries({ queryKey: ['consultation-levels'] });
  };

  const saveGeneral = async () => {
    if (!general.organizationName.trim()) {
      toast.error('Tên đơn vị không được để trống');
      return;
    }
    setSavingGeneral(true);
    try {
      await Promise.all([
        api.patch('/settings/organizationName', { value: general.organizationName.trim() }),
        api.patch('/settings/revenueDateMode', { value: general.revenueDateMode }),
        api.patch('/settings/duplicateCheckMode', { value: general.duplicateCheckMode }),
      ]);
      toast.success('Đã lưu cấu hình chung');
      refreshAll();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSavingGeneral(false);
    }
  };

  const addEducationType = () => {
    const value = newEducationType.trim();
    if (!value) return;
    if (educationTypes.some((type) => type.toLowerCase() === value.toLowerCase())) {
      toast.error('Hệ đào tạo đã tồn tại');
      return;
    }
    setEducationTypes((current) => [...current, value]);
    setNewEducationType('');
  };

  const saveEducationTypes = async () => {
    if (educationTypes.length === 0) {
      toast.error('Cần ít nhất một hệ đào tạo');
      return;
    }
    setSavingEducation(true);
    try {
      await api.patch('/settings/educationTypes', { value: educationTypes });
      toast.success('Đã lưu danh sách hệ đào tạo');
      refreshAll();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSavingEducation(false);
    }
  };

  const toggleLevel = async (level: ConsultationLevel) => {
    setTogglingId(level.id);
    try {
      await api.patch(`/settings/consultation-levels/${level.id}`, { isActive: !level.isActive });
      toast.success(level.isActive ? 'Đã ngưng mức tư vấn' : 'Đã kích hoạt mức tư vấn');
      queryClient.invalidateQueries({ queryKey: ['consultation-levels'] });
      queryClient.invalidateQueries({ queryKey: ['report-options'] });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setTogglingId(null);
    }
  };

  const deleteLevel = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/settings/consultation-levels/${deleteTarget.id}`);
      toast.success('Đã xóa mức tư vấn');
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ['consultation-levels'] });
      queryClient.invalidateQueries({ queryKey: ['report-options'] });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Cài đặt hệ thống"
        description="Cấu hình cách tính doanh thu, hệ đào tạo, kiểm tra trùng và các mức độ tư vấn A–F."
        actions={
          !isAdmin ? (
            <Badge color="amber">
              <ShieldCheck className="h-3.5 w-3.5" /> Chỉ quản trị viên được chỉnh sửa
            </Badge>
          ) : null
        }
      />

      {settingsQuery.isLoading ? (
        <div className="card">
          <LoadingBlock />
        </div>
      ) : settingsQuery.isError ? (
        <div className="card">
          <ErrorBlock
            message={getErrorMessage(settingsQuery.error)}
            onRetry={() => settingsQuery.refetch()}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <SectionCard
            title={
              <span className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-brand-600" /> Cấu hình chung
              </span>
            }
            description="Thông tin đơn vị và quy tắc tính doanh thu."
            actions={
              isAdmin ? (
                <Button
                  size="sm"
                  icon={Save}
                  loading={savingGeneral}
                  disabled={savingGeneral}
                  onClick={saveGeneral}
                >
                  Lưu
                </Button>
              ) : null
            }
            bodyClassName="space-y-3 p-4"
          >
            <Field label="Tên đơn vị">
              <Input
                value={general.organizationName}
                disabled={!isAdmin}
                onChange={(e) => setGeneral((c) => ({ ...c, organizationName: e.target.value }))}
              />
            </Field>
            <Field
              label="Cách tính ngày doanh thu"
              hint="PAYMENT_DATE: tính theo ngày thu tiền. CUSTOMER_DATE: tính theo ngày doanh thu của khách."
            >
              <Select
                value={general.revenueDateMode}
                disabled={!isAdmin}
                onChange={(e) =>
                  setGeneral((c) => ({
                    ...c,
                    revenueDateMode: e.target.value as 'PAYMENT_DATE' | 'CUSTOMER_DATE',
                  }))
                }
              >
                <option value="PAYMENT_DATE">Ngày thu tiền</option>
                <option value="CUSTOMER_DATE">Ngày tính doanh thu của khách</option>
              </Select>
            </Field>
            <Field
              label="Chế độ kiểm tra trùng khách hàng"
              hint="Warn chỉ cảnh báo khi trùng số điện thoại/CCCD; Block chặn tạo khách hàng trùng."
            >
              <Select
                value={general.duplicateCheckMode}
                disabled={!isAdmin}
                onChange={(e) =>
                  setGeneral((c) => ({ ...c, duplicateCheckMode: e.target.value as 'warn' | 'block' }))
                }
              >
                <option value="warn">Cảnh báo (warn)</option>
                <option value="block">Chặn (block)</option>
              </Select>
            </Field>
          </SectionCard>

          <SectionCard
            title={
              <span className="flex items-center gap-2">
                <CircleDollarSign className="h-4 w-4 text-emerald-600" /> Hệ đào tạo
              </span>
            }
            description="Danh sách hệ đào tạo dùng khi tạo khách hàng và lọc báo cáo."
            actions={
              isAdmin ? (
                <Button
                  size="sm"
                  icon={Save}
                  loading={savingEducation}
                  disabled={savingEducation}
                  onClick={saveEducationTypes}
                >
                  Lưu
                </Button>
              ) : null
            }
            bodyClassName="space-y-3 p-4"
          >
            <div className="flex flex-wrap gap-2">
              {educationTypes.length === 0 ? (
                <span className="text-sm text-slate-400">Chưa có hệ đào tạo</span>
              ) : (
                educationTypes.map((type) => (
                  <span
                    key={type}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700"
                  >
                    {type}
                    {isAdmin ? (
                      <button
                        className="text-slate-400 transition hover:text-rose-600"
                        onClick={() =>
                          setEducationTypes((current) => current.filter((item) => item !== type))
                        }
                        title="Xóa"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </span>
                ))
              )}
            </div>
            {isAdmin ? (
              <div className="flex items-center gap-2">
                <Input
                  placeholder="Nhập hệ đào tạo mới, VD: Cao đẳng"
                  value={newEducationType}
                  onChange={(e) => setNewEducationType(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addEducationType();
                    }
                  }}
                />
                <Button variant="secondary" icon={Plus} onClick={addEducationType}>
                  Thêm
                </Button>
              </div>
            ) : null}
          </SectionCard>
        </div>
      )}

      <SectionCard
        className="mt-5"
        title={
          <span className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-violet-600" /> Mức độ tư vấn
          </span>
        }
        description="Quản lý các mức tư vấn (A, B, C...) dùng để phân loại khách hàng."
        actions={
          isAdmin ? (
            <Button size="sm" icon={Plus} onClick={() => setLevelForm({ open: true, level: null })}>
              Thêm mức tư vấn
            </Button>
          ) : null
        }
        bodyClassName="p-0"
      >
        {levelsQuery.isLoading ? (
          <LoadingBlock />
        ) : levelsQuery.isError ? (
          <ErrorBlock
            message={getErrorMessage(levelsQuery.error)}
            onRetry={() => levelsQuery.refetch()}
          />
        ) : !levelsQuery.data || levelsQuery.data.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="Chưa có mức tư vấn"
            description="Thêm các mức A, B, C... để phân loại khách hàng tiềm năng."
          />
        ) : (
          <TableWrap>
            <thead className="bg-slate-50">
              <tr>
                <th className="table-th">Mã</th>
                <th className="table-th">Tên mức</th>
                <th className="table-th">Mô tả</th>
                <th className="table-th text-right">Thứ tự</th>
                <th className="table-th text-right">Khách hàng</th>
                <th className="table-th">Trạng thái</th>
                <th className="table-th text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {levelsQuery.data.map((level) => (
                <tr key={level.id} className="hover:bg-slate-50/70">
                  <td className="table-td">
                    <LevelBadge
                      code={level.code}
                      name={level.name}
                      color={level.color}
                      title={level.description ?? level.name}
                    />
                  </td>
                  <td className="table-td font-semibold text-slate-800">{level.name}</td>
                  <td className="table-td max-w-[260px] truncate text-slate-500">
                    {level.description ?? '—'}
                  </td>
                  <td className="table-td text-right">{level.sortOrder}</td>
                  <td className="table-td text-right">{level._count?.customers ?? 0}</td>
                  <td className="table-td">
                    <Badge color={level.isActive ? 'green' : 'slate'}>
                      {level.isActive ? 'Đang dùng' : 'Ngưng dùng'}
                    </Badge>
                  </td>
                  <td className="table-td text-right">
                    {isAdmin ? (
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Pencil}
                          onClick={() => setLevelForm({ open: true, level })}
                        >
                          Sửa
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          loading={togglingId === level.id}
                          onClick={() => toggleLevel(level)}
                        >
                          {level.isActive ? 'Ngưng' : 'Kích hoạt'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Trash2}
                          className="text-rose-600 hover:bg-rose-50"
                          onClick={() => setDeleteTarget(level)}
                        >
                          Xóa
                        </Button>
                      </div>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </SectionCard>

      <LevelFormModal
        open={levelForm.open}
        level={levelForm.level}
        onClose={() => setLevelForm({ open: false, level: null })}
        onSaved={() => {
          setLevelForm({ open: false, level: null });
          queryClient.invalidateQueries({ queryKey: ['consultation-levels'] });
          queryClient.invalidateQueries({ queryKey: ['report-options'] });
        }}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Xóa mức tư vấn"
        message={
          <>
            Bạn có chắc muốn xóa mức <b>{deleteTarget?.code} - {deleteTarget?.name}</b>? Chỉ xóa được khi
            chưa có khách hàng sử dụng.
          </>
        }
        danger
        confirmLabel="Xóa mức"
        loading={deleting}
        onConfirm={deleteLevel}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function LevelFormModal({
  open,
  level,
  onClose,
  onSaved,
}: {
  open: boolean;
  level: ConsultationLevel | null;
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
    color: '#2563eb',
    sortOrder: 0,
    isActive: true,
  });

  useEffect(() => {
    if (!open) return;
    setError('');
    if (level) {
      setForm({
        code: level.code,
        name: level.name,
        description: level.description ?? '',
        color: level.color,
        sortOrder: level.sortOrder,
        isActive: level.isActive,
      });
    } else {
      setForm({
        code: '',
        name: '',
        description: '',
        color: '#2563eb',
        sortOrder: 0,
        isActive: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, level]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!form.code.trim() || !form.name.trim()) {
      setError('Vui lòng nhập mã và tên mức tư vấn');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        color: form.color,
        sortOrder: Number(form.sortOrder) || 0,
        isActive: form.isActive,
      };
      if (level) {
        await api.patch(`/settings/consultation-levels/${level.id}`, payload);
        toast.success('Cập nhật mức tư vấn thành công');
      } else {
        await api.post('/settings/consultation-levels', payload);
        toast.success('Thêm mức tư vấn thành công');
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
      title={level ? `Cập nhật mức ${level.code}` : 'Thêm mức tư vấn'}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button loading={saving} onClick={submit}>
            {level ? 'Lưu thay đổi' : 'Thêm mức'}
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
        <div className="grid grid-cols-2 gap-3">
          <Field label="Mã mức" required hint="Chữ, số, gạch ngang. VD: A, B, C">
            <Input
              value={form.code}
              maxLength={10}
              onChange={(e) => setForm((c) => ({ ...c, code: e.target.value }))}
            />
          </Field>
          <Field label="Thứ tự">
            <Input
              type="number"
              value={form.sortOrder}
              onChange={(e) => setForm((c) => ({ ...c, sortOrder: Number(e.target.value) }))}
            />
          </Field>
        </div>
        <Field label="Tên mức" required>
          <Input value={form.name} onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))} />
        </Field>
        <Field label="Mô tả">
          <Textarea
            value={form.description}
            onChange={(e) => setForm((c) => ({ ...c, description: e.target.value }))}
          />
        </Field>
        <div className="grid grid-cols-2 items-end gap-3">
          <Field label="Màu sắc">
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={form.color}
                onChange={(e) => setForm((c) => ({ ...c, color: e.target.value }))}
                className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
              />
              <Input
                value={form.color}
                onChange={(e) => setForm((c) => ({ ...c, color: e.target.value }))}
              />
            </div>
          </Field>
          <div className="pb-2">
            <Checkbox
              label="Đang sử dụng"
              checked={form.isActive}
              onChange={(checked) => setForm((c) => ({ ...c, isActive: checked }))}
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}
