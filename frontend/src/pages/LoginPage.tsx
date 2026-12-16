import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { GraduationCap, LogIn, ShieldCheck } from 'lucide-react';
import { Alert, Button, Form, Input, Typography } from 'antd';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getErrorMessage } from '../api/client';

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
  const [form] = Form.useForm<{ email: string; password: string }>();
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (token && user) navigate('/', { replace: true });
  }, [token, user, navigate]);

  if (token && user) return <Navigate to="/" replace />;

  const submit = async (values: { email: string; password: string }) => {
    setFormError('');
    setLoading(true);
    try {
      await login(values.email.trim(), values.password);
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
              Theo dõi tuyển sinh Việt Giao
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              Ghi nhận khách hàng được tư vấn, tiền đã thu và xem kết quả tổng hợp theo từng
              nhân viên trong một màn hình gọn nhẹ.
            </p>

            <ul className="mt-8 space-y-3 text-sm text-slate-200">
              {[
                'Nhập ngày, nhân viên, khách hàng và khóa học tư vấn',
                'Theo dõi mức tư vấn A–F và số tiền đã thu',
                'Tổng hợp số khách, doanh thu và tỷ trọng theo nhân viên',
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
              <p className="text-sm font-bold text-slate-900">VIỆT GIAO</p>
              <p className="text-xs text-slate-500">Theo dõi tuyển sinh</p>
            </div>
          </div>

          <Typography.Title level={3} style={{ marginBottom: 4 }}>Đăng nhập</Typography.Title>
          <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
            Sử dụng tài khoản được cấp để truy cập hệ thống.
          </Typography.Paragraph>

          <Form
            form={form}
            layout="vertical"
            className="mt-6"
            initialValues={{ email: 'admin@tuyensinh.vn', password: 'Admin@123' }}
            onFinish={submit}
          >
            <Form.Item
              label="Email"
              name="email"
              rules={[
                { required: true, message: 'Nhập email đăng nhập' },
                { type: 'email', message: 'Email không hợp lệ' },
              ]}
            >
              <Input
                type="email"
                placeholder="email@tuyensinh.vn"
                autoComplete="username"
              />
            </Form.Item>
            <Form.Item
              label="Mật khẩu"
              name="password"
              rules={[{ required: true, message: 'Nhập mật khẩu' }]}
            >
              <Input
                type="password"
                placeholder="••••••••"
                autoComplete="current-password"
              />
            </Form.Item>
            {formError ? (
              <Alert type="error" showIcon message={formError} style={{ marginBottom: 16 }} />
            ) : null}
            <Button type="primary" htmlType="submit" loading={loading} icon={<LogIn size={16} />} block>
              Đăng nhập
            </Button>
          </Form>

          <div className="mt-7 border-t border-slate-200 pt-5">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Tài khoản demo (bấm để điền)
            </p>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((account) => (
                <Button
                  key={account.email}
                  block
                  type="default"
                  onClick={() => form.setFieldsValue({ email: account.email, password: account.password })}
                  style={{ height: 'auto', padding: '9px 12px', textAlign: 'left' }}
                >
                  <span className="flex w-full items-center justify-between gap-3">
                    <span className="min-w-0">
                      <Typography.Text strong style={{ display: 'block', fontSize: 12 }}>{account.label}</Typography.Text>
                      <Typography.Text type="secondary" style={{ display: 'block', fontSize: 11 }}>{account.email}</Typography.Text>
                    </span>
                    <Typography.Text type="secondary" style={{ fontSize: 10 }}>{account.hint}</Typography.Text>
                  </span>
                </Button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
