import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AutoComplete,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Progress,
  Row,
  Select,
  Segmented,
  Space,
  Spin,
  Statistic,
  Switch,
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
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  PlusOutlined,
  SaveOutlined,
  SearchOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  GraduationCap,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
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
import {
  COURSE_CATALOG,
  COURSE_OPTIONS,
  type CourseCatalogItem,
} from '../lib/courses';

const { Text, Title } = Typography;

const SALESPERSON_NAMES = ['Uyên', 'Kim', 'Lan'];
const EMPLOYEE_COLORS = ['#2563eb', '#0d9488', '#9333ea'];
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

const COURSE_LEVELS: Record<string, { color: string; rowClass: string }> = {
  'Trung cấp': { color: '#2563eb', rowClass: 'kpi-course-level-tc' },
  'Sơ cấp / ngắn hạn': { color: '#0d9488', rowClass: 'kpi-course-level-sc' },
  'Doanh nghiệp': { color: '#d97706', rowClass: 'kpi-course-level-dn' },
  'Khác': { color: '#64748b', rowClass: 'kpi-course-level-khac' },
};

interface CourseRow {
  id: string;
  educationType: string;
  name: string;
  label: string;
  sortOrder: number;
  isActive: boolean;
  customerCount: number;
  amount: number;
}

const COURSE_DEFAULT_TYPES = ['Trung cấp', 'Sơ cấp / ngắn hạn', 'Doanh nghiệp'];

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
      title={
        <Space size={8}>
          <GraduationCap size={18} />
          Chi tiết khách hàng
        </Space>
      }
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

type SheetCol = 'date' | 'customerName' | 'course' | 'levelCode' | 'amount';
const SHEET_COLS: SheetCol[] = ['date', 'customerName', 'course', 'levelCode', 'amount'];
const SHEET_COL_LABELS: Record<SheetCol, string> = {
  date: 'Ngày',
  customerName: 'Tên khách hàng',
  course: 'Khóa học tư vấn',
  levelCode: 'Mức độ',
  amount: 'Tiền đã thu (đ)',
};

type SheetRowStatus = 'saved' | 'dirty' | 'saving' | 'error' | 'draft' | 'new';

interface SheetRow {
  key: string;
  id?: string;
  date: string;
  customerName: string;
  course: string;
  levelCode: string;
  amount: string;
  status: SheetRowStatus;
  baseline: string;
  errors: Partial<Record<SheetCol, boolean>>;
  errorMsg?: string;
}

function sheetSnapshot(row: Pick<SheetRow, 'date' | 'customerName' | 'course' | 'levelCode' | 'amount'>): string {
  return JSON.stringify([row.date, row.customerName, row.course, row.levelCode, row.amount]);
}

function formatDisplayDate(iso: string): string {
  return dayjs(iso).isValid() ? dayjs(iso).format('DD/MM/YYYY') : iso;
}

/** Parse dd/mm/yyyy, d/m/yyyy, ddmmyyyy, dd/mm/yy or yyyy-mm-dd -> ISO yyyy-mm-dd (or null). */
function parseDateToISO(value: string): string | null {
  const v = value.trim().split(/\s+/)[0] ?? '';
  if (!v) return null;
  const iso = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    const d = dayjs(`${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`);
    return d.isValid() && d.format('YYYY-MM-DD') === `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}` ? d.format('YYYY-MM-DD') : null;
  }
  const slash = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (slash) {
    let year = Number(slash[3]);
    if (year < 100) year += 2000;
    const candidate = `${year}-${slash[2].padStart(2, '0')}-${slash[1].padStart(2, '0')}`;
    const d = dayjs(candidate);
    return d.isValid() && d.format('YYYY-MM-DD') === candidate ? candidate : null;
  }
  if (/^\d{8}$/.test(v)) {
    const candidate = `${v.slice(4)}-${v.slice(2, 4)}-${v.slice(0, 2)}`;
    const d = dayjs(candidate);
    return d.isValid() && d.format('YYYY-MM-DD') === candidate ? candidate : null;
  }
  return null;
}

function normalizeDateTyping(value: string): string {
  if (value.includes('-')) return value.slice(0, 10);
  if (value.includes('/')) {
    const parts = value.split('/');
    return parts.map((p, i) => p.replace(/\D/g, '').slice(0, i === 2 ? 4 : 2)).join('/').slice(0, 10);
  }
  const d = value.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

function digitsOnly(value: string): string {
  // Backend accepts at most 9999999999999.99 (13 integer digits).
  return value.replace(/[^\d]/g, '').slice(0, 13);
}

function formatAmountDisplay(raw: string): string {
  if (!raw) return '';
  const n = Number(raw);
  return Number.isFinite(n) ? new Intl.NumberFormat('vi-VN').format(n) : raw;
}

function transformSheetValue(col: SheetCol, value: string): string {
  switch (col) {
    case 'date':
      return normalizeDateTyping(value);
    case 'levelCode':
      return value.toUpperCase().replace(/[^A-F]/g, '').slice(-1);
    case 'amount':
      return digitsOnly(value);
    default:
      return value;
  }
}

function validateSheetRow(row: SheetRow): { errors: Partial<Record<SheetCol, boolean>>; isoDate: string | null } {
  const errors: Partial<Record<SheetCol, boolean>> = {};
  const isoDate = parseDateToISO(row.date);
  if (!isoDate) errors.date = true;
  if (!row.customerName.trim()) errors.customerName = true;
  if (!['A', 'B', 'C', 'D', 'E', 'F'].includes(row.levelCode)) errors.levelCode = true;
  return { errors, isoDate };
}

function isRowTouched(row: SheetRow): boolean {
  return Boolean(row.customerName.trim() || row.course.trim() || row.levelCode || row.amount);
}

function EmployeeEntryGrid({
  employee,
  color,
  entries,
  year,
  courseOptions,
  salesEmployees,
  activeEmployeeId,
  onEmployeeChange,
  onSaved,
}: {
  employee: Employee;
  color: string;
  entries: KpiEntry[];
  year: string;
  courseOptions: string[];
  salesEmployees: Employee[];
  activeEmployeeId: string;
  onEmployeeChange: (id: string) => void;
  onSaved: () => void;
}) {
  const keyCounterRef = useRef(0);
  const makeKey = () => {
    keyCounterRef.current += 1;
    return `${employee.id}-${keyCounterRef.current}`;
  };
  const defaultDateForYear = () =>
    year === dayjs().format('YYYY') ? dayjs().format('DD/MM/YYYY') : `01/01/${year}`;

  const makeBlank = (dateDisplay: string): SheetRow => {
    const row: SheetRow = {
      key: makeKey(),
      date: dateDisplay,
      customerName: '',
      course: '',
      levelCode: '',
      amount: '',
      status: 'new',
      baseline: '',
      errors: {},
    };
    row.baseline = sheetSnapshot(row);
    return row;
  };

  const toSheetRow = (entry: KpiEntry): SheetRow => {
    const row: SheetRow = {
      key: makeKey(),
      id: entry.id,
      date: formatDisplayDate(entry.date),
      customerName: entry.customerName,
      course: entry.course ?? '',
      levelCode: entry.levelCode,
      amount: entry.amount ? String(Math.round(Number(entry.amount))) : '',
      status: 'saved',
      baseline: '',
      errors: {},
    };
    row.baseline = sheetSnapshot(row);
    return row;
  };

  const [rows, setRows] = useState<SheetRow[]>(() => {
    const mine = entries
      .filter((e) => e.employeeId === employee.id)
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date));
    const saved = mine.map((e) => toSheetRow(e));
    const lastDate = mine.length ? formatDisplayDate(mine[mine.length - 1].date) : defaultDateForYear();
    return [...saved, ...Array.from({ length: 5 }, () => makeBlank(lastDate))];
  });
  const [search, setSearch] = useState('');
  const [focusedCell, setFocusedCell] = useState<string | null>(null);

  const rowsRef = useRef(rows);
  const searchRef = useRef(search);
  const focusedRef = useRef<string | null>(null);
  const savingKeysRef = useRef<Set<string>>(new Set());
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    searchRef.current = search;
  }, [search]);

  const applyRows = (updater: (prev: SheetRow[]) => SheetRow[]) => {
    // Compute synchronously from the ref so rowsRef is never stale when
    // callers immediately commit/focus after applying changes (e.g. paste).
    const next = updater(rowsRef.current);
    rowsRef.current = next;
    setRows(next);
  };

  const visibleRowsOf = (source: SheetRow[]): SheetRow[] => {
    const query = normalizeName(searchRef.current);
    const savedRows = source.filter((r) => r.id);
    const drafts = source.filter((r) => !r.id);
    const filtered = query
      ? savedRows.filter((r) =>
          [r.date, r.customerName, r.course, r.levelCode].some((v) => normalizeName(v).includes(query)),
        )
      : savedRows;
    return [...filtered, ...drafts];
  };

  // Sync server additions/removals without clobbering focused/dirty local rows or local order.
  useEffect(() => {
    const serverRows = entries
      .filter((e) => e.employeeId === employee.id)
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date));
    const serverIds = new Set(serverRows.map((e) => e.id));
    applyRows((prev) => {
      const focusedKey = focusedRef.current?.split(':')[0];
      const keptSaved: SheetRow[] = [];
      for (const local of prev) {
        if (!local.id) continue;
        if (!serverIds.has(local.id)) {
          if (local.status === 'dirty' || local.status === 'saving' || local.key === focusedKey) keptSaved.push(local);
          continue;
        }
        const server = serverRows.find((e) => e.id === local.id);
        if (!server) continue;
        if (local.status === 'dirty' || local.status === 'saving' || local.status === 'error' || local.key === focusedKey) {
          keptSaved.push(local);
        } else {
          const fresh = toSheetRow(server);
          fresh.key = local.key;
          keptSaved.push(fresh);
        }
      }
      const knownIds = new Set(prev.map((r) => r.id).filter(Boolean));
      const additions = serverRows.filter((e) => !knownIds.has(e.id)).map((e) => toSheetRow(e));
      const drafts = prev.filter((r) => !r.id);
      return [...keptSaved, ...additions, ...drafts];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, employee.id]);

  const cellSelector = (rowKey: string, col: SheetCol) =>
    `input[data-sheet-row="${rowKey}"][data-col="${col}"]`;

  const focusCell = (rowKey: string, col: SheetCol) => {
    const attempt = (retries: number) => {
      const el = containerRef.current?.querySelector<HTMLInputElement>(cellSelector(rowKey, col));
      if (el) {
        el.focus();
        // Defer select until after React re-renders the focused amount
        // cell (formatted <-> raw value switch would drop the selection).
        requestAnimationFrame(() => {
          if (document.activeElement === el) el.select();
        });
        return;
      }
      if (retries > 0) requestAnimationFrame(() => attempt(retries - 1));
    };
    attempt(2);
  };

  const moveCell = (fromKey: string, fromCol: SheetCol, dir: 'next' | 'prev' | 'down' | 'up') => {
    const visible = visibleRowsOf(rowsRef.current);
    const rowIdx = visible.findIndex((r) => r.key === fromKey);
    if (rowIdx < 0) return;
    const colIdx = SHEET_COLS.indexOf(fromCol);
    if (dir === 'down' || dir === 'up') {
      const target = visible[rowIdx + (dir === 'down' ? 1 : -1)];
      if (target) focusCell(target.key, fromCol);
      return;
    }
    if (dir === 'next') {
      if (colIdx < SHEET_COLS.length - 1) {
        focusCell(fromKey, SHEET_COLS[colIdx + 1]);
      } else {
        const target = visible[rowIdx + 1];
        if (target) focusCell(target.key, !target.id && target.date ? 'customerName' : 'date');
      }
    } else {
      if (colIdx > 0) focusCell(fromKey, SHEET_COLS[colIdx - 1]);
      else {
        const target = visible[rowIdx - 1];
        if (target) focusCell(target.key, 'amount');
      }
    }
  };

  const commitByKey = async (key: string, reportInvalid: boolean): Promise<boolean> => {
    const current = rowsRef.current.find((r) => r.key === key);
    if (!current || savingKeysRef.current.has(key)) return false;
    const { errors, isoDate } = validateSheetRow(current);
    const hasErrors = Object.keys(errors).length > 0;
    if (hasErrors) {
      if (reportInvalid) {
        applyRows((prev) =>
          prev.map((r) => (r.key === key ? { ...r, errors, status: r.id ? r.status : 'draft' } : r)),
        );
      }
      return false;
    }
    if (current.id && sheetSnapshot(current) === current.baseline) {
      if (current.status !== 'saved') {
        applyRows((prev) => prev.map((r) => (r.key === key ? { ...r, status: 'saved', errors: {} } : r)));
      }
      return true;
    }
    if (!current.id && !isRowTouched(current)) return false;

    savingKeysRef.current.add(key);
    applyRows((prev) => prev.map((r) => (r.key === key ? { ...r, status: 'saving', errors: {} } : r)));
    const payload = {
      date: isoDate as string,
      employeeId: employee.id,
      customerName: current.customerName.trim(),
      course: current.course.trim(),
      levelCode: current.levelCode,
      amount: current.amount ? Number(current.amount) : 0,
    };
    try {
      let savedRow: SheetRow | null = null;
      if (current.id) {
        await api.patch(`/customers/kpi-entries/${current.id}`, payload);
        savedRow = { ...current, date: formatDisplayDate(payload.date), status: 'saved', errors: {}, errorMsg: undefined };
      } else {
        const response = await api.post<KpiEntry>('/customers/kpi-entries', payload);
        savedRow = {
          ...current,
          id: response.data.id,
          date: formatDisplayDate(payload.date),
          status: 'saved',
          errors: {},
          errorMsg: undefined,
        };
      }
      savedRow.baseline = sheetSnapshot(savedRow);
      const savedSnapshot = savedRow;
      applyRows((prev) => {
        let next = prev.map((r) => (r.key === key ? savedSnapshot : r));
        // Keep at least 3 trailing blank rows; new blanks inherit this row's date (Excel-style fill-down).
        const blankCount = next.filter((r) => !r.id).length;
        if (blankCount < 3) {
          const blanks = Array.from({ length: 3 - blankCount }, () => makeBlank(savedSnapshot.date));
          next = [...next, ...blanks];
        }
        return next;
      });
      onSaved();
      return true;
    } catch (error) {
      const msg = getErrorMessage(error);
      applyRows((prev) =>
        prev.map((r) => (r.key === key ? { ...r, status: 'error', errorMsg: msg, errors: {} } : r)),
      );
      if (reportInvalid) message.error(msg);
      return false;
    } finally {
      savingKeysRef.current.delete(key);
    }
  };

  const handleCellChange = (rowKey: string, col: SheetCol, rawValue: string) => {
    const value = transformSheetValue(col, rawValue);
    let prevLevel = '';
    applyRows((prev) =>
      prev.map((r) => {
        if (r.key !== rowKey) return r;
        prevLevel = r.levelCode;
        const next: SheetRow = { ...r, [col]: value, errors: { ...r.errors, [col]: false } };
        if (next.id) {
          next.status = sheetSnapshot(next) === next.baseline ? 'saved' : 'dirty';
        } else {
          next.status = isRowTouched(next) ? 'draft' : 'new';
        }
        return next;
      }),
    );
    // Fast entry: typing a level (A-F) into an empty cell jumps straight to the amount cell.
    if (col === 'levelCode' && !prevLevel && value) {
      requestAnimationFrame(() => focusCell(rowKey, 'amount'));
    }
  };

  const handleCellKeyDown = (row: SheetRow, col: SheetCol, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void (async () => {
        const ok = await commitByKey(row.key, true);
        if (!ok) {
          const latest = rowsRef.current.find((r) => r.key === row.key);
          const { errors } = latest ? validateSheetRow(latest) : { errors: {} as Partial<Record<SheetCol, boolean>> };
          const firstBad = SHEET_COLS.find((c) => errors[c]);
          if (firstBad) {
            message.warning(`Thiếu ${SHEET_COL_LABELS[firstBad].toLowerCase()} hợp lệ để lưu dòng`);
            focusCell(row.key, firstBad);
          }
          return;
        }
        if (col === 'amount') {
          const visible = visibleRowsOf(rowsRef.current);
          const idx = visible.findIndex((r) => r.key === row.key);
          const target = visible[idx + 1];
          if (target) focusCell(target.key, 'customerName');
        } else {
          moveCell(row.key, col, 'down');
        }
      })();
    } else if (event.key === 'Tab') {
      event.preventDefault();
      void commitByKey(row.key, false);
      moveCell(row.key, col, event.shiftKey ? 'prev' : 'next');
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      void commitByKey(row.key, false);
      moveCell(row.key, col, 'down');
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      void commitByKey(row.key, false);
      moveCell(row.key, col, 'up');
    } else if (event.key === 'Escape') {
      event.preventDefault();
      applyRows((prev) =>
        prev.map((r) => {
          if (r.key !== row.key) return r;
          if (r.id) {
            const restored = {
              ...r,
              date: (JSON.parse(r.baseline)[0] as string) ?? r.date,
              customerName: (JSON.parse(r.baseline)[1] as string) ?? r.customerName,
              course: (JSON.parse(r.baseline)[2] as string) ?? r.course,
              levelCode: (JSON.parse(r.baseline)[3] as string) ?? r.levelCode,
              amount: (JSON.parse(r.baseline)[4] as string) ?? r.amount,
              status: 'saved' as SheetRowStatus,
              errors: {},
            };
            return restored;
          }
          const blank = makeBlank(r.date || defaultDateForYear());
          blank.key = r.key;
          return blank;
        }),
      );
    }
  };

  const handleCellBlur = (rowKey: string) => {
    focusedRef.current = null;
    setFocusedCell(null);
    void commitByKey(rowKey, false);
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const rowKey = target.dataset?.sheetRow;
    const col = target.dataset?.col as SheetCol | undefined;
    if (!rowKey || !col || !SHEET_COLS.includes(col)) return;
    const text = event.clipboardData.getData('text/plain');
    if (!text.includes('\t') && !text.includes('\n')) return;
    event.preventDefault();

    const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    while (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
    const grid = lines.map((line) => line.split('\t'));
    const startColIdx = SHEET_COLS.indexOf(col);
    const visible = visibleRowsOf(rowsRef.current);
    const startRowIdx = visible.findIndex((r) => r.key === rowKey);
    if (startRowIdx < 0) return;

    const affectedKeys: string[] = [];
    applyRows((prev) => {
      const next = [...prev];
      const visibleNow = visibleRowsOf(next);
      grid.forEach((cells, rOffset) => {
        let rowIdx = startRowIdx + rOffset;
        if (rowIdx >= visibleNow.length) {
          const blanks = Array.from({ length: rowIdx - visibleNow.length + 1 }, (_, i) => {
            const above = visibleNow[visibleNow.length - 1];
            return makeBlank(above?.date || defaultDateForYear());
          });
          next.push(...blanks);
          visibleNow.push(...blanks);
        }
        const targetRow = visibleNow[rowIdx];
        const targetIdx = next.findIndex((r) => r.key === targetRow.key);
        if (targetIdx < 0) return;
        const updated: SheetRow = { ...next[targetIdx], errors: { ...next[targetIdx].errors } };
        cells.forEach((cellValue, cOffset) => {
          const targetCol = SHEET_COLS[startColIdx + cOffset];
          if (!targetCol) return;
          const cleaned =
            targetCol === 'date'
              ? (parseDateToISO(cellValue) ? formatDisplayDate(parseDateToISO(cellValue) as string) : normalizeDateTyping(cellValue))
              : targetCol === 'amount'
                ? digitsOnly(cellValue)
                : targetCol === 'levelCode'
                  ? cellValue.toUpperCase().replace(/[^A-F]/g, '').slice(0, 1)
                  : cellValue.trim();
          updated[targetCol] = cleaned;
          updated.errors[targetCol] = false;
        });
        updated.status = updated.id
          ? (sheetSnapshot(updated) === updated.baseline ? 'saved' : 'dirty')
          : (isRowTouched(updated) ? 'draft' : 'new');
        next[targetIdx] = updated;
        if (!affectedKeys.includes(updated.key)) affectedKeys.push(updated.key);
      });
      return next;
    });

    void (async () => {
      let saved = 0;
      let incomplete = 0;
      for (const key of affectedKeys) {
        const ok = await commitByKey(key, false);
        if (ok) saved += 1;
        else incomplete += 1;
      }
      if (saved > 0) message.success(`Đã lưu ${saved} dòng dán từ Excel`);
      if (incomplete > 0) message.warning(`${incomplete} dòng chưa đủ thông tin (cần Ngày, Tên khách, Mức độ A–F)`);
      const firstIncomplete = affectedKeys.find((key) => {
        const r = rowsRef.current.find((x) => x.key === key);
        return r && Object.keys(validateSheetRow(r).errors).length > 0;
      });
      if (firstIncomplete) {
        const r = rowsRef.current.find((x) => x.key === firstIncomplete);
        const { errors } = r ? validateSheetRow(r) : { errors: {} as Partial<Record<SheetCol, boolean>> };
        const firstBad = SHEET_COLS.find((c) => errors[c]) ?? 'customerName';
        focusCell(firstIncomplete, firstBad);
      } else if (affectedKeys.length) {
        const lastKey = affectedKeys[affectedKeys.length - 1];
        const visibleAfter = visibleRowsOf(rowsRef.current);
        const idx = visibleAfter.findIndex((r) => r.key === lastKey);
        const target = visibleAfter[idx + 1];
        if (target) focusCell(target.key, 'customerName');
      }
    })();
  };

  const addBlankRows = (count = 5) => {
    const last = rowsRef.current[rowsRef.current.length - 1];
    const blanks = Array.from({ length: count }, () => makeBlank(last?.date || defaultDateForYear()));
    applyRows((prev) => [...prev, ...blanks]);
    requestAnimationFrame(() => focusCell(blanks[0].key, 'customerName'));
  };

  const saveAllComplete = async () => {
    const pending = rowsRef.current.filter(
      (r) =>
        (r.id && sheetSnapshot(r) !== r.baseline && Object.keys(validateSheetRow(r).errors).length === 0) ||
        (!r.id && isRowTouched(r) && Object.keys(validateSheetRow(r).errors).length === 0),
    );
    if (!pending.length) {
      message.info('Không có dòng nào đang chờ lưu');
      return;
    }
    let saved = 0;
    for (const row of pending) {
      if (await commitByKey(row.key, false)) saved += 1;
    }
    if (saved) message.success(`Đã lưu ${saved} dòng`);
  };

  const visibleRows = visibleRowsOf(rows);
  const savedRowsAll = rows.filter((r) => r.id);
  const savedCount = savedRowsAll.length;
  // Total of amounts actually persisted (baseline), not unsaved edits.
  const savedTotal = savedRowsAll.reduce((sum, r) => {
    try {
      const baseAmount = (JSON.parse(r.baseline) as unknown[])[4];
      return sum + (baseAmount ? Number(baseAmount) : 0);
    } catch {
      return sum + (r.amount ? Number(r.amount) : 0);
    }
  }, 0);
  const draftCount = rows.filter((r) => !r.id && isRowTouched(r)).length;
  const dirtyCount = rows.filter((r) => r.id && sheetSnapshot(r) !== r.baseline).length;
  const countsByEmployee = (id: string) => entries.filter((e) => e.employeeId === id).length;

  const renderStatus = (row: SheetRow) => {
    if (row.status === 'saving') return <span className="sheet-status is-saving" title="Đang lưu…">● Đang lưu</span>;
    if (row.status === 'error') return <span className="sheet-status is-error" title={row.errorMsg || 'Lỗi khi lưu dòng'}>● Lỗi</span>;
    if (row.status === 'dirty') return <span className="sheet-status is-dirty" title="Đã sửa, chưa lưu">● Chưa lưu</span>;
    if (row.status === 'draft') return <span className="sheet-status is-draft" title="Bản nháp — nhập đủ Ngày, Tên khách, Mức độ rồi nhấn Enter">● Nháp</span>;
    if (row.status === 'new') return <span className="sheet-status is-new" title="Dòng trống mới">○ Mới</span>;
    return <span className="sheet-status is-saved" title="Đã lưu">✓ Đã lưu</span>;
  };

  const rowIndexByKey = new Map<string, number>();
  savedRowsAll.forEach((r, i) => rowIndexByKey.set(r.key, i + 1));

  const employeeTabs = (
    <div className="sheet-tabs" role="tablist" aria-label="Chọn nhân viên nhập liệu">
      <span className="sheet-tabs-label">Nhân viên nhập liệu:</span>
      {salesEmployees.map((emp, idx) => {
        const active = emp.id === activeEmployeeId;
        return (
          <button
            key={emp.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={`sheet-tab${active ? ' is-active' : ''}`}
            style={{ ['--sheet-accent' as string]: employeeColor(idx) }}
            onClick={() => onEmployeeChange(emp.id)}
          >
            <span className="kpi-employee-dot" style={{ backgroundColor: employeeColor(idx) }} />
            {emp.fullName}
            <span className="sheet-tab-count">{countsByEmployee(emp.id)}</span>
          </button>
        );
      })}
      <span className="sheet-tabs-hint">Chọn sổ theo nhân viên</span>
    </div>
  );

  return (
    <Card
      className="sheet-card"
      title={
        <Space size={8}>
          <span className="kpi-employee-dot" style={{ backgroundColor: color }} />
          <span>Sổ nhập liệu — {employee.fullName}</span>
          <Tag color="blue">{savedCount} khách đã lưu</Tag>
          <Tag color="green">{formatCurrency(savedTotal)}</Tag>
          {(draftCount > 0 || dirtyCount > 0) && (
            <Tag color="orange">
              {draftCount + dirtyCount} dòng chưa lưu
            </Tag>
          )}
        </Space>
      }
      extra={
        <Space size={8} wrap>
          <Input
            allowClear
            size="small"
            prefix={<SearchOutlined />}
            placeholder="Tìm trong sổ…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 200 }}
          />
          <Button size="small" icon={<PlusOutlined />} onClick={() => addBlankRows(5)}>
            Thêm dòng
          </Button>
          <Button size="small" type="primary" icon={<SaveOutlined />} onClick={() => void saveAllComplete()}>
            Lưu tất cả
          </Button>
        </Space>
      }
    >
      {employeeTabs}
      <div className="sheet-hint">
        <span><kbd>Enter</kbd> lưu dòng &amp; xuống dòng</span>
        <span><kbd>Tab</kbd> chuyển ô</span>
        <span><kbd>↑</kbd><kbd>↓</kbd> di chuyển dòng</span>
        <span><kbd>Esc</kbd> hoàn tác dòng</span>
        <span>Dán trực tiếp từ Excel vào lưới — mỗi dòng tự lưu khi đủ thông tin</span>
      </div>

      <div className="sheet-wrap" ref={containerRef} onPaste={handlePaste}>
        <div className="sheet-scroll">
          <table className="sheet-table">
            <thead>
              <tr>
                <th className="sheet-col-stt">STT</th>
                <th style={{ width: 132 }}>Ngày</th>
                <th style={{ width: 220 }}>Tên khách hàng</th>
                <th>Khóa học tư vấn</th>
                <th style={{ width: 88 }}>Mức độ</th>
                <th style={{ width: 172 }}>Tiền đã thu (đ)</th>
                <th style={{ width: 104 }}>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => {
                const stt = rowIndexByKey.get(row.key);
                return (
                  <tr
                    key={row.key}
                    className={`sheet-row is-${row.status}${focusedCell?.startsWith(`${row.key}:`) ? ' is-focused' : ''}`}
                    style={{ ['--sheet-accent' as string]: color }}
                  >
                    <td className="sheet-stt" title={row.status === 'saved' ? 'Đã lưu vào hệ thống' : undefined}>
                      {stt ?? '+'}
                    </td>
                    <td className={row.errors.date ? 'is-cell-error' : undefined}>
                      <input
                        data-sheet-row={row.key}
                        data-col="date"
                        value={row.date}
                        placeholder="dd/mm/yyyy"
                        inputMode="numeric"
                        autoComplete="off"
                        onChange={(e) => handleCellChange(row.key, 'date', e.target.value)}
                        onKeyDown={(e) => handleCellKeyDown(row, 'date', e)}
                        onFocus={() => { focusedRef.current = `${row.key}:date`; setFocusedCell(`${row.key}:date`); }}
                        onBlur={() => handleCellBlur(row.key)}
                      />
                    </td>
                    <td className={row.errors.customerName ? 'is-cell-error' : undefined}>
                      <input
                        data-sheet-row={row.key}
                        data-col="customerName"
                        value={row.customerName}
                        placeholder="Nhập tên khách hàng"
                        autoComplete="off"
                        onChange={(e) => handleCellChange(row.key, 'customerName', e.target.value)}
                        onKeyDown={(e) => handleCellKeyDown(row, 'customerName', e)}
                        onFocus={() => { focusedRef.current = `${row.key}:customerName`; setFocusedCell(`${row.key}:customerName`); }}
                        onBlur={() => handleCellBlur(row.key)}
                      />
                    </td>
                    <td>
                      <input
                        data-sheet-row={row.key}
                        data-col="course"
                        value={row.course}
                        placeholder="Chọn hoặc nhập khóa học"
                        autoComplete="off"
                        list="kpi-course-list"
                        onChange={(e) => handleCellChange(row.key, 'course', e.target.value)}
                        onKeyDown={(e) => handleCellKeyDown(row, 'course', e)}
                        onFocus={() => { focusedRef.current = `${row.key}:course`; setFocusedCell(`${row.key}:course`); }}
                        onBlur={() => handleCellBlur(row.key)}
                      />
                    </td>
                    <td className={`sheet-cell-level${row.errors.levelCode ? ' is-cell-error' : ''}`}>
                      <input
                        data-sheet-row={row.key}
                        data-col="levelCode"
                        value={row.levelCode}
                        placeholder="A–F"
                        autoComplete="off"
                        maxLength={2}
                        className={row.levelCode ? `sheet-level level-${row.levelCode}` : 'sheet-level'}
                        onChange={(e) => handleCellChange(row.key, 'levelCode', e.target.value)}
                        onKeyDown={(e) => handleCellKeyDown(row, 'levelCode', e)}
                        onFocus={(e) => { focusedRef.current = `${row.key}:levelCode`; setFocusedCell(`${row.key}:levelCode`); const el = e.currentTarget; requestAnimationFrame(() => { if (document.activeElement === el) el.select(); }); }}
                        onBlur={() => handleCellBlur(row.key)}
                      />
                    </td>
                    <td className="sheet-cell-amount">
                      <input
                        data-sheet-row={row.key}
                        data-col="amount"
                        value={focusedCell === `${row.key}:amount` ? row.amount : formatAmountDisplay(row.amount)}
                        placeholder="0"
                        inputMode="numeric"
                        autoComplete="off"
                        onChange={(e) => handleCellChange(row.key, 'amount', e.target.value)}
                        onKeyDown={(e) => handleCellKeyDown(row, 'amount', e)}
                        onFocus={(e) => { focusedRef.current = `${row.key}:amount`; setFocusedCell(`${row.key}:amount`); const el = e.currentTarget; requestAnimationFrame(() => { if (document.activeElement === el) el.select(); }); }}
                        onBlur={() => handleCellBlur(row.key)}
                      />
                    </td>
                    <td className="sheet-cell-status">{renderStatus(row)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <datalist id="kpi-course-list">
            {courseOptions.map((course) => (
              <option key={course} value={course} />
            ))}
          </datalist>
        </div>

        <div className="sheet-footer">
          <span>
            <Text strong>Tổng đã lưu:</Text> {savedCount} khách
          </span>
          <span>
            <Text strong>Tiền đã thu:</Text> {formatCurrency(savedTotal)}
          </span>
          {search && <span className="sheet-footer-note">Đang tìm: “{search}”</span>}
          <span className="sheet-footer-note">Sổ năm {year} — dòng mới tự động lấy ngày của dòng phía trên</span>
        </div>

      </div>
    </Card>
  );
}

type CourseCol = 'educationType' | 'name' | 'label' | 'sortOrder';
const COURSE_COLS: CourseCol[] = ['educationType', 'name', 'label', 'sortOrder'];
const COURSE_COL_LABELS: Record<CourseCol, string> = {
  educationType: 'hệ đào tạo',
  name: 'ngành / khóa học',
  label: 'tên trong danh sách chọn',
  sortOrder: 'thứ tự',
};

type CourseRowStatus = 'saved' | 'dirty' | 'saving' | 'error' | 'draft' | 'new';

interface CourseSheetRow {
  key: string;
  id?: string;
  educationType: string;
  name: string;
  label: string;
  sortOrder: string;
  isActive: boolean;
  customerCount: number;
  amount: number;
  inCatalog: boolean;
  status: CourseRowStatus;
  baseline: string;
  errors: Partial<Record<CourseCol, boolean>>;
  errorMsg?: string;
}

function courseSnapshot(row: Pick<CourseSheetRow, 'educationType' | 'name' | 'label' | 'sortOrder' | 'isActive'>): string {
  return JSON.stringify([row.educationType, row.name, row.label, row.sortOrder, row.isActive]);
}

function deriveCourseLabel(educationType: string, name: string): string {
  const trimmedName = name.trim();
  if (educationType === 'Trung cấp') return `TC – ${trimmedName}`;
  if (educationType === 'Sơ cấp / ngắn hạn') return `SC/NH – ${trimmedName}`;
  return trimmedName;
}

function CourseCatalogSheet({
  courses,
  catalogIds,
  canManage,
  onCatalogChanged,
}: {
  courses: CourseRow[];
  catalogIds: string[];
  canManage: boolean;
  onCatalogChanged: () => void;
}) {
  const keyCounterRef = useRef(0);
  const makeKey = () => {
    keyCounterRef.current += 1;
    return `course-draft-${keyCounterRef.current}`;
  };
  const catalogIdSet = useMemo(() => new Set(catalogIds), [catalogIds]);

  const [typeFilter, setTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [focusedCell, setFocusedCell] = useState<string | null>(null);

  const defaultEduType = () => (typeFilter !== 'ALL' ? typeFilter : 'Trung cấp');

  const makeBlank = (): CourseSheetRow => {
    const row: CourseSheetRow = {
      key: makeKey(),
      educationType: '',
      name: '',
      label: '',
      sortOrder: '',
      isActive: true,
      customerCount: 0,
      amount: 0,
      inCatalog: true,
      status: 'new',
      baseline: '',
      errors: {},
    };
    row.baseline = courseSnapshot(row);
    return row;
  }

  const toSheetRow = (course: CourseRow): CourseSheetRow => {
    const inCatalog = catalogIdSet.has(course.id);
    const row: CourseSheetRow = {
      key: `course-${course.id}`,
      id: inCatalog ? course.id : undefined,
      educationType: course.educationType,
      name: course.name,
      label: course.label,
      sortOrder: String(course.sortOrder ?? ''),
      isActive: course.isActive,
      customerCount: course.customerCount,
      amount: course.amount,
      inCatalog,
      status: 'saved',
      baseline: '',
      errors: {},
    };
    row.baseline = courseSnapshot(row);
    return row;
  };

  const [rows, setRows] = useState<CourseSheetRow[]>(() => {
    const saved = courses.map((c) => toSheetRow(c));
    const blanks = canManage ? Array.from({ length: 4 }, () => makeBlank()) : [];
    return [...saved, ...blanks];
  });

  const rowsRef = useRef(rows);
  const searchRef = useRef(search);
  const typeFilterRef = useRef(typeFilter);
  const focusedRef = useRef<string | null>(null);
  const savingKeysRef = useRef<Set<string>>(new Set());
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => { searchRef.current = search; }, [search]);
  useEffect(() => { typeFilterRef.current = typeFilter; }, [typeFilter]);

  const applyRows = (updater: (prev: CourseSheetRow[]) => CourseSheetRow[]) => {
    const next = updater(rowsRef.current);
    rowsRef.current = next;
    setRows(next);
  };

  const visibleRowsOf = (source: CourseSheetRow[]): CourseSheetRow[] => {
    const query = normalizeName(searchRef.current);
    const savedRows = source.filter((r) => r.inCatalog === false || r.id);
    const drafts = source.filter((r) => r.inCatalog && !r.id);
    const filtered = savedRows.filter((r) => {
      if (typeFilterRef.current !== 'ALL' && r.educationType !== typeFilterRef.current) return false;
      if (!query) return true;
      return [r.educationType, r.name, r.label].some((v) => normalizeName(v).includes(query));
    });
    return canManage ? [...filtered, ...drafts] : filtered;
  };

  // Sync server rows (stats/catalog refresh) without clobbering focused/dirty rows.
  useEffect(() => {
    applyRows((prev) => {
      const focusedKey = focusedRef.current?.split(':')[0];
      const kept: CourseSheetRow[] = [];
      for (const local of prev) {
        if (!local.id && local.inCatalog) continue; // draft rows preserved below
        const server = courses.find((c) => c.id === local.id || `course-${c.id}` === local.key);
        if (!server) {
          if (local.status === 'dirty' || local.status === 'saving' || local.key === focusedKey) kept.push(local);
          continue;
        }
        if (!local.inCatalog) {
          const fresh = toSheetRow(server);
          fresh.key = local.key;
          kept.push(fresh);
        } else if (local.status === 'dirty' || local.status === 'saving' || local.status === 'error' || local.key === focusedKey) {
          kept.push({ ...local, customerCount: server.customerCount, amount: server.amount });
        } else {
          const fresh = toSheetRow(server);
          fresh.key = local.key;
          kept.push(fresh);
        }
      }
      const knownIds = new Set(prev.map((r) => r.id).filter(Boolean) as string[]);
      const additions = courses
        .filter((c) => !knownIds.has(c.id) && !prev.some((r) => r.key === `course-${c.id}`))
        .map((c) => toSheetRow(c));
      const drafts = prev.filter((r) => !r.id && r.inCatalog);
      return [...kept, ...additions, ...drafts];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courses, catalogIds]);

  const nextSortOrder = (excludeKey?: string): number => {
    const max = rowsRef.current.reduce((m, r) => {
      if (excludeKey && r.key === excludeKey) return m;
      const n = Number(r.sortOrder);
      return Number.isFinite(n) ? Math.max(m, n) : m;
    }, 0);
    return max + 1;
  };

  const validateCourseRow = (row: CourseSheetRow) => {
    const errors: Partial<Record<CourseCol, boolean>> = {};
    const educationType = row.educationType.trim();
    const name = row.name.trim();
    if (!educationType) errors.educationType = true;
    if (!name) errors.name = true;
    const label = row.label.trim() || deriveCourseLabel(educationType, name);
    if (!label) errors.label = true;
    let sortOrder = nextSortOrder(row.key);
    if (row.sortOrder.trim() !== '') {
      const parsed = Number(row.sortOrder);
      if (!Number.isInteger(parsed) || parsed < 0) errors.sortOrder = true;
      else sortOrder = parsed;
    }
    return { errors, educationType, name, label, sortOrder };
  };

  const isCourseTouched = (row: CourseSheetRow) =>
    Boolean(row.educationType.trim() || row.name.trim() || row.label.trim() || row.sortOrder.trim());

  const focusCell = (rowKey: string, col: CourseCol) => {
    const attempt = (retries: number) => {
      const el = containerRef.current?.querySelector<HTMLInputElement>(
        `input[data-course-row="${rowKey}"][data-col="${col}"]`,
      );
      if (el) {
        el.focus();
        requestAnimationFrame(() => { if (document.activeElement === el) el.select(); });
        return;
      }
      if (retries > 0) requestAnimationFrame(() => attempt(retries - 1));
    };
    attempt(2);
  };

  const moveCell = (fromKey: string, fromCol: CourseCol, dir: 'next' | 'prev' | 'down' | 'up') => {
    const visible = visibleRowsOf(rowsRef.current);
    const editableVisible = canManage ? visible.filter((r) => r.inCatalog) : visible;
    const rowIdx = editableVisible.findIndex((r) => r.key === fromKey);
    if (rowIdx < 0) return;
    const colIdx = COURSE_COLS.indexOf(fromCol);
    if (dir === 'down' || dir === 'up') {
      const target = editableVisible[rowIdx + (dir === 'down' ? 1 : -1)];
      if (target && target.inCatalog) focusCell(target.key, fromCol);
      return;
    }
    if (dir === 'next') {
      if (colIdx < COURSE_COLS.length - 1) focusCell(fromKey, COURSE_COLS[colIdx + 1]);
      else {
        const target = editableVisible[rowIdx + 1];
        if (target && target.inCatalog) focusCell(target.key, !target.id && target.educationType ? 'name' : 'educationType');
      }
    } else {
      if (colIdx > 0) focusCell(fromKey, COURSE_COLS[colIdx - 1]);
      else {
        const target = editableVisible[rowIdx - 1];
        if (target && target.inCatalog) focusCell(target.key, 'sortOrder');
      }
    }
  };

  const commitByKey = async (key: string, reportInvalid: boolean): Promise<boolean> => {
    const current = rowsRef.current.find((r) => r.key === key);
    if (!current || !current.inCatalog || savingKeysRef.current.has(key)) return false;
    const { errors, educationType, name, label, sortOrder } = validateCourseRow(current);
    const hasErrors = Object.keys(errors).length > 0;
    if (hasErrors) {
      if (reportInvalid) {
        applyRows((prev) => prev.map((r) => (r.key === key ? { ...r, errors, status: r.id ? r.status : 'draft' } : r)));
      }
      return false;
    }
    const normalized: CourseSheetRow = {
      ...current,
      educationType,
      name,
      label: current.label.trim() || label,
      sortOrder: String(sortOrder),
    };
    if (current.id && courseSnapshot(normalized) === current.baseline) {
      if (current.status !== 'saved' || current.label !== normalized.label || current.sortOrder !== normalized.sortOrder) {
        applyRows((prev) => prev.map((r) => (r.key === key ? { ...normalized, status: 'saved', errors: {} } : r)));
      }
      return true;
    }
    if (!current.id && !isCourseTouched(current)) return false;

    savingKeysRef.current.add(key);
    applyRows((prev) => prev.map((r) => (r.key === key ? { ...r, status: 'saving', errors: {} } : r)));
    const payload = {
      educationType,
      name,
      label: normalized.label,
      sortOrder,
      isActive: current.isActive,
    };
    try {
      let savedRow: CourseSheetRow;
      if (current.id) {
        const response = await api.patch<CourseCatalogItem>(`/settings/courses/${current.id}`, payload);
        savedRow = {
          ...normalized,
          educationType: response.data.educationType,
          name: response.data.name,
          label: response.data.label,
          sortOrder: String(response.data.sortOrder),
          isActive: response.data.isActive,
          status: 'saved',
          errors: {},
          errorMsg: undefined,
        };
      } else {
        const response = await api.post<CourseCatalogItem>('/settings/courses', payload);
        savedRow = {
          ...normalized,
          id: response.data.id,
          educationType: response.data.educationType,
          name: response.data.name,
          label: response.data.label,
          sortOrder: String(response.data.sortOrder),
          isActive: response.data.isActive,
          status: 'saved',
          errors: {},
          errorMsg: undefined,
        };
      }
      savedRow.baseline = courseSnapshot(savedRow);
      applyRows((prev) => {
        let next = prev.map((r) => (r.key === key ? savedRow : r));
        const blankCount = next.filter((r) => !r.id && r.inCatalog).length;
        if (blankCount < 2) {
          const blanks = Array.from({ length: 2 - blankCount }, () => makeBlank());
          next = [...next, ...blanks];
        }
        return next;
      });
      onCatalogChanged();
      return true;
    } catch (error) {
      const msg = getErrorMessage(error);
      applyRows((prev) => prev.map((r) => (r.key === key ? { ...r, status: 'error', errorMsg: msg, errors: {} } : r)));
      if (reportInvalid) message.error(msg);
      return false;
    } finally {
      savingKeysRef.current.delete(key);
    }
  };

  const handleCellChange = (rowKey: string, col: CourseCol, rawValue: string) => {
    const value = col === 'sortOrder' ? rawValue.replace(/[^\d]/g, '').slice(0, 6) : rawValue;
    applyRows((prev) =>
      prev.map((r) => {
        if (r.key !== rowKey) return r;
        const next: CourseSheetRow = { ...r, [col]: value, errors: { ...r.errors, [col]: false } };
        // Keep an auto-derived label in sync while typing, until the user
        // edits the label cell manually (then it no longer matches derive()).
        if (!r.id && (col === 'educationType' || col === 'name')) {
          const prevDerived = deriveCourseLabel(r.educationType, r.name);
          const labelIsAuto = !r.label.trim() || r.label === prevDerived;
          if (labelIsAuto) {
            next.label = next.name.trim() && next.educationType.trim()
              ? deriveCourseLabel(next.educationType, next.name)
              : '';
          }
        }
        next.status = next.id
          ? (courseSnapshot(next) === next.baseline ? 'saved' : 'dirty')
          : (isCourseTouched(next) ? 'draft' : 'new');
        return next;
      }),
    );
  };

  const handleCellKeyDown = (row: CourseSheetRow, col: CourseCol, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void (async () => {
        const ok = await commitByKey(row.key, true);
        if (!ok) {
          const latest = rowsRef.current.find((r) => r.key === row.key);
          if (!latest) return;
          const { errors } = validateCourseRow(latest);
          const firstBad = COURSE_COLS.find((c) => errors[c]);
          if (firstBad) {
            message.warning(`Thiếu ${COURSE_COL_LABELS[firstBad]} hợp lệ để lưu khóa học`);
            focusCell(row.key, firstBad);
          }
          return;
        }
        if (col === 'sortOrder') {
          const visible = visibleRowsOf(rowsRef.current);
          const idx = visible.findIndex((r) => r.key === row.key);
          const target = visible[idx + 1];
          if (target) focusCell(target.key, 'name');
        } else {
          moveCell(row.key, col, 'down');
        }
      })();
    } else if (event.key === 'Tab') {
      event.preventDefault();
      void commitByKey(row.key, false);
      moveCell(row.key, col, event.shiftKey ? 'prev' : 'next');
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      void commitByKey(row.key, false);
      moveCell(row.key, col, 'down');
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      void commitByKey(row.key, false);
      moveCell(row.key, col, 'up');
    } else if (event.key === 'Escape') {
      event.preventDefault();
      applyRows((prev) =>
        prev.map((r) => {
          if (r.key !== row.key) return r;
          if (r.id) {
            const base = JSON.parse(r.baseline) as unknown[];
            return {
              ...r,
              educationType: String(base[0] ?? r.educationType),
              name: String(base[1] ?? r.name),
              label: String(base[2] ?? r.label),
              sortOrder: String(base[3] ?? r.sortOrder),
              isActive: Boolean(base[4]),
              status: 'saved' as CourseRowStatus,
              errors: {},
            };
          }
          const blank = makeBlank();
          blank.key = r.key;
          blank.educationType = defaultEduType() === 'Trung cấp' ? '' : defaultEduType();
          blank.baseline = courseSnapshot(blank);
          return blank;
        }),
      );
    }
  };

  const handleCellBlur = (rowKey: string) => {
    focusedRef.current = null;
    setFocusedCell(null);
    void commitByKey(rowKey, false);
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    if (!canManage) return;
    const target = event.target as HTMLElement;
    const rowKey = target.dataset?.courseRow;
    const col = target.dataset?.col as CourseCol | undefined;
    if (!rowKey || !col || !COURSE_COLS.includes(col)) return;
    const text = event.clipboardData.getData('text/plain');
    if (!text.includes('\t') && !text.includes('\n')) return;
    event.preventDefault();

    const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    while (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
    const grid = lines.map((line) => line.split('\t'));
    const startColIdx = COURSE_COLS.indexOf(col);
    const visible = visibleRowsOf(rowsRef.current);
    const startRowIdx = visible.findIndex((r) => r.key === rowKey);
    if (startRowIdx < 0) return;

    const affectedKeys: string[] = [];
    applyRows((prev) => {
      const next = [...prev];
      const visibleNow = visibleRowsOf(next);
      grid.forEach((cells, rOffset) => {
        let rowIdx = startRowIdx + rOffset;
        if (rowIdx >= visibleNow.length) {
          const blanks = Array.from({ length: rowIdx - visibleNow.length + 1 }, () => makeBlank());
          next.push(...blanks);
          visibleNow.push(...blanks);
        }
        const targetRow = visibleNow[rowIdx];
        if (!targetRow.inCatalog) return;
        const targetIdx = next.findIndex((r) => r.key === targetRow.key);
        if (targetIdx < 0) return;
        const updated: CourseSheetRow = { ...next[targetIdx], errors: { ...next[targetIdx].errors } };
        cells.forEach((cellValue, cOffset) => {
          const targetCol = COURSE_COLS[startColIdx + cOffset];
          if (!targetCol) return;
          updated[targetCol] = targetCol === 'sortOrder' ? cellValue.replace(/[^\d]/g, '').slice(0, 6) : cellValue.trim();
          updated.errors[targetCol] = false;
        });
        if (!updated.label.trim() && updated.name.trim() && updated.educationType.trim()) {
          updated.label = deriveCourseLabel(updated.educationType, updated.name);
        }
        updated.status = updated.id
          ? (courseSnapshot(updated) === updated.baseline ? 'saved' : 'dirty')
          : (isCourseTouched(updated) ? 'draft' : 'new');
        next[targetIdx] = updated;
        if (!affectedKeys.includes(updated.key)) affectedKeys.push(updated.key);
      });
      return next;
    });

    void (async () => {
      let saved = 0;
      let incomplete = 0;
      for (const key of affectedKeys) {
        if (await commitByKey(key, false)) saved += 1;
        else incomplete += 1;
      }
      if (saved > 0) message.success(`Đã lưu ${saved} khóa học dán từ Excel`);
      if (incomplete > 0) message.warning(`${incomplete} dòng chưa đủ thông tin (cần Hệ đào tạo, Tên khóa học)`);
      const firstIncomplete = affectedKeys.find((key) => {
        const r = rowsRef.current.find((x) => x.key === key);
        return r && Object.keys(validateCourseRow(r).errors).length > 0;
      });
      if (firstIncomplete) {
        const r = rowsRef.current.find((x) => x.key === firstIncomplete);
        const { errors } = r ? validateCourseRow(r) : { errors: {} as Partial<Record<CourseCol, boolean>> };
        focusCell(firstIncomplete, COURSE_COLS.find((c) => errors[c]) ?? 'name');
      }
    })();
  };

  const addBlankRows = (count = 4) => {
    const blanks = Array.from({ length: count }, () => {
      const blank = makeBlank();
      blank.educationType = defaultEduType();
      blank.baseline = courseSnapshot(blank);
      return blank;
    });
    applyRows((prev) => [...prev, ...blanks]);
    requestAnimationFrame(() => focusCell(blanks[0].key, 'name'));
  };

  const saveAllComplete = async () => {
    const pending = rowsRef.current.filter(
      (r) =>
        r.inCatalog &&
        ((r.id && courseSnapshot(r) !== r.baseline && Object.keys(validateCourseRow(r).errors).length === 0) ||
          (!r.id && isCourseTouched(r) && Object.keys(validateCourseRow(r).errors).length === 0)),
    );
    if (!pending.length) {
      message.info('Không có khóa học nào đang chờ lưu');
      return;
    }
    let saved = 0;
    for (const row of pending) {
      if (await commitByKey(row.key, false)) saved += 1;
    }
    if (saved) message.success(`Đã lưu ${saved} khóa học`);
  };

  const toggleActive = async (row: CourseSheetRow) => {
    const nextActive = !row.isActive;
    if (!row.id) {
      applyRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, isActive: nextActive, status: isCourseTouched(r) ? 'draft' : 'new' } : r)));
      return;
    }
    const previous = rowsRef.current.find((r) => r.key === row.key);
    applyRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, isActive: nextActive, status: 'saving' } : r)));
    try {
      const response = await api.patch<CourseCatalogItem>(`/settings/courses/${row.id}`, { isActive: nextActive });
      applyRows((prev) =>
        prev.map((r) => {
          if (r.key !== row.key) return r;
          const updated = { ...r, isActive: response.data.isActive, status: 'saved' as CourseRowStatus, errorMsg: undefined };
          updated.baseline = courseSnapshot(updated);
          return updated;
        }),
      );
      onCatalogChanged();
    } catch (error) {
      if (previous) applyRows((prev) => prev.map((r) => (r.key === row.key ? previous : r)));
      message.error(getErrorMessage(error));
    }
  };

  const deleteRow = async (row: CourseSheetRow) => {
    if (!row.id) {
      applyRows((prev) => prev.filter((r) => r.key !== row.key));
      return;
    }
    try {
      await api.delete(`/settings/courses/${row.id}`);
      message.success('Đã xóa khóa học');
      applyRows((prev) => prev.filter((r) => r.key !== row.key));
      onCatalogChanged();
    } catch (error) {
      message.error(getErrorMessage(error));
    }
  };

  const visibleRows = visibleRowsOf(rows);
  const savedCatalogRows = rows.filter((r) => r.id);
  const catalogCount = savedCatalogRows.length;
  const activeCount = savedCatalogRows.filter((r) => r.isActive).length;
  const totalCustomers = courses.reduce((sum, c) => sum + c.customerCount, 0);
  const totalAmount = courses.reduce((sum, c) => sum + c.amount, 0);
  const pendingCount = rows.filter(
    (r) => r.inCatalog && ((!r.id && isCourseTouched(r)) || (r.id && courseSnapshot(r) !== r.baseline)),
  ).length;
  const typeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const course of courses) counts.set(course.educationType, (counts.get(course.educationType) ?? 0) + 1);
    return counts;
  }, [courses]);
  const typeFilters = useMemo(() => ['ALL', ...Array.from(typeCounts.keys())], [typeCounts]);
  const educationTypeOptions = useMemo(
    () => Array.from(new Set([...COURSE_DEFAULT_TYPES, ...courses.map((c) => c.educationType)])),
    [courses],
  );

  const renderStatus = (row: CourseSheetRow) => {
    if (!row.inCatalog) return <span className="sheet-status is-new" title="Khóa học này phát sinh từ dữ liệu khách, chưa có trong danh mục">Ngoài danh mục</span>;
    if (row.status === 'saving') return <span className="sheet-status is-saving">● Đang lưu</span>;
    if (row.status === 'error') return <span className="sheet-status is-error" title={row.errorMsg || 'Lỗi khi lưu'}>● Lỗi</span>;
    if (row.status === 'dirty') return <span className="sheet-status is-dirty">● Chưa lưu</span>;
    if (row.status === 'draft') return <span className="sheet-status is-draft">● Nháp</span>;
    if (row.status === 'new') return <span className="sheet-status is-new">○ Mới</span>;
    return <span className="sheet-status is-saved">✓ Đã lưu</span>;
  };

  const renderEditableCell = (row: CourseSheetRow, col: CourseCol) => {
    if (!canManage || !row.inCatalog) {
      const value = col === 'sortOrder' && !row.inCatalog ? '—' : col === 'sortOrder' ? row.sortOrder : row[col];
      return <span className="course-readonly-cell">{value || '—'}</span>;
    }
    const placeholders: Record<CourseCol, string> = {
      educationType: 'VD: Trung cấp',
      name: 'Nhập ngành / khóa học',
      label: 'VD: TC – Quản trị khách sạn',
      sortOrder: '0',
    };
    const listAttr = col === 'educationType' ? 'kpi-education-types-list' : undefined;
    return (
      <input
        data-course-row={row.key}
        data-col={col}
        value={row[col]}
        placeholder={placeholders[col]}
        autoComplete="off"
        list={listAttr}
        inputMode={col === 'sortOrder' ? 'numeric' : undefined}
        onChange={(e) => handleCellChange(row.key, col, e.target.value)}
        onKeyDown={(e) => handleCellKeyDown(row, col, e)}
        onFocus={(e) => {
          focusedRef.current = `${row.key}:${col}`;
          setFocusedCell(`${row.key}:${col}`);
          const el = e.currentTarget;
          requestAnimationFrame(() => { if (document.activeElement === el) el.select(); });
        }}
        onBlur={() => handleCellBlur(row.key)}
      />
    );
  };

  return (
    <Card
      className="sheet-card course-sheet-card"
      title={
        <Space size={8}>
          <BookOpen size={18} />
          <span>Danh mục khóa học</span>
          <Tag color="blue">{catalogCount} khóa</Tag>
          <Tag color="green">{activeCount} đang dùng</Tag>
          {pendingCount > 0 && <Tag color="orange">{pendingCount} dòng chưa lưu</Tag>}
        </Space>
      }
      extra={
        canManage ? (
          <Space size={8} wrap>
            <Input
              allowClear
              size="small"
              prefix={<SearchOutlined />}
              placeholder="Tìm khóa học…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: 200 }}
            />
            <Button size="small" icon={<PlusOutlined />} onClick={() => addBlankRows(4)}>
              Thêm dòng
            </Button>
            <Button size="small" type="primary" icon={<SaveOutlined />} onClick={() => void saveAllComplete()}>
              Lưu tất cả
            </Button>
          </Space>
        ) : (
          <Input
            allowClear
            size="small"
            prefix={<SearchOutlined />}
            placeholder="Tìm khóa học…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 200 }}
          />
        )
      }
    >
      <div className="sheet-tabs" role="tablist" aria-label="Lọc theo hệ đào tạo">
        <span className="sheet-tabs-label">Hệ đào tạo:</span>
        {typeFilters.map((type) => {
          const active = typeFilter === type;
          const count = type === 'ALL' ? courses.length : typeCounts.get(type) ?? 0;
          return (
            <button
              key={type}
              type="button"
              role="tab"
              aria-selected={active}
              className={`sheet-tab${active ? ' is-active' : ''}`}
              style={{ ['--sheet-accent' as string]: type === 'ALL' ? '#0f172a' : COURSE_LEVELS[type]?.color ?? '#64748b' }}
              onClick={() => setTypeFilter(type)}
            >
              {type === 'ALL' ? 'Tất cả' : type}
              <span className="sheet-tab-count">{count}</span>
            </button>
          );
        })}
        <span className="sheet-tabs-hint">Lọc theo hệ đào tạo</span>
      </div>

      <div className="sheet-hint">
        <span><kbd>Enter</kbd> lưu khóa &amp; xuống dòng</span>
        <span><kbd>Tab</kbd> chuyển ô</span>
        <span><kbd>Esc</kbd> hoàn tác dòng</span>
        <span>Dán trực tiếp từ Excel vào lưới</span>
        <span>Tên trong danh sách chọn tự sinh nếu để trống</span>
        {canManage && <span>Gõ trực tiếp tại ô để sửa — tự lưu khi rời ô</span>}
      </div>

      <div className="sheet-wrap" ref={containerRef} onPaste={handlePaste}>
        <div className="sheet-scroll">
          <table className="sheet-table course-sheet-table">
            <thead>
              <tr>
                <th className="sheet-col-stt">STT</th>
                <th style={{ width: 196 }}>Hệ đào tạo</th>
                <th style={{ width: 205 }}>Ngành / khóa học</th>
                <th style={{ width: 235 }}>Tên trong danh sách chọn</th>
                <th style={{ width: 70 }}>Thứ tự</th>
                <th style={{ width: 84 }}>Số khách</th>
                <th style={{ width: 138 }}>Doanh thu</th>
                <th style={{ width: 124 }}>Tỷ trọng</th>
                <th style={{ width: 112 }}>Trạng thái</th>
                <th style={{ width: 88 }}>Lưu</th>
                <th style={{ width: 56 }}>Xóa</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row, visibleIdx) => {
                const share = totalAmount > 0 ? (row.amount / totalAmount) * 100 : 0;
                const typeColor = COURSE_LEVELS[row.educationType]?.color ?? '#64748b';
                const stt = row.id ? visibleIdx + 1 : '+';
                return (
                  <tr
                    key={row.key}
                    className={`sheet-row is-${row.status}${focusedCell?.startsWith(`${row.key}:`) ? ' is-focused' : ''}`}
                    style={{ ['--sheet-accent' as string]: typeColor }}
                  >
                    <td className="sheet-stt" title={row.inCatalog ? undefined : 'Ngoài danh mục'}>{stt}</td>
                    <td className={row.errors.educationType ? 'is-cell-error' : undefined}>
                      <span className="course-type-cell">
                        <span className="course-type-dot" style={{ backgroundColor: typeColor }} />
                        {renderEditableCell(row, 'educationType')}
                      </span>
                    </td>
                    <td className={row.errors.name ? 'is-cell-error' : undefined}>{renderEditableCell(row, 'name')}</td>
                    <td className={row.errors.label ? 'is-cell-error' : undefined}>{renderEditableCell(row, 'label')}</td>
                    <td className={`course-cell-sort${row.errors.sortOrder ? ' is-cell-error' : ''}`}>{renderEditableCell(row, 'sortOrder')}</td>
                    <td className="course-cell-count">
                      <span className={row.customerCount > 0 ? 'course-count is-active' : 'course-count'}>{row.customerCount}</span>
                    </td>
                    <td className="course-cell-amount">
                      <span className={row.amount > 0 ? 'course-amount is-active' : 'course-amount'}>{formatCurrency(row.amount)}</span>
                    </td>
                    <td className="course-cell-share">
                      <span className="course-share-bar" aria-hidden="true">
                        <span className="course-share-fill" style={{ width: `${Math.min(share, 100)}%`, backgroundColor: typeColor }} />
                      </span>
                      <span className="course-share-text">{share ? `${share.toFixed(1)}%` : '0%'}</span>
                    </td>
                    <td className="course-cell-active">
                      {canManage && row.inCatalog ? (
                        <span className="course-active-toggle">
                          <Switch size="small" checked={row.isActive} onChange={() => void toggleActive(row)} />
                          <span>{row.isActive ? 'Đang dùng' : 'Ngưng'}</span>
                        </span>
                      ) : (
                        <Tag color={row.isActive ? 'green' : 'default'}>{row.isActive ? 'Đang dùng' : 'Ngưng dùng'}</Tag>
                      )}
                    </td>
                    <td className="sheet-cell-status">{renderStatus(row)}</td>
                    <td className="course-cell-delete">
                      {canManage && row.inCatalog && row.id ? (
                        <Popconfirm
                          title="Xóa khóa học"
                          description={
                            row.customerCount > 0
                              ? 'Khóa học đang có khách hàng, hãy ngưng sử dụng thay vì xóa.'
                              : `Xóa "${row.label}" khỏi danh mục?`
                          }
                          okText="Xóa"
                          cancelText="Hủy"
                          okButtonProps={{ danger: true, disabled: row.customerCount > 0 }}
                          onConfirm={() => void deleteRow(row)}
                        >
                          <Tooltip title={row.customerCount > 0 ? 'Không thể xóa vì đang có khách hàng' : 'Xóa khóa học'}>
                            <Button type="text" size="small" danger icon={<DeleteOutlined />} aria-label="Xóa khóa học" disabled={row.customerCount > 0} />
                          </Tooltip>
                        </Popconfirm>
                      ) : canManage && row.inCatalog && !row.id && isCourseTouched(row) ? (
                        <Tooltip title="Xóa dòng nháp này">
                          <Button
                            type="text"
                            size="small"
                            icon={<CloseOutlined />}
                            aria-label="Xóa dòng nháp"
                            onClick={() => applyRows((prev) => prev.filter((r) => r.key !== row.key))}
                          />
                        </Tooltip>
                      ) : (
                        <span className="course-delete-muted">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <datalist id="kpi-education-types-list">
            {educationTypeOptions.map((type) => (
              <option key={type} value={type} />
            ))}
          </datalist>
        </div>

        <div className="sheet-footer">
          <span>
            <Text strong>Tổng khóa học:</Text> {catalogCount} ({visibleRows.filter((r) => r.id).length} đang hiển thị)
          </span>
          <span>
            <Text strong>Đang dùng:</Text> {activeCount}
          </span>
          <span>
            <Text strong>Khách theo khóa:</Text> {totalCustomers}
          </span>
          <span>
            <Text strong>Doanh thu theo khóa:</Text> {formatCurrency(totalAmount)}
          </span>
          {search && <span className="sheet-footer-note">Đang tìm: “{search}”</span>}
          <span className="sheet-footer-note">Sửa trực tiếp tại ô — khóa có khách chỉ được ngưng dùng, không xóa được</span>
        </div>
      </div>
    </Card>
  );
}

export default function KpiEntryPage() {
  const { user } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(() => dayjs().format('YYYY-MM'));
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
  const [activeTab, setActiveTab] = useState('entry');
  const [courseCatalog, setCourseCatalog] = useState<CourseCatalogItem[]>([]);
  const [courseCatalogLoading, setCourseCatalogLoading] = useState(true);
  const [dataVersion, setDataVersion] = useState(0);

  const canManageCourses = user?.role === 'ADMIN';

  const loadCourseCatalog = () => {
    setCourseCatalogLoading(true);
    api.get<CourseCatalogItem[]>('/settings/courses')
      .then((response) => setCourseCatalog(response.data))
      .catch((error: unknown) => {
        message.error(getErrorMessage(error));
      })
      .finally(() => setCourseCatalogLoading(false));
  };

  useEffect(() => {
    loadCourseCatalog();
  }, []);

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
  }, [reportFrom, reportTo, selectedEmployeeId, dataVersion]);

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
  }, [yearFrom, yearTo, dataVersion]);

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

  const catalogSource = useMemo<CourseRow[]>(() => {
    const items: CourseCatalogItem[] = courseCatalog.length
      ? courseCatalog
      : COURSE_CATALOG.map((course, index) => ({
          ...course,
          id: `fallback-${index}`,
          sortOrder: index + 1,
          isActive: true,
        }));
    return items.map((course) => ({
      ...course,
      customerCount: 0,
      amount: 0,
    }));
  }, [courseCatalog]);

  const courseOptions = useMemo(
    () =>
      courseCatalog.length
        ? courseCatalog.filter((course) => course.isActive).map((course) => course.label)
        : COURSE_OPTIONS,
    [courseCatalog],
  );

  const courseRows = useMemo<CourseRow[]>(() => {
    const stats = new Map<string, { customerCount: number; amount: number }>();
    for (const entry of filteredEntries) {
      const key = (entry.course ?? '').trim();
      if (!key) continue;
      const current = stats.get(key) ?? { customerCount: 0, amount: 0 };
      current.customerCount += 1;
      current.amount += Number(entry.amount || 0);
      stats.set(key, current);
    }
    const knownLabels = new Set(catalogSource.map((course) => course.label));
    const rows: CourseRow[] = catalogSource.map((course) => ({
      ...course,
      customerCount: stats.get(course.label)?.customerCount ?? 0,
      amount: stats.get(course.label)?.amount ?? 0,
    }));
    for (const [label, stat] of stats.entries()) {
      if (!knownLabels.has(label)) {
        rows.push({
          id: `unknown-${label}`,
          educationType: 'Khác',
          name: label,
          label,
          sortOrder: 9999,
          isActive: true,
          customerCount: stat.customerCount,
          amount: stat.amount,
        });
      }
    }
    return rows;
  }, [filteredEntries, catalogSource]);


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

  const handleMonthChange = (date: Dayjs | null) => {
    if (!date) return;
    const month = date.format('YYYY-MM');
    setSelectedMonth(month);
    const period = getMonthPeriod(month);
    setReportRange([dayjs(period.from), dayjs(period.to)]);
  };

  const monthPicker = (
    <DatePicker
      picker="month"
      value={dayjs(`${selectedMonth}-01`)}
      format="MM/YYYY"
      allowClear={false}
      onChange={handleMonthChange}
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
              <div className="kpi-stat-inner">
                <span className="kpi-stat-icon"><Users size={22} /></span>
                <div className="kpi-stat-body">
                  <Statistic title="Tổng khách hàng" value={customerCount} suffix="khách" />
                </div>
              </div>
            </Card>
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <Card className="kpi-stat-card kpi-stat-green">
              <div className="kpi-stat-inner">
                <span className="kpi-stat-icon"><Wallet size={22} /></span>
                <div className="kpi-stat-body">
                  <Statistic
                    title="Tổng tiền đã thu"
                    value={reportAmount}
                    formatter={(value) => formatCurrency(Number(value))}
                  />
                </div>
              </div>
            </Card>
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <Card className="kpi-stat-card kpi-stat-purple">
              <div className="kpi-stat-inner">
                <span className="kpi-stat-icon"><TrendingUp size={22} /></span>
                <div className="kpi-stat-body">
                  <Statistic
                    title="Trung bình / khách"
                    value={averageAmount}
                    formatter={(value) => formatCurrency(Number(value))}
                  />
                </div>
              </div>
            </Card>
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <Card className="kpi-stat-card kpi-stat-orange">
              <div className="kpi-stat-inner">
                <span className="kpi-stat-icon"><Target size={22} /></span>
                <div className="kpi-stat-body">
                  <Statistic
                    title="Mức hoàn thành KPI"
                    value={Number(attainment.toFixed(1))}
                    suffix="%"
                    formatter={() => attainment.toFixed(1)}
                  />
                </div>
              </div>
            </Card>
          </Col>
        </Row>

        <Card
          className="kpi-monthly-target"
          title={
            <Space size={8}>
              <Target size={18} />
              KPI tháng {monthLabel(selectedMonth)}
            </Space>
          }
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
                strokeColor={{ '0%': '#0d9488', '100%': '#2563eb' }}
                format={() => `${attainment.toFixed(1)}%`}
              />
            </Col>
          </Row>
          {canConfigureKpi && (
            <Space wrap className="kpi-target-setup">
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
      {salesEmployees.length > 0 && activeEmployee ? (
        <EmployeeEntryGrid
          key={activeEmployee.id}
          employee={activeEmployee}
          color={employeeColor(activeEmployeeIndex)}
          entries={yearEntries}
          year={year}
          courseOptions={courseOptions}
          salesEmployees={salesEmployees}
          activeEmployeeId={activeEmployee.id}
          onEmployeeChange={setActiveEmployeeId}
          onSaved={refreshYearEntries}
        />
      ) : (
        <Empty description="Không tìm thấy nhân viên để nhập liệu" />
      )}
    </Spin>
  );

  const courseContent = (
    <Spin spinning={reportLoading || courseCatalogLoading}>
      <CourseCatalogSheet
        courses={courseRows}
        catalogIds={courseCatalog.map((c) => c.id)}
        canManage={canManageCourses}
        onCatalogChanged={() => {
          loadCourseCatalog();
          setDataVersion((value) => value + 1);
        }}
      />
    </Spin>
  );

  return (
    <div className="kpi-page">
      <div className="kpi-page-heading">
        <div className="kpi-hero-copy">
          <span className="kpi-hero-badge">
            <Sparkles size={14} /> Báo cáo tuyển sinh
          </span>
          <Title level={2}>Theo dõi KPI tuyển sinh</Title>
          <p className="kpi-hero-sub">Nhập liệu theo nhân viên và tổng hợp theo tháng</p>
        </div>
        <div className="kpi-hero-actions">
          <div className="kpi-hero-filter">
            <span className="kpi-hero-label">
              <CalendarDays size={13} /> Khoảng thời gian
            </span>
            {reportRangePicker}
          </div>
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
            className="kpi-export-btn"
            icon={<DownloadOutlined />}
            loading={exporting}
            onClick={exportReport}
          >
            Xuất Excel
          </Button>
        </div>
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
                      className="kpi-search-input"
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
          {
            key: 'courses',
            label: <Space><BookOpen size={16} />Danh mục khóa học</Space>,
            children: courseContent,
          },
        ]}
      />

    </div>
  );
}

