import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { GraduationCap, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getErrorMessage } from '../api/client';
import { Button, Field, Input } from '../components/ui';

const DEMO_ACCOUNTS = [
  { label: 'Quản trị viên', email: 'admin@tuyensinh.vn', password: 'Admin@123', hint: 'Toàn quyền' },
  {
    label: 'Trưởng phòng',
    email: 'truongphong@tuyensinh.vn',
    password: 'Manager@123',
    hint: 'Quản lý nhóm + cấu hình KPI',
  },
  { label: 'Nhân viên', email: 'nhanvien1@tuyensinh.vn', password: 'Staff@123', hint: 'Chỉ dữ liệu của mình' },
];

export default function LoginPage() {
  const { login, user, token } = useAuth();
  const { error } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@tuyensinh.vn');
  const [password, setPassword] = useState('Admin@123');
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (token && user) navigate('/', { replace: true });
  }, [token, user, navigate]);

  if (token && user) return <Navigate to="/" replace />;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError('');
    setLoading(true);
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      const message = getErrorMessage(err);
      setFormError(message);
      error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-900 px-4 py-10">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-brand-600/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-cyan-500/20 blur-3xl" />

      <div className="relative grid w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-2xl lg:grid-cols-[1.05fr_1fr]">
        <div className="hidden flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-900 to-brand-900 p-10 text-white lg:flex">
          <div>
            <div className="mb-8 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 shadow-lg shadow-brand-900/50">
              <GraduationCap className="h-7 w-7" />
            </div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-300">
              Hệ thống nội bộ
            </p>
            <h1 className="mt-3 text-3xl font-bold leading-tight">
              Quản lý khách hàng tiềm năng & KPI tuyển sinh
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              Theo dõi khách hàng theo nhân viên, khoản thu thực tế, kỳ KPI tùy chỉnh không
              trùng tháng dương lịch và xuất báo cáo Excel chuyên nghiệp.
            </p>

            <ul className="mt-8 space-y-3 text-sm text-slate-200">
              {[
                'Kỳ KPI tùy chỉnh, ví dụ 10/01 → 10/02',
                'Một khách hàng nhiều khoản thu, lưu lịch sử chỉnh sửa',
                'Phân quyền quản trị viên / trưởng phòng / nhân viên',
                'Báo cáo Excel có sheet tổng hợp và chi tiết',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-slate-400">
            Múi giờ xử lý: Asia/Ho_Chi_Minh • Số liệu tính trực tiếp từ PostgreSQL
          </p>
        </div>

        <div className="p-6 sm:p-9">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">KPI Tuyển sinh</p>
              <p className="text-xs text-slate-500">Quản lý khách hàng & KPI</p>
            </div>
          </div>

          <h2 className="text-xl font-bold text-slate-900">Đăng nhập</h2>
          <p className="mt-1 text-sm text-slate-500">
            Sử dụng tài khoản được cấp để truy cập hệ thống.
          </p>

          <form className="mt-6 space-y-4" onSubmit={submit}>
            <Field label="Email" required>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@tuyensinh.vn"
                autoComplete="username"
                required
              />
            </Field>
            <Field label="Mật khẩu" required>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                required
              />
            </Field>
            {formError ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {formError}
              </div>
            ) : null}
            <Button type="submit" loading={loading} icon={LogIn} className="w-full py-2.5">
              Đăng nhập
            </Button>
          </form>

          <div className="mt-7 border-t border-slate-200 pt-5">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Tài khoản demo (bấm để điền)
            </p>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(account.password);
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-left transition hover:border-brand-300 hover:bg-brand-50"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-700">{account.label}</p>
                    <p className="truncate text-[11px] text-slate-500">{account.email}</p>
                  </div>
                  <span className="shrink-0 text-[10px] font-medium text-slate-400">{account.hint}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
