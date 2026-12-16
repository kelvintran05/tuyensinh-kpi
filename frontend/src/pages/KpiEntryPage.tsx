import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  AutoComplete,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Input,
  InputNumber,
  Progress,
  Row,
  Select,
  Segmented,
  Space,
  Spin,
  Statistic,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  CheckOutlined,
  CloseOutlined,
  DownloadOutlined,
  EditOutlined,
  PlusOutlined,
  SaveOutlined,
  SearchOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, downloadKpiEntriesReport, getErrorMessage } from '../api/client';
import { useAuth } from '../contexts/AuthContext';

const { Text, Title } = Typography;

const SALESPERSON_NAMES = ['Uyên', 'Kim', 'Lan'];
const EMPLOYEE_COLORS = ['#1677ff', '#13a8a8', '#9254de'];
const LEVEL_COLORS: Record<string, string> = {
  A: 'red',
  B: 'volcano',
  C: 'orange',
  D: 'gold',
  E: 'green',
  F: 'blue',
};
const LEVEL_OPTIONS = ['A', 'B', 'C', 'D', 'E', 'F'].map((level) => ({
  label: level,
  value: level,
}));

interface Employee {
  id: string;
  fullName: string;
  status: string;
}

interface KpiEntry {
  id: string;
  date: string;
  employeeId: string;
  employeeName: string;
  customerName: string;
  course: string | null;
  levelCode: string;
  amount: number;
}

interface EmployeeSummary {
  employeeId: string;
  employeeName: string;
  customerCount: number;
  amount: number;
}

interface KpiReport {
  summary: {
    customerCount: number;
    amount: number;
    employees: EmployeeSummary[];
  };
  entries: KpiEntry[];
}

interface MonthlyTarget {
  month: string;
  amount: number;
}

interface EntryDraft {
  date: string;
  customerName: string;
  course: string;
  levelCode: string;
  amount: number;
}

interface GridEntry extends KpiEntry {
  isDraft?: boolean;
}

const COURSE_OPTIONS = [
  'TC – Quản trị mạng máy tính',
  'TC – Kế toán doanh nghiệp',
  'TC – Kỹ thuật chế biến món ăn',
  'TC – Hướng dẫn du lịch',
  'TC – Quản trị khách sạn',
  'TC – Quản trị dịch vụ giải trí thể thao',
  'SC/NH – Bếp Âu–Á',
  'SC/NH – Bếp Hoa',
  'SC/NH – Bếp Nhật',
  'SC/NH – Bếp Chay',
  'SC/NH – Bếp Việt Nam',
  'SC/NH – Bếp Quốc tế',
  'SC/NH – Bếp Căn-tin',
  'SC/NH – Quản lí bếp nhà hàng',
  'SC/NH – Kĩ thuật cắt tỉa rau, củ, quả',
  'SC/NH – Nghệ thuật trang trí món ăn',
  'SC/NH – Bartender',
  'SC/NH – Pha chế tổng hợp',
  'SC/NH – Chuyên gia pha chế',
  'SC/NH – Bánh Âu căn bản',
  'SC/NH – Bánh Âu nâng cao',
  'SC/NH – Chuyên gia bánh Âu',
  'SC/NH – Bánh nướng tổng hợp',
  'SC/NH – Bánh nướng nâng cao',
  'SC/NH – Chuyên gia bánh nướng',
  'SC/NH – Bánh kem',
  'SC/NH – Quản lí nhà hàng',
  'SC/NH – Quản lí khách sạn và resort',
  'SC/NH – Nghiệp vụ lễ tân khách sạn',
  'SC/NH – Nghiệp vụ phục vụ phòng',
  'SC/NH – Nghiệp vụ phục vụ bàn nhà hàng',
  'SC/NH – Quản trị kinh doanh ẩm thực',
  'SC/NH – Quản lí yến tiệc và hội nghị',
  'SC/NH – Tổ chức lễ hội và sự kiện',
  'SC/NH – Kĩ năng quan hệ công chúng',
  'QUẢN LÍ BẾP ĂN NHÀ TRƯỜNG',
  'DOANH NGHIỆP',
];

function getToday(): string {
  return dayjs().format('YYYY-MM-DD');
}

function formatCurrency(value: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(value)} đ`;
}

function formatCurrencyInput(value?: string | number): string {
  if (value === undefined || value === '') return '';
  const amount = Number(value);
  return Number.isFinite(amount) ? `${new Intl.NumberFormat('vi-VN').format(amount)} đ` : '';
}

function parseCurrencyInput(value?: string): string {
  return value?.replace(/[^\d]/g, '') ?? '';
}

function formatDate(value: string): string {
  return dayjs(value).format('DD/MM/YYYY');
}

function monthLabel(value: string): string {
  return dayjs(`${value}-01`).format('MM/YYYY');
}

function getMonthPeriod(month: string) {
  return {
    from: `${month}-07`,
    to: dayjs(`${month}-01`).endOf('month').format('YYYY-MM-DD'),
  };
}

function normalizeName(value: string): string {
  return value.trim().toLocaleLowerCase('vi');
}

function employeeColor(index: number): string {
  return EMPLOYEE_COLORS[index % EMPLOYEE_COLORS.length];
}

function EntryTable({
  entries,
  employees,
  search,
}: {
  entries: KpiEntry[];
  employees: EmployeeSummary[];
  search: string;
}) {
  const [layout, setLayout] = useState<'all' | 'employee'>('all');
  const filteredEntries = useMemo(() => {
    const query = normalizeName(search);
    if (!query) return entries;
    return entries.filter((entry) =>
      [entry.customerName, entry.employeeName, entry.course ?? '', entry.levelCode]
        .some((value) => normalizeName(value).includes(query)),
    );
  }, [entries, search]);

  const columns: ColumnsType<KpiEntry> = [
    { title: 'Ngày', dataIndex: 'date', width: 110, render: formatDate },
    { title: 'Nhân viên', dataIndex: 'employeeName', width: 130 },
    { title: 'Tên khách hàng', dataIndex: 'customerName', width: 190 },
    {
      title: 'Khóa học tư vấn',
      dataIndex: 'course',
      width: 230,
      render: (course: string | null) => (
        <span className="kpi-course-value">{course || '—'}</span>
      ),
    },
    {
      title: 'Mức độ',
      dataIndex: 'levelCode',
      width: 90,
      render: (level: string) => <Tag color={LEVEL_COLORS[level] ?? 'default'}>{level}</Tag>,
    },
    {
      title: 'Tiền đã thu',
      dataIndex: 'amount',
      align: 'right',
      width: 150,
      render: (amount: number) => <Text strong>{formatCurrency(amount)}</Text>,
    },
  ];

  return (
    <Card
      className="kpi-entry-table"
      title="Chi tiết khách hàng"
      extra={
        <Segmented
          value={layout}
          options={[
            { label: 'Bảng chung', value: 'all' },
            { label: 'Theo nhân viên', value: 'employee' },
          ]}
          onChange={(value) => setLayout(value as 'all' | 'employee')}
        />
      }
    >
      {layout === 'all' ? (
        <Table<KpiEntry>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={filteredEntries}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          scroll={{ x: 900 }}
          locale={{ emptyText: <Empty description="Chưa có khách hàng trong kỳ này" /> }}
        />
      ) : (
        <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
          {employees.map((employee, index) => {
            const employeeEntries = filteredEntries.filter(
              (entry) => entry.employeeId === employee.employeeId,
            );
            return (
              <Card
                key={employee.employeeId}
                size="small"
                title={
                  <Space>
                    <span
                      className="kpi-employee-dot"
                      style={{ backgroundColor: employeeColor(index) }}
                    />
                    {employee.employeeName}
                    <Tag color="blue">{employeeEntries.length} khách</Tag>
                  </Space>
                }
              >
                <Table<KpiEntry>
                  rowKey="id"
                  size="small"
                  columns={columns.filter(
                    (column) => !('dataIndex' in column) || column.dataIndex !== 'employeeName',
                  )}
                  dataSource={employeeEntries}
                  pagination={{ pageSize: 6, showSizeChanger: false }}
                  scroll={{ x: 780 }}
                  locale={{ emptyText: 'Chưa có dữ liệu' }}
                />
              </Card>
            );
          })}
        </Space>
      )}
    </Card>
  );
}

function EmployeeEntryGrid({
  employee,
  color,
  entries,
  year,
  onSaved,
}: {
  employee: Employee;
  color: string;
  entries: KpiEntry[];
  year: string;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<EntryDraft | null>(null);
  const [draft, setDraft] = useState<EntryDraft>({
    date: year === dayjs().format('YYYY') ? getToday() : `${year}-01-01`,
    customerName: '',
    course: '',
    levelCode: '',
    amount: 0,
  });
  const employeeEntries = useMemo(
    () => entries.filter((entry) => entry.employeeId === employee.id),
    [entries, employee.id],
  );
  const totalAmount = employeeEntries.reduce((sum, entry) => sum + Number(entry.amount || 0), 0);

  const updateDraft = <K extends keyof EntryDraft>(field: K, value: EntryDraft[K]) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };

  const updateEditDraft = <K extends keyof EntryDraft>(field: K, value: EntryDraft[K]) => {
    setEditDraft((current) => current ? { ...current, [field]: value } : current);
  };

  const rowDraft = (record: GridEntry): EntryDraft | null => {
    if (record.isDraft) return draft;
    return record.id === editingId ? editDraft : null;
  };

  const updateRowDraft = <K extends keyof EntryDraft>(
    record: GridEntry,
    field: K,
    value: EntryDraft[K],
  ) => {
    if (record.isDraft) updateDraft(field, value);
    else updateEditDraft(field, value);
  };

  const beginEdit = (record: GridEntry) => {
    setEditingId(record.id);
    setEditDraft({
      date: record.date,
      customerName: record.customerName,
      course: record.course ?? '',
      levelCode: record.levelCode,
      amount: Number(record.amount || 0),
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditDraft(null);
  };

  const saveEditedEntry = async (id: string) => {
    if (!editDraft) return;
    if (!editDraft.customerName.trim()) {
      message.warning('Vui lòng nhập tên khách hàng');
      return;
    }
    if (!editDraft.levelCode) {
      message.warning('Vui lòng chọn mức độ A–F');
      return;
    }
    setSavingId(id);
    try {
      await api.patch(`/customers/kpi-entries/${id}`, {
        date: editDraft.date,
        employeeId: employee.id,
        customerName: editDraft.customerName.trim(),
        course: editDraft.course.trim(),
        levelCode: editDraft.levelCode,
        amount: Number(editDraft.amount || 0),
      });
      message.success('Đã cập nhật khách hàng');
      cancelEdit();
      onSaved();
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setSavingId(null);
    }
  };

  const saveEntry = async () => {
    if (!draft.customerName.trim()) {
      message.warning('Vui lòng nhập tên khách hàng');
      return;
    }
    if (!draft.levelCode) {
      message.warning('Vui lòng chọn mức độ A–F');
      return;
    }
    setSaving(true);
    try {
      await api.post('/customers/kpi-entries', {
        date: draft.date,
        employeeId: employee.id,
        customerName: draft.customerName.trim(),
        course: draft.course.trim(),
        levelCode: draft.levelCode,
        amount: Number(draft.amount || 0),
      });
      message.success(`Đã lưu khách hàng cho ${employee.fullName}`);
      setDraft({
        date: year === dayjs().format('YYYY') ? getToday() : `${year}-01-01`,
        customerName: '',
        course: '',
        levelCode: '',
        amount: 0,
      });
      onSaved();
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const isEditing = Boolean(editingId);

  const columns: ColumnsType<GridEntry> = [
    {
      title: 'Ngày',
      dataIndex: 'date',
      width: 136,
      render: (_value: string, record) => {
        const values = rowDraft(record);
        return values ? (
          <DatePicker
            value={dayjs(values.date)}
            format="DD/MM/YYYY"
            allowClear={false}
            style={{ width: '100%' }}
            onChange={(date: Dayjs | null) =>
              date && updateRowDraft(record, 'date', date.format('YYYY-MM-DD'))
            }
          />
        ) : (
          formatDate(record.date)
        );
      },
    },
    {
      title: 'Tên khách hàng',
      dataIndex: 'customerName',
      width: 200,
      render: (value: string, record) => {
        const values = rowDraft(record);
        return values ? (
          <Input
            value={values.customerName}
            placeholder="Nhập tên khách hàng"
            onChange={(event) => updateRowDraft(record, 'customerName', event.target.value)}
          />
        ) : (
          value
        );
      },
    },
    {
      title: 'Khóa học tư vấn',
      dataIndex: 'course',
      width: 300,
      render: (value: string | null, record) => {
        const values = rowDraft(record);
        return values ? (
          <AutoComplete
            value={values.course}
            options={COURSE_OPTIONS.map((course) => ({ value: course }))}
            placeholder="Chọn hoặc nhập khóa học"
            popupMatchSelectWidth={false}
            allowClear
            onChange={(course) => updateRowDraft(record, 'course', course ?? '')}
            style={{ width: '100%' }}
          />
        ) : (
          <span className="kpi-course-value">{value || '—'}</span>
        );
      },
    },
    {
      title: 'Mức độ',
      dataIndex: 'levelCode',
      width: 96,
      render: (level: string, record) => {
        const values = rowDraft(record);
        return values ? (
          <Select
            value={values.levelCode || undefined}
            options={LEVEL_OPTIONS}
            placeholder="A–F"
            onChange={(value: string) => updateRowDraft(record, 'levelCode', value)}
            style={{ width: '100%' }}
          />
        ) : (
          <Tag color={LEVEL_COLORS[level] ?? 'default'}>{level}</Tag>
        );
      },
    },
    {
      title: 'Tiền đã thu (đ)',
      dataIndex: 'amount',
      align: 'right',
      width: 150,
      render: (amount: number, record) => {
        const values = rowDraft(record);
        return values ? (
          <InputNumber
            min={0}
            precision={0}
            controls={false}
            value={values.amount}
            formatter={formatCurrencyInput}
            parser={parseCurrencyInput}
            placeholder="0"
            className="kpi-currency-input"
            onChange={(value) => updateRowDraft(record, 'amount', Number(value ?? 0))}
            style={{ width: '100%' }}
          />
        ) : (
          formatCurrency(amount)
        );
      },
    },
    {
      title: '',
      key: 'action',
      width: 84,
      align: 'center',
      render: (_value, record) => {
        if (record.id === editingId) {
          return (
            <Space size={4}>
              <Tooltip title="Lưu thay đổi">
                <Button
                  type="primary"
                  icon={<SaveOutlined />}
                  aria-label="Lưu thay đổi"
                  loading={savingId === record.id}
                  onClick={() => saveEditedEntry(record.id)}
                />
              </Tooltip>
              <Tooltip title="Hủy sửa">
                <Button
                  icon={<CloseOutlined />}
                  aria-label="Hủy sửa"
                  disabled={savingId === record.id}
                  onClick={cancelEdit}
                />
              </Tooltip>
            </Space>
          );
        }
        return (
          <Tooltip title="Sửa dòng">
            <Button
              type="text"
              icon={<EditOutlined />}
              aria-label="Sửa dòng"
              disabled={isEditing}
              onClick={() => beginEdit(record)}
            />
          </Tooltip>
        );
      },
    },
  ];

  return (
    <Card
      className="kpi-input-grid"
      style={{ borderTopColor: color }}
      title={
        <Space size={8}>
          <span className="kpi-employee-dot" style={{ backgroundColor: color }} />
          <span>{employee.fullName}</span>
        </Space>
      }
      extra={
        <Space size={6}>
          <Tag color="blue">{employeeEntries.length} khách</Tag>
          <Tag color="green">{formatCurrency(totalAmount)}</Tag>
        </Space>
      }
    >
      <div className="kpi-entry-form">
        <div className="kpi-entry-form-head">
          <div>
            <Text strong className="kpi-entry-form-title">Thêm khách hàng mới</Text>
            <Text type="secondary" className="kpi-entry-form-subtitle">
              Nhập thông tin khách hàng rồi nhấn “Lưu khách hàng”.
            </Text>
          </div>
          {isEditing && (
            <Tag color="processing">Đang sửa một dòng — lưu hoặc hủy để thêm khách mới</Tag>
          )}
        </div>
        <div className="kpi-entry-form-grid">
          <div className="kpi-field kpi-field-date">
            <label className="kpi-field-label">Ngày</label>
            <DatePicker
              value={dayjs(draft.date)}
              format="DD/MM/YYYY"
              allowClear={false}
              disabled={isEditing}
              style={{ width: '100%' }}
              onChange={(date: Dayjs | null) =>
                date && updateDraft('date', date.format('YYYY-MM-DD'))
              }
            />
          </div>
          <div className="kpi-field kpi-field-name">
            <label className="kpi-field-label">Tên khách hàng</label>
            <Input
              value={draft.customerName}
              placeholder="Nhập tên khách hàng"
              disabled={isEditing}
              onChange={(event) => updateDraft('customerName', event.target.value)}
              onPressEnter={saveEntry}
            />
          </div>
          <div className="kpi-field kpi-field-course">
            <label className="kpi-field-label">Khóa học tư vấn</label>
            <AutoComplete
              value={draft.course}
              options={COURSE_OPTIONS.map((course) => ({ value: course }))}
              placeholder="Chọn hoặc nhập khóa học"
              popupMatchSelectWidth={false}
              allowClear
              disabled={isEditing}
              onChange={(course) => updateDraft('course', course ?? '')}
              style={{ width: '100%' }}
            />
          </div>
          <div className="kpi-field kpi-field-level">
            <label className="kpi-field-label">Mức độ</label>
            <Select
              value={draft.levelCode || undefined}
              options={LEVEL_OPTIONS}
              placeholder="A–F"
              disabled={isEditing}
              onChange={(value: string) => updateDraft('levelCode', value)}
              style={{ width: '100%' }}
            />
          </div>
          <div className="kpi-field kpi-field-amount">
            <label className="kpi-field-label">Tiền đã thu (đ)</label>
            <InputNumber
              min={0}
              precision={0}
              controls={false}
              value={draft.amount}
              formatter={formatCurrencyInput}
              parser={parseCurrencyInput}
              placeholder="0"
              className="kpi-currency-input"
              disabled={isEditing}
              onChange={(value) => updateDraft('amount', Number(value ?? 0))}
              style={{ width: '100%' }}
            />
          </div>
          <div className="kpi-field kpi-field-action">
            <Button
              type="primary"
              icon={<CheckOutlined />}
              loading={saving}
              disabled={isEditing}
              onClick={saveEntry}
            >
              Lưu khách hàng
            </Button>
          </div>
        </div>
      </div>

      <div className="kpi-entry-list-head">
        <div>
          <Text strong>Danh sách khách hàng</Text>
          <Text type="secondary" className="kpi-entry-list-subtitle">
            {employeeEntries.length
              ? 'Nhấn biểu tượng bút ở cuối dòng để sửa dữ liệu đã lưu'
              : 'Chưa có khách hàng nào'}
          </Text>
        </div>
      </div>
      <Table<GridEntry>
        rowKey="id"
        size="middle"
        columns={columns}
        dataSource={employeeEntries}
        rowClassName={(record) => (record.id === editingId ? 'kpi-editing-row' : '')}
        pagination={{ pageSize: 8, showSizeChanger: false }}
        scroll={{ x: 966 }}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Chưa có khách hàng — hãy thêm ở biểu mẫu phía trên"
            />
          ),
        }}
      />
    </Card>
  );
}

export default function KpiEntryPage() {
  const { user } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedMonth, setSelectedMonth] = useState('2026-10');
  const [reportRange, setReportRange] = useState<[Dayjs, Dayjs]>(() => {
    const initialPeriod = getMonthPeriod(dayjs().format('YYYY-MM'));
    return [dayjs(initialPeriod.from), dayjs(initialPeriod.to)];
  });
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>();
  const [activeEmployeeId, setActiveEmployeeId] = useState<string>();
  const [search, setSearch] = useState('');
  const [monthReport, setMonthReport] = useState<KpiReport | null>(null);
  const [yearEntries, setYearEntries] = useState<KpiEntry[]>([]);
  const [monthlyTarget, setMonthlyTarget] = useState(0);
  const [targetInput, setTargetInput] = useState<number | string | null>(0);
  const [targetSaving, setTargetSaving] = useState(false);
  const [targetError, setTargetError] = useState('');
  const [reportLoading, setReportLoading] = useState(true);
  const [gridLoading, setGridLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [activeTab, setActiveTab] = useState('summary');

  const reportFrom = reportRange[0].format('YYYY-MM-DD');
  const reportTo = reportRange[1].format('YYYY-MM-DD');
  const year = selectedMonth.slice(0, 4);
  const yearFrom = `${year}-01-01`;
  const yearTo = `${year}-12-31`;
  const canConfigureKpi =
    user?.role === 'ADMIN' || (user?.role === 'MANAGER' && user.canConfigureKpi);

  useEffect(() => {
    api.get<Employee[]>('/employees/options')
      .then((response) => setEmployees(response.data.filter((employee) => employee.status === 'ACTIVE')))
      .catch((error: unknown) => {
        message.error(getErrorMessage(error));
      });
  }, []);

  useEffect(() => {
    let active = true;
    setReportLoading(true);
    const params: Record<string, string> = {
      from: reportFrom,
      to: reportTo,
    };
    if (selectedEmployeeId) params.employeeId = selectedEmployeeId;
    api.get<KpiReport>('/customers/kpi-entries', { params })
      .then((response) => {
        if (active) setMonthReport(response.data);
      })
      .catch((error: unknown) => {
        if (active) {
          setMonthReport(null);
          message.error(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) setReportLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reportFrom, reportTo, selectedEmployeeId]);

  useEffect(() => {
    let active = true;
    setGridLoading(true);
    api.get<KpiReport>('/customers/kpi-entries', {
      params: { from: yearFrom, to: yearTo },
    })
      .then((response) => {
        if (active) setYearEntries(response.data.entries);
      })
      .catch((error: unknown) => {
        if (active) {
          setYearEntries([]);
          message.error(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) setGridLoading(false);
      });
    return () => {
      active = false;
    };
  }, [yearFrom, yearTo]);

  useEffect(() => {
    let active = true;
    setTargetError('');
    api.get<MonthlyTarget | null>('/customers/kpi-entries/monthly-target', {
      params: { month: selectedMonth },
    })
      .then((response) => {
        if (!active) return;
        const amount = Number(response.data?.amount ?? 0);
        setMonthlyTarget(amount);
        setTargetInput(amount);
      })
      .catch((error: unknown) => {
        if (active) {
          setTargetError(getErrorMessage(error));
        }
      });
    return () => {
      active = false;
    };
  }, [selectedMonth]);

  const salesEmployees = useMemo(() => {
    const byName = SALESPERSON_NAMES.map((name) =>
      employees.find((employee) => normalizeName(employee.fullName) === normalizeName(name)),
    ).filter((employee): employee is Employee => Boolean(employee));
    if (byName.length) return byName;
    return employees.slice(0, 3);
  }, [employees]);

  const activeEmployee =
    salesEmployees.find((employee) => employee.id === activeEmployeeId) ?? salesEmployees[0];
  const activeEmployeeIndex = activeEmployee
    ? salesEmployees.findIndex((employee) => employee.id === activeEmployee.id)
    : 0;

  const employeeSummaries = useMemo(() => {
    const allowedIds = new Set(salesEmployees.map((employee) => employee.id));
    return (monthReport?.summary.employees ?? []).filter((summary) =>
      allowedIds.has(summary.employeeId),
    );
  }, [monthReport, salesEmployees]);

  const filteredEntries = useMemo(() => {
    if (!selectedEmployeeId) return monthReport?.entries ?? [];
    return (monthReport?.entries ?? []).filter(
      (entry) => entry.employeeId === selectedEmployeeId,
    );
  }, [monthReport, selectedEmployeeId]);

  const chartData = employeeSummaries.map((employee, index) => ({
    ...employee,
    color: employeeColor(index),
  }));
  const reportAmount = Number(monthReport?.summary.amount ?? 0);
  const customerCount = Number(monthReport?.summary.customerCount ?? 0);
  const averageAmount = customerCount > 0 ? reportAmount / customerCount : 0;
  const attainment = monthlyTarget > 0 ? (reportAmount / monthlyTarget) * 100 : 0;
  const remaining = Math.max(monthlyTarget - reportAmount, 0);

  const refreshYearEntries = () => {
    api.get<KpiReport>('/customers/kpi-entries', {
      params: { from: yearFrom, to: yearTo },
    })
      .then((response) => setYearEntries(response.data.entries))
      .catch((error: unknown) => {
        message.error(getErrorMessage(error));
      });
  };

  const saveMonthlyTarget = async () => {
    if (!canConfigureKpi) return;
    setTargetSaving(true);
    setTargetError('');
    try {
      const response = await api.put<MonthlyTarget>(
        '/customers/kpi-entries/monthly-target',
        { month: selectedMonth, amount: Number(targetInput ?? 0) },
      );
      const savedAmount = Number(response.data.amount);
      setMonthlyTarget(savedAmount);
      setTargetInput(savedAmount);
      message.success(`Đã lưu KPI tháng ${monthLabel(selectedMonth)}`);
    } catch (error) {
      const errorMessage = getErrorMessage(error);
      setTargetError(errorMessage);
      message.error(errorMessage);
    } finally {
      setTargetSaving(false);
    }
  };

  const exportReport = async () => {
    setExporting(true);
    try {
      await downloadKpiEntriesReport({
        from: reportFrom,
        to: reportTo,
        employeeId: selectedEmployeeId,
      });
      message.success('Đã tải báo cáo Excel');
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setExporting(false);
    }
  };

  const summaryColumns: ColumnsType<EmployeeSummary & { color: string }> = [
    {
      title: 'Nhân viên',
      dataIndex: 'employeeName',
      render: (name: string, employee) => (
        <Space>
          <span className="kpi-employee-dot" style={{ backgroundColor: employee.color }} />
          <Text strong>{name}</Text>
        </Space>
      ),
    },
    { title: 'Số khách', dataIndex: 'customerCount', align: 'center', width: 110 },
    {
      title: 'Doanh thu',
      dataIndex: 'amount',
      align: 'right',
      width: 160,
      render: (value: number) => formatCurrency(Number(value)),
    },
    {
      title: 'Tỷ trọng',
      dataIndex: 'amount',
      width: 180,
      render: (value: number) => {
        const percent = reportAmount > 0 ? (Number(value) / reportAmount) * 100 : 0;
        return <Progress percent={Number(percent.toFixed(1))} size="small" />;
      },
    },
  ];

  const monthPicker = (
    <DatePicker
      picker="month"
      value={dayjs(`${selectedMonth}-01`)}
      format="MM/YYYY"
      allowClear={false}
      onChange={(date) => date && setSelectedMonth(date.format('YYYY-MM'))}
    />
  );
  const reportRangePicker = (
    <DatePicker.RangePicker
      value={reportRange}
      format="DD/MM/YYYY"
      allowClear={false}
      onChange={(dates) => {
        if (dates?.[0] && dates[1]) setReportRange([dates[0], dates[1]]);
      }}
    />
  );

  const summaryContent = (
    <Spin spinning={reportLoading}>
      <Space orientation="vertical" size="large" style={{ width: '100%' }}>
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} xl={6}>
            <Card className="kpi-stat-card kpi-stat-blue">
              <Statistic title="Tổng khách hàng" value={customerCount} suffix="khách" />
            </Card>
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <Card className="kpi-stat-card kpi-stat-green">
              <Statistic
                title="Tổng tiền đã thu"
                value={reportAmount}
                formatter={(value) => formatCurrency(Number(value))}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <Card className="kpi-stat-card kpi-stat-purple">
              <Statistic
                title="Trung bình / khách"
                value={averageAmount}
                formatter={(value) => formatCurrency(Number(value))}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <Card className="kpi-stat-card kpi-stat-orange">
              <Statistic
                title="Mức hoàn thành KPI"
                value={Number(attainment.toFixed(1))}
                suffix="%"
                formatter={() => attainment.toFixed(1)}
                styles={{ content: { color: attainment >= 100 ? '#389e0d' : '#d48806' } }}
              />
            </Card>
          </Col>
        </Row>

        <Card
          className="kpi-monthly-target"
          title={`KPI tháng ${monthLabel(selectedMonth)}`}
          extra={
            <Space wrap>
              <Text type="secondary">
                Doanh thu đối chiếu: {formatDate(reportFrom)} – {formatDate(reportTo)}
              </Text>
              {monthPicker}
            </Space>
          }
        >
          <Row gutter={[20, 16]} align="middle">
            <Col xs={24} md={8}>
              <Statistic
                title="KPI mục tiêu"
                value={monthlyTarget}
                formatter={(value) => formatCurrency(Number(value))}
              />
            </Col>
            <Col xs={24} md={8}>
              <Statistic
                title="Còn thiếu"
                value={remaining}
                formatter={(value) => formatCurrency(Number(value))}
                styles={{ content: { color: remaining > 0 ? '#cf1322' : '#389e0d' } }}
              />
            </Col>
            <Col xs={24} md={8}>
              <Text type="secondary">Thực thu: </Text>
              <Text strong>{formatCurrency(reportAmount)}</Text>
              <Progress
                percent={Number(Math.min(attainment, 100).toFixed(1))}
                status={attainment >= 100 ? 'success' : 'active'}
                format={() => `${attainment.toFixed(1)}%`}
              />
            </Col>
          </Row>
          {canConfigureKpi && (
            <Space wrap style={{ marginTop: 16 }}>
              <Text strong>Thiết lập mục tiêu tháng:</Text>
              <InputNumber
                min={0}
                precision={0}
                controls={false}
                value={targetInput}
                formatter={formatCurrencyInput}
                parser={parseCurrencyInput}
                className="kpi-currency-input"
                onChange={(value) => setTargetInput(value)}
                style={{ width: 260 }}
              />
              <Button type="primary" loading={targetSaving} onClick={saveMonthlyTarget}>
                Lưu KPI tháng
              </Button>
            </Space>
          )}
          {targetError && (
            <Alert
              type="error"
              title={targetError}
              showIcon
              style={{ marginTop: 12 }}
            />
          )}
        </Card>

        <Row gutter={[16, 16]}>
          <Col xs={24} xl={14}>
            <Card title="Doanh thu theo nhân viên" className="kpi-chart-card">
              {chartData.length ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={chartData} margin={{ top: 16, right: 12, left: 8, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="employeeName" />
                    <YAxis tickFormatter={(value: number) => new Intl.NumberFormat('vi-VN', {
                      notation: 'compact',
                      maximumFractionDigits: 1,
                    }).format(value)} />
                    <ChartTooltip formatter={(value) => formatCurrency(Number(value))} />
                    <Bar dataKey="amount" name="Doanh thu" radius={[6, 6, 0, 0]}>
                      {chartData.map((employee) => (
                        <Cell key={employee.employeeId} fill={employee.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Empty description="Chưa có dữ liệu doanh thu" />
              )}
            </Card>
          </Col>
          <Col xs={24} xl={10}>
            <Card title="Tỷ trọng doanh thu" className="kpi-chart-card">
              {chartData.some((item) => item.amount > 0) ? (
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={chartData.filter((item) => item.amount > 0)}
                      dataKey="amount"
                      nameKey="employeeName"
                      innerRadius={62}
                      outerRadius={105}
                      paddingAngle={3}
                      label={({ name, percent }) =>
                        `${name} ${(Number(percent) * 100).toFixed(0)}%`
                      }
                    >
                      {chartData.filter((item) => item.amount > 0).map((employee) => (
                        <Cell key={employee.employeeId} fill={employee.color} />
                      ))}
                    </Pie>
                    <ChartTooltip formatter={(value) => formatCurrency(Number(value))} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <Empty description="Chưa có doanh thu để thể hiện" />
              )}
            </Card>
          </Col>
        </Row>

        <Card className="kpi-entry-table" title="Bảng tổng hợp theo nhân viên">
          <Table<EmployeeSummary & { color: string }>
            rowKey="employeeId"
            size="middle"
            columns={summaryColumns}
            dataSource={chartData}
            pagination={false}
            scroll={{ x: 570 }}
            locale={{ emptyText: <Empty description="Chưa có dữ liệu trong kỳ" /> }}
            summary={(pageData) => {
              const totalCustomers = pageData.reduce((sum, row) => sum + row.customerCount, 0);
              const totalAmount = pageData.reduce((sum, row) => sum + Number(row.amount), 0);
              return (
                <Table.Summary.Row>
                  <Table.Summary.Cell index={0}><Text strong>Tổng cộng</Text></Table.Summary.Cell>
                  <Table.Summary.Cell index={1} align="center">
                    <Text strong>{totalCustomers}</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={2} align="right">
                    <Text strong>{formatCurrency(totalAmount)}</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={3}>
                    <Progress percent={reportAmount > 0 ? 100 : 0} size="small" />
                  </Table.Summary.Cell>
                </Table.Summary.Row>
              );
            }}
          />
        </Card>

        <EntryTable entries={filteredEntries} employees={employeeSummaries} search={search} />
      </Space>
    </Spin>
  );

  const inputContent = (
    <Spin spinning={gridLoading}>
      <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
        <Alert
          type="info"
          showIcon
          title={`Nhập liệu trực tiếp — năm ${year}`}
          description="Chọn nhân viên bên dưới, nhập thông tin vào biểu mẫu để thêm khách mới; nhấn biểu tượng bút ở cuối bảng để sửa dữ liệu đã lưu."
        />
        {salesEmployees.length > 0 && activeEmployee ? (
          <>
            <div className="kpi-entry-toolbar">
              <div className="kpi-entry-toolbar-select">
                <Text type="secondary" className="kpi-entry-toolbar-label">
                  Nhân viên nhập liệu
                </Text>
                <Segmented
                  size="large"
                  value={activeEmployee.id}
                  onChange={(value) => setActiveEmployeeId(String(value))}
                  options={salesEmployees.map((employee, index) => ({
                    value: employee.id,
                    label: (
                      <span className="kpi-employee-tab">
                        <span
                          className="kpi-employee-dot"
                          style={{ backgroundColor: employeeColor(index) }}
                        />
                        {employee.fullName}
                        <span className="kpi-employee-tab-count">
                          {yearEntries.filter((entry) => entry.employeeId === employee.id).length}
                        </span>
                      </span>
                    ),
                  }))}
                />
              </div>
              <Text type="secondary" className="kpi-entry-toolbar-hint">
                Đang xem dữ liệu năm {year}
              </Text>
            </div>
            <EmployeeEntryGrid
              key={activeEmployee.id}
              employee={activeEmployee}
              color={employeeColor(activeEmployeeIndex)}
              entries={yearEntries}
              year={year}
              onSaved={refreshYearEntries}
            />
          </>
        ) : (
          <Empty description="Không tìm thấy nhân viên để nhập liệu" />
        )}
      </Space>
    </Spin>
  );

  return (
    <div className="kpi-page">
      <div className="kpi-page-heading">
        <div>
          <Title level={2}>Theo dõi KPI tuyển sinh</Title>
          <Text type="secondary">Nhập liệu theo nhân viên và tổng hợp theo tháng</Text>
        </div>
        <Space wrap>
          <Space>
            <Text strong>Khoảng thời gian</Text>
            {reportRangePicker}
          </Space>
          <Select
            allowClear
            placeholder="Tất cả nhân viên"
            value={selectedEmployeeId}
            onChange={setSelectedEmployeeId}
            style={{ width: 190 }}
            options={salesEmployees.map((employee) => ({
              label: employee.fullName,
              value: employee.id,
            }))}
          />
          <Button
            icon={<DownloadOutlined />}
            loading={exporting}
            onClick={exportReport}
          >
            Xuất Excel
          </Button>
        </Space>
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'summary',
            label: <Space><TeamOutlined />Sheet tổng hợp</Space>,
            children: (
              <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
                <Row justify="end">
                  <Col xs={24} sm={12} md={8} lg={6}>
                    <Input
                      allowClear
                      prefix={<SearchOutlined />}
                      placeholder="Tìm khách hàng, khóa học..."
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                    />
                  </Col>
                </Row>
                {summaryContent}
              </Space>
            ),
          },
          {
            key: 'entry',
            label: <Space><PlusOutlined />Nhập liệu</Space>,
            children: inputContent,
          },
        ]}
      />
    </div>
  );
}
