import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  CircleDollarSign,
  FileCheck2,
  HandCoins,
  Plus,
  Search,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';
import { api, getErrorMessage } from '../api/client';
import type { Customer, Paginated, Payment } from '../lib/types';
import { formatCurrency, formatDate, formatNumber, todayInput } from '../lib/format';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  Badge,
  Button,
  EmptyState,
  ErrorBlock,
  Field,
  Input,
  LoadingBlock,
  PageHeader,
  Pagination,
  Select,
  TableWrap,
  Textarea,
} from '../components/ui';

interface PaymentList {
  data: Payment[];
  totalAmount: number;
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

export default function PaymentsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [amount, setAmount] = useState('');
  const [paidAt, setPaidAt] = useState(todayInput());
  const [revenueDate, setRevenueDate] = useState('');
  const [method, setMethod] = useState('Chuyển khoản');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const initialCustomerId = (location.state as { customerId?: string } | null)?.customerId;
  useEffect(() => {
    if (!initialCustomerId) return;
    api
      .get<Customer>(`/customers/${initialCustomerId}`)
      .then(({ data }) => setSelectedCustomer(data))
      .catch((error) => toast.error(getErrorMessage(error)));
    navigate(location.pathname, { replace: true, state: null });
  }, [initialCustomerId, location.pathname, navigate, toast]);

  const customerQuery = useQuery({
    queryKey: ['payment-customer-search', customerSearch],
    queryFn: () =>
      api
        .get<Paginated<Customer>>('/customers', {
          params: {
            ...(customerSearch.trim() ? { search: customerSearch.trim() } : {}),
            page: 1,
            pageSize: 20,
          },
        })
        .then((response) => response.data),
  });

  const paymentParams = useMemo(
    () => ({
      page,
      pageSize: 20,
      ...(search.trim() ? { search: search.trim() } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
    }),
    [page, search, from, to],
  );
  const paymentQuery = useQuery({
    queryKey: ['payments', paymentParams],
    queryFn: () =>
      api.get<PaymentList>('/payments', { params: paymentParams }).then((response) => response.data),
  });

  const submitPayment = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedAmount = Number(amount.replace(/\D/g, ''));
    if (!selectedCustomer) {
      toast.error('Vui lòng chọn khách hàng');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error('Số tiền thu phải lớn hơn 0');
      return;
    }

    setSaving(true);
    try {
      await api.post('/payments', {
        customerId: selectedCustomer.id,
        amount: parsedAmount,
        paidAt,
        revenueDate: revenueDate || undefined,
        method: method || undefined,
        note: note.trim() || undefined,
      });
      toast.success(`Đã ghi nhận khoản thu cho ${selectedCustomer.fullName}`);
      setSelectedCustomer(null);
      setCustomerSearch('');
      setAmount('');
      setPaidAt(todayInput());
      setRevenueDate('');
      setMethod('Chuyển khoản');
      setNote('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['payments'] }),
        queryClient.invalidateQueries({ queryKey: ['customers'] }),
        queryClient.invalidateQueries({ queryKey: ['customer-detail'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] }),
      ]);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setFrom('');
    setTo('');
    setPage(1);
  };

  const clearSelectedCustomer = () => {
    setSelectedCustomer(null);
    setCustomerSearch('');
  };

  return (
    <div>
      <PageHeader
        title="Thu tiền"
        description="Ghi nhận thanh toán của khách hàng và theo dõi lịch sử thu trong phạm vi tài khoản."
        actions={
          <Button variant="secondary" icon={Users} onClick={() => navigate('/customers')}>
            Quản lý khách hàng
          </Button>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <div className="card flex items-center gap-3 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <CircleDollarSign className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Tổng thu hợp lệ
            </p>
            <p className="mt-1 truncate text-xl font-bold text-slate-900">
              {paymentQuery.data ? formatCurrency(paymentQuery.data.totalAmount) : '—'}
            </p>
            <p className="text-xs text-slate-400">Theo bộ lọc lịch sử thu</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <FileCheck2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Khoản thu trong kết quả
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {paymentQuery.data ? formatNumber(paymentQuery.data.meta.total) : '—'}
            </p>
            <p className="text-xs text-slate-400">Bao gồm khoản hợp lệ và đã hủy</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4 sm:col-span-2 xl:col-span-1">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
            <UserRound className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Nhân viên ghi nhận
            </p>
            <p className="mt-1 truncate text-xl font-bold text-slate-900">{user?.fullName ?? '—'}</p>
            <p className="text-xs text-slate-400">Tự động lưu theo tài khoản đang đăng nhập</p>
          </div>
        </div>
      </div>

      <section id="payment-entry" className="card mb-5 overflow-hidden">
        <div className="flex items-start gap-3 border-b border-slate-700 bg-slate-900 px-4 py-4 text-white sm:px-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
            <HandCoins className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-bold text-white">Ghi nhận khoản thu mới</h2>
            <p className="mt-0.5 text-sm text-slate-300">
              Chọn khách hàng, nhập số tiền thực nhận và thông tin thanh toán.
            </p>
          </div>
        </div>
        <form onSubmit={submitPayment} className="space-y-5 p-4 sm:p-5">
          <div>
            <Field
              label="Tìm khách hàng"
              required
              hint={selectedCustomer ? undefined : 'Chọn trong danh sách hoặc tìm theo tên, mã khách hàng, số điện thoại.'}
            >
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  className="pl-9"
                  placeholder="Tìm theo tên, mã hoặc số điện thoại..."
                  value={selectedCustomer ? `${selectedCustomer.fullName} • ${selectedCustomer.phone}` : customerSearch}
                  onChange={(event) => {
                    setSelectedCustomer(null);
                    setCustomerSearch(event.target.value);
                  }}
                />
              </div>
            </Field>
            {!selectedCustomer ? (
              <div className="mt-2 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white">
                {customerQuery.isLoading ? (
                  <p className="px-3 py-4 text-sm text-slate-500">Đang tải danh sách khách hàng...</p>
                ) : customerQuery.isError ? (
                  <div className="p-2">
                    <ErrorBlock
                      message={getErrorMessage(customerQuery.error)}
                      onRetry={() => customerQuery.refetch()}
                    />
                  </div>
                ) : customerQuery.data?.data.length ? (
                  customerQuery.data.data.map((customer) => (
                    <button
                      key={customer.id}
                      type="button"
                      onClick={() => {
                        setSelectedCustomer(customer);
                        setCustomerSearch('');
                      }}
                      className="flex w-full items-center justify-between gap-3 border-b border-slate-100 px-3 py-2.5 text-left last:border-0 hover:bg-brand-50 focus:bg-brand-50 focus:outline-none"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-slate-800">
                          {customer.fullName}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {customer.code} · {customer.phone}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs text-slate-500">
                        Phụ trách: {customer.employee.fullName}
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="px-3 py-4 text-sm text-slate-500">
                    {customerSearch.trim()
                      ? 'Không tìm thấy khách hàng phù hợp.'
                      : 'Chưa có khách hàng để hiển thị.'}
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-emerald-700 ring-1 ring-emerald-100">
                    <Users className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">{selectedCustomer.fullName}</p>
                    <p className="mt-0.5 truncate text-xs text-slate-600">
                      {selectedCustomer.code} · {selectedCustomer.phone}
                      <span className="hidden sm:inline">
                        {' '}· Phụ trách: {selectedCustomer.employee.fullName}
                      </span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Đã thu</p>
                    <p className="text-sm font-bold text-emerald-700">
                      {formatCurrency(selectedCustomer.totalCollected ?? 0)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={clearSelectedCustomer}
                  >
                    Đổi khách
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-800">Thông tin thanh toán</h3>
              <span className="text-xs text-slate-500">
                Nhân viên thu: <b className="text-slate-700">{user?.fullName ?? '—'}</b>
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Field label="Số tiền đã thu (đ)" required>
                <Input
                  inputMode="numeric"
                  placeholder="VD: 5.000.000"
                  className="font-semibold"
                  value={amount}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, '');
                    setAmount(digits ? Number(digits).toLocaleString('vi-VN') : '');
                  }}
                  required
                />
              </Field>
              <Field label="Ngày thu tiền" required>
                <Input
                  type="date"
                  value={paidAt}
                  onChange={(event) => setPaidAt(event.target.value)}
                  required
                />
              </Field>
              <Field label="Ngày tính doanh thu" hint="Để trống dùng cấu hình hệ thống.">
                <Input
                  type="date"
                  value={revenueDate}
                  onChange={(event) => setRevenueDate(event.target.value)}
                />
              </Field>
              <Field label="Phương thức thanh toán">
                <Select value={method} onChange={(event) => setMethod(event.target.value)}>
                  {['Tiền mặt', 'Chuyển khoản', 'QR Code', 'Khác'].map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </div>

          <div className="grid items-end gap-3 border-t border-slate-100 pt-4 sm:grid-cols-[minmax(0,1fr)_220px]">
            <Field label="Ghi chú">
              <Textarea
                rows={1}
                className="min-h-[42px] resize-y"
                placeholder="Nội dung chuyển khoản, đợt thanh toán..."
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </Field>
            <Button type="submit" icon={Plus} loading={saving} className="h-[42px] w-full">
              Ghi nhận khoản thu
            </Button>
          </div>
        </form>
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="font-bold text-slate-900">Lịch sử thu tiền</h2>
            <p className="mt-0.5 text-xs text-slate-500">Tra cứu, lọc ngày thu và đối chiếu nhân viên ghi nhận.</p>
          </div>
          <Badge color="slate">
            {paymentQuery.data ? `${formatNumber(paymentQuery.data.meta.total)} khoản` : 'Đang tải'}
          </Badge>
        </div>
        <div className="grid gap-2 border-b border-slate-100 p-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Tìm khách hàng, mã KH, ghi chú..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>
          <Input
            type="date"
            value={from}
            aria-label="Từ ngày thu"
            onChange={(event) => {
              setFrom(event.target.value);
              setPage(1);
            }}
          />
          <div className="flex gap-2">
            <Input
              type="date"
              value={to}
              aria-label="Đến ngày thu"
              onChange={(event) => {
                setTo(event.target.value);
                setPage(1);
              }}
            />
            <Button variant="secondary" onClick={resetFilters}>
              Xóa lọc
            </Button>
          </div>
        </div>

        {paymentQuery.isLoading ? (
          <LoadingBlock label="Đang tải lịch sử thu tiền..." />
        ) : paymentQuery.isError ? (
          <ErrorBlock message={getErrorMessage(paymentQuery.error)} onRetry={() => paymentQuery.refetch()} />
        ) : !paymentQuery.data?.data.length ? (
          <EmptyState
            icon={Wallet}
            title="Chưa có khoản thu phù hợp"
            description="Chọn khách hàng và nhập khoản tiền đã nhận ở biểu mẫu phía trên."
            action={
              <Button icon={ArrowRight} onClick={() => document.getElementById('payment-entry')?.scrollIntoView({ behavior: 'smooth' })}>
                Nhập khoản thu
              </Button>
            }
          />
        ) : (
          <>
            <TableWrap>
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-th">Ngày thu</th>
                  <th className="table-th">Khách hàng</th>
                  <th className="table-th">Nhân viên phụ trách</th>
                  <th className="table-th">Nhân viên thu</th>
                  <th className="table-th">Phương thức</th>
                  <th className="table-th">Ghi chú</th>
                  <th className="table-th text-right">Số tiền</th>
                  <th className="table-th">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paymentQuery.data.data.map((payment) => (
                  <tr key={payment.id} className={payment.status === 'VOID' ? 'bg-rose-50/40' : 'hover:bg-slate-50'}>
                    <td className="table-td whitespace-nowrap">
                      {formatDate(payment.paidAt)}
                      {payment.revenueDate ? (
                        <div className="text-[11px] text-slate-400">Tính DT: {formatDate(payment.revenueDate)}</div>
                      ) : null}
                    </td>
                    <td className="table-td">
                      <div className="font-semibold text-slate-800">{payment.customer?.fullName ?? '—'}</div>
                      <div className="text-xs text-slate-500">
                        {payment.customer?.code ?? ''} {payment.customer?.phone ? `· ${payment.customer.phone}` : ''}
                      </div>
                    </td>
                    <td className="table-td">{payment.employee?.fullName ?? '—'}</td>
                    <td className="table-td">{payment.createdBy?.fullName ?? '—'}</td>
                    <td className="table-td">{payment.method ?? '—'}</td>
                    <td className="table-td max-w-[220px] truncate" title={payment.note ?? ''}>
                      {payment.note ?? '—'}
                    </td>
                    <td className={`table-td whitespace-nowrap text-right font-semibold ${payment.status === 'VOID' ? 'text-slate-400 line-through' : 'text-emerald-700'}`}>
                      {formatCurrency(payment.amount)}
                    </td>
                    <td className="table-td">
                      <Badge color={payment.status === 'VOID' ? 'red' : 'green'}>
                        {payment.status === 'VOID' ? 'Đã hủy' : 'Hợp lệ'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <Pagination
              page={paymentQuery.data.meta.page}
              totalPages={paymentQuery.data.meta.totalPages}
              total={paymentQuery.data.meta.total}
              onChange={setPage}
            />
          </>
        )}
      </section>
    </div>
  );
}
