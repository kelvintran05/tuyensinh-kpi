import { BadRequestException, Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ScopeService } from '../scope/scope.module';
import { SettingsService } from '../settings/settings-core.module';
import { AnalyticsService } from '../analytics/analytics.service';
import { AuthUser } from '../common/types';
import { formatDateOnly, formatVNDate, parseDateOnly } from '../common/utils/date.util';
import { COURSE_CATALOG } from '../common/course-catalog';
import { AnalyticsQueryDto } from '../analytics/dto';
import { ExportKpiEntriesDto, ExportReportDto, ReportType } from './dto';

interface Column {
  header: string;
  width: number;
  type?: 'money' | 'number' | 'date' | 'text' | 'percent';
}

const MONEY_FMT = '#,##0" đ"';
const NUMBER_FMT = '#,##0';
const PERCENT_FMT = '0.0"%"';

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'Đang theo dõi',
  CONVERTED: 'Đã chuyển đổi',
  LOST: 'Không tiếp tục',
};

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: ScopeService,
    private readonly settings: SettingsService,
    private readonly analytics: AnalyticsService,
  ) {}

  async summary(query: AnalyticsQueryDto, user: AuthUser) {
    const data = await this.analytics.summary(query, user);
    return { ...data, generatedAt: new Date().toISOString() };
  }

  async options(user: AuthUser) {
    const scopeFilter = await this.scope.employeeFilter(user);
    const [customers, levels, years, educationTypes, catalog] = await Promise.all([
      this.prisma.customer.findMany({
        where: scopeFilter,
        select: { course: true, educationType: true },
        distinct: ['course'],
      }),
      this.prisma.consultationLevel.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.prisma.kpiYear.findMany({ select: { year: true, name: true }, orderBy: { year: 'desc' } }),
      this.settings.getEducationTypes(),
      this.prisma.courseCatalog.findMany({
        where: { isActive: true },
        select: { label: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
    ]);
    const courses = Array.from(
      new Set([
        ...catalog.map((c) => c.label),
        ...customers.map((c) => c.course).filter((c): c is string => !!c),
      ]),
    ).sort();
    return { courses, levels, years, educationTypes };
  }

  async exportKpiEntries(query: ExportKpiEntriesDto, user: AuthUser): Promise<{ buffer: Buffer; filename: string }> {
    if (query.from && query.to && query.from > query.to) {
      throw new BadRequestException('Ngày bắt đầu không được sau ngày kết thúc');
    }
    if (query.employeeId) await this.scope.assertEmployeeAccess(user, query.employeeId);
    const scopeFilter = await this.scope.employeeFilter(user);
    const where: Prisma.CustomerWhereInput = {
      ...scopeFilter,
      ...(query.employeeId ? { employeeId: query.employeeId } : {}),
      ...(query.from || query.to
        ? {
            registeredAt: {
              ...(query.from ? { gte: parseDateOnly(query.from) } : {}),
              ...(query.to ? { lte: parseDateOnly(query.to) } : {}),
            },
          }
        : {}),
    };
    const customers = await this.prisma.customer.findMany({
      where,
      include: {
        employee: { select: { id: true, fullName: true } },
        consultationLevel: { select: { code: true } },
        payments: { where: { status: 'VALID' }, select: { amount: true } },
      },
      orderBy: [{ registeredAt: 'desc' }, { createdAt: 'desc' }],
    });
    const entries = customers.map((customer) => ({
      date: formatDateOnly(customer.registeredAt) ?? '',
      employeeId: customer.employeeId,
      employeeName: customer.employee.fullName,
      customerName: customer.fullName,
      course: customer.course ?? '',
      levelCode: customer.consultationLevel?.code ?? '',
      amount: customer.payments.reduce((sum, payment) => sum + Number(payment.amount), 0),
    }));
    const employeeTotals = new Map<string, { employeeName: string; customerCount: number; amount: number }>();
    for (const entry of entries) {
      const current = employeeTotals.get(entry.employeeId) ?? {
        employeeName: entry.employeeName,
        customerCount: 0,
        amount: 0,
      };
      current.customerCount += 1;
      current.amount += entry.amount;
      employeeTotals.set(entry.employeeId, current);
    }
    const totalAmount = entries.reduce((sum, entry) => sum + entry.amount, 0);
    const from = query.from ? formatVNDate(parseDateOnly(query.from)) : 'Không giới hạn';
    const to = query.to ? formatVNDate(parseDateOnly(query.to)) : 'Không giới hạn';
    const rangeLabel = `${from} – ${to}`;
    const selectedEmployee = query.employeeId
      ? await this.prisma.employee.findUnique({
          where: { id: query.employeeId },
          select: { fullName: true },
        })
      : null;
    const filterLabel = selectedEmployee
      ? `Nhân viên: ${selectedEmployee.fullName}`
      : 'Nhân viên: Tất cả';

    const workbook = this.newWorkbook('Báo cáo theo dõi tuyển sinh');
    const summary = workbook.addWorksheet('Tổng hợp');
    const summaryStart = this.addHeader(
      summary,
      'BÁO CÁO THEO DÕI TUYỂN SINH',
      rangeLabel,
      filterLabel,
      user,
      4,
    );
    this.addTable(
      summary,
      summaryStart,
      [
        { header: 'Nhân viên', width: 28 },
        { header: 'Tổng số khách', width: 18, type: 'number' },
        { header: 'Tiền thực thu (đ)', width: 22, type: 'money' },
        { header: '% đóng góp doanh thu', width: 24, type: 'percent' },
      ],
      Array.from(employeeTotals.values())
        .sort((a, b) => b.amount - a.amount || a.employeeName.localeCompare(b.employeeName, 'vi'))
        .map((employee) => [
        employee.employeeName,
        employee.customerCount,
        this.money(employee.amount),
        totalAmount ? Number(((employee.amount / totalAmount) * 100).toFixed(2)) : 0,
        ]),
      [
        'TỔNG NHÓM',
        entries.length,
        this.money(totalAmount),
        totalAmount ? 100 : 0,
      ],
    );

    const detail = workbook.addWorksheet('Khách hàng');
    const detailStart = this.addHeader(
      detail,
      'CHI TIẾT KHÁCH HÀNG',
      rangeLabel,
      filterLabel,
      user,
      6,
    );
    this.addTable(
      detail,
      detailStart,
      [
        { header: 'Ngày', width: 16 },
        { header: 'Nhân viên', width: 24 },
        { header: 'Tên khách hàng', width: 34 },
        { header: 'Khóa học tư vấn', width: 42 },
        { header: 'Mức độ A–F', width: 14 },
        { header: 'Tiền đã thu (đ)', width: 22, type: 'money' },
      ],
      entries.map((entry) => [
        formatVNDate(parseDateOnly(entry.date)),
        entry.employeeName,
        entry.customerName,
        entry.course,
        entry.levelCode,
        this.money(entry.amount),
      ]),
      ['TỔNG CỘNG', `${entries.length} khách`, '', '', '', this.money(totalAmount)],
    );

    const courseCatalog = await this.prisma.courseCatalog.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    const catalogRows = courseCatalog.length
      ? courseCatalog.map((course) => ({
          educationType: course.educationType,
          name: course.name,
          label: course.label,
        }))
      : COURSE_CATALOG;
    const catalog = workbook.addWorksheet('Danh mục khóa học');
    const catalogStart = this.addHeader(
      catalog,
      'DANH MỤC KHÓA HỌC',
      rangeLabel,
      filterLabel,
      user,
      3,
    );
    this.addTable(
      catalog,
      catalogStart,
      [
        { header: 'Hệ đào tạo', width: 26 },
        { header: 'Ngành / khóa học', width: 38 },
        { header: 'Tên trong danh sách chọn', width: 46 },
      ],
      catalogRows.map((course) => [course.educationType, course.name, course.label]),
    );

    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    const filename = `Bao_cao_tuyen_sinh_${query.from ?? 'all'}_${query.to ?? 'all'}.xlsx`;
    return { buffer, filename };
  }

  private async filterText(query: AnalyticsQueryDto, rangeLabel: string): Promise<string> {
    const parts: string[] = [`Kỳ: ${rangeLabel}`];
    if (query.employeeId) {
      const employee = await this.prisma.employee.findUnique({
        where: { id: query.employeeId },
        select: { fullName: true, code: true },
      });
      if (employee) parts.push(`Nhân viên: ${employee.fullName} (${employee.code})`);
    }
    if (query.teamId) {
      const team = await this.prisma.team.findUnique({
        where: { id: query.teamId },
        select: { name: true, code: true },
      });
      if (team) parts.push(`Nhóm: ${team.name} (${team.code})`);
    }
    if (query.educationType) parts.push(`Hệ đào tạo: ${query.educationType}`);
    if (query.course) parts.push(`Khóa học: ${query.course}`);
    if (query.levelCode) parts.push(`Mức tư vấn: ${query.levelCode}`);
    if (query.levelId) {
      const level = await this.prisma.consultationLevel.findUnique({
        where: { id: query.levelId },
        select: { code: true, name: true },
      });
      if (level) parts.push(`Mức tư vấn: ${level.code} - ${level.name}`);
    }
    const mode = await this.settings.getRevenueDateMode();
    parts.push(
      mode === 'CUSTOMER_DATE' ? 'Cách tính doanh thu: Ngày tính doanh thu của khách' : 'Cách tính doanh thu: Ngày thu tiền',
    );
    return parts.join('  |  ');
  }

  private addHeader(
    ws: ExcelJS.Worksheet,
    title: string,
    rangeLabel: string,
    filterText: string,
    user: AuthUser,
    colCount: number,
  ): number {
    ws.mergeCells(1, 1, 1, colCount);
    const titleCell = ws.getCell(1, 1);
    titleCell.value = title;
    titleCell.font = { bold: true, size: 15, color: { argb: 'FF0F172A' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(1).height = 26;

    const lines = [
      `Kỳ báo cáo: ${rangeLabel}`,
      `Ngày xuất: ${formatVNDate(new Date())} ${new Intl.DateTimeFormat('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date())}`,
      `Người xuất: ${user.fullName}`,
      `Bộ lọc: ${filterText}`,
    ];
    let row = 2;
    for (const line of lines) {
      ws.mergeCells(row, 1, row, colCount);
      const cell = ws.getCell(row, 1);
      cell.value = line;
      cell.font = { size: 10, color: { argb: 'FF334155' } };
      row++;
    }
    return row + 1;
  }

  private addTable(
    ws: ExcelJS.Worksheet,
    startRow: number,
    columns: Column[],
    rows: (string | number | null)[][],
    totals?: (string | number | null)[],
  ): number {
    const headerRow = ws.getRow(startRow);
    columns.forEach((col, index) => {
      const cell = headerRow.getCell(index + 1);
      cell.value = col.header;
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      };
      ws.getColumn(index + 1).width = col.width;
    });
    headerRow.height = 28;

    let rowIndex = startRow + 1;
    rows.forEach((values, dataIndex) => {
      const row = ws.getRow(rowIndex);
      columns.forEach((col, index) => {
        const cell = row.getCell(index + 1);
        const value = values[index] ?? null;
        cell.value = value as ExcelJS.CellValue;
        if (col.type === 'money') {
          cell.numFmt = MONEY_FMT;
          cell.alignment = { horizontal: 'right' };
        } else if (col.type === 'number') {
          cell.numFmt = NUMBER_FMT;
          cell.alignment = { horizontal: 'right' };
        } else if (col.type === 'percent') {
          cell.numFmt = PERCENT_FMT;
          cell.alignment = { horizontal: 'right' };
        } else if (col.type === 'date') {
          cell.alignment = { horizontal: 'center' };
        }
        cell.font = { size: 10 };
        cell.border = {
          top: { style: 'hair', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'hair', color: { argb: 'FFE2E8F0' } },
          left: { style: 'hair', color: { argb: 'FFE2E8F0' } },
          right: { style: 'hair', color: { argb: 'FFE2E8F0' } },
        };
        if (dataIndex % 2 === 1) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
        }
      });
      rowIndex++;
    });

    if (totals) {
      const row = ws.getRow(rowIndex);
      columns.forEach((col, index) => {
        const cell = row.getCell(index + 1);
        cell.value = (totals[index] ?? null) as ExcelJS.CellValue;
        cell.font = { bold: true, size: 10 };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFF59E0B' } },
          bottom: { style: 'thin', color: { argb: 'FFF59E0B' } },
          left: { style: 'hair', color: { argb: 'FFE2E8F0' } },
          right: { style: 'hair', color: { argb: 'FFE2E8F0' } },
        };
        if (col.type === 'money') {
          cell.numFmt = MONEY_FMT;
          cell.alignment = { horizontal: 'right' };
        } else if (col.type === 'number') {
          cell.numFmt = NUMBER_FMT;
          cell.alignment = { horizontal: 'right' };
        } else if (col.type === 'percent') {
          cell.numFmt = PERCENT_FMT;
          cell.alignment = { horizontal: 'right' };
        }
      });
      rowIndex++;
    }

    if (rows.length > 0) {
      ws.autoFilter = {
        from: { row: startRow, column: 1 },
        to: { row: startRow + rows.length, column: columns.length },
      };
    }
    ws.views = [{ state: 'frozen', ySplit: startRow }];
    return rowIndex;
  }

  private newWorkbook(title: string): ExcelJS.Workbook {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Hệ thống KPI tuyển sinh';
    workbook.created = new Date();
    workbook.title = title;
    return workbook;
  }

  private money(v: number): number {
    return Math.round(v);
  }

  async export(query: ExportReportDto, user: AuthUser): Promise<{ buffer: Buffer; filename: string }> {
    const summary = await this.analytics.summary(query, user);
    const rows = await this.analytics.getRows(query, user);
    const filterInfo = await this.filterText(query, summary.filters.rangeLabel);
    const rangeLabel = summary.filters.rangeLabel;
    const fromLabel = query.from
      ? formatVNDate(parseDateOnly(query.from))
      : formatVNDate(parseDateOnly(summary.filters.from));
    const toLabel = query.to
      ? formatVNDate(parseDateOnly(query.to))
      : formatVNDate(parseDateOnly(summary.filters.to));

    const workbook = this.newWorkbook('Báo cáo KPI tuyển sinh');
    const typeTitles: Record<ReportType, string> = {
      kpi: 'BÁO CÁO KPI TỔNG HỢP',
      employees: 'BÁO CÁO KPI THEO NHÂN VIÊN',
      customers: 'DANH SÁCH KHÁCH HÀNG',
      payments: 'CHI TIẾT CÁC KHOẢN THU',
      levels: 'BÁO CÁO MỨC ĐỘ TƯ VẤN A–F',
    };

    const overviewColumns: Column[] = [
      { header: 'Chỉ số', width: 34 },
      { header: 'Giá trị', width: 22, type: 'number' },
    ];
    const overviewRows: (string | number)[][] = [
      ['Tổng số khách hàng có doanh thu', summary.totals.customerCount],
      ['Số khoản thu hợp lệ', summary.totals.paymentCount],
      ['Tổng tiền thực thu', this.money(summary.totals.revenue)],
      ['KPI doanh thu kỳ', summary.kpi.assigned ? this.money(summary.kpi.amount) : 0],
      ['Tỷ lệ hoàn thành KPI (%)', Number(summary.kpi.completionPercent.toFixed(2))],
      ['Số tiền còn thiếu', this.money(summary.kpi.remaining)],
      ['Số tiền vượt KPI', this.money(summary.kpi.exceeded)],
    ];

    if (query.type === 'kpi' || query.type === 'employees') {
      const ws = workbook.addWorksheet('Tổng hợp');
      let row = this.addHeader(ws, typeTitles[query.type], rangeLabel, filterInfo, user, 2);
      row = this.addTable(
        ws,
        row,
        [
          { header: 'Chỉ số', width: 38 },
          { header: 'Giá trị', width: 24 },
        ],
        [
          ['Tổng số khách hàng có doanh thu', summary.totals.customerCount],
          ['Số khoản thu hợp lệ', summary.totals.paymentCount],
          ['Tổng tiền thực thu', summary.totals.revenue],
          ['KPI doanh thu kỳ', summary.kpi.assigned ? summary.kpi.amount : 0],
          ['Tỷ lệ hoàn thành KPI (%)', Number(summary.kpi.completionPercent.toFixed(2))],
          ['Số tiền còn thiếu', summary.kpi.remaining],
          ['Số tiền vượt KPI', summary.kpi.exceeded],
        ],
      );
      void row;

      const emp = workbook.addWorksheet('Nhân viên');
      const empStart = this.addHeader(emp, 'KẾT QUẢ THEO NHÂN VIÊN', rangeLabel, filterInfo, user, 7);
      this.addTable(
        emp,
        empStart,
        [
          { header: 'Mã NV', width: 12 },
          { header: 'Nhân viên', width: 26 },
          { header: 'Số khách hàng', width: 14, type: 'number' },
          { header: 'Doanh thu', width: 18, type: 'money' },
          { header: 'KPI được giao', width: 18, type: 'money' },
          { header: '% hoàn thành KPI', width: 16, type: 'percent' },
          { header: 'Tỷ lệ đóng góp', width: 16, type: 'percent' },
        ],
        summary.byEmployee.map((e) => [
          e.employeeCode,
          e.employeeName,
          e.customerCount,
          this.money(e.revenue),
          e.kpiAssigned ? this.money(e.kpiAmount) : 0,
          Number(e.completionPercent.toFixed(2)),
          Number(e.contributionPercent.toFixed(2)),
        ]),
        [
          'TỔNG CỘNG',
          '',
          summary.byEmployee.reduce((s, e) => s + e.customerCount, 0),
          this.money(summary.totals.revenue),
          this.money(summary.kpi.assigned ? summary.kpi.amount : 0),
          Number(summary.kpi.completionPercent.toFixed(2)),
          100,
        ],
      );

      const period = workbook.addWorksheet('Kỳ KPI');
      const periodStart = this.addHeader(period, 'KẾT QUẢ THEO TỪNG KỲ KPI', rangeLabel, filterInfo, user, 8);
      this.addTable(
        period,
        periodStart,
        [
          { header: 'Kỳ KPI', width: 26 },
          { header: 'Từ ngày', width: 12, type: 'date' },
          { header: 'Đến ngày', width: 12, type: 'date' },
          { header: 'Trạng thái', width: 12 },
          { header: 'Doanh thu', width: 18, type: 'money' },
          { header: 'KPI kỳ', width: 18, type: 'money' },
          { header: '% hoàn thành', width: 14, type: 'percent' },
          { header: 'Còn thiếu', width: 16, type: 'money' },
        ],
        summary.byPeriod.map((p) => [
          p.name,
          formatVNDate(parseDateOnly(p.startDate)),
          formatVNDate(parseDateOnly(p.endDate)),
          p.status === 'CLOSED' ? 'Đã khóa' : 'Đang mở',
          this.money(p.revenue),
          this.money(p.kpiAmount),
          Number(p.completionPercent.toFixed(2)),
          this.money(p.remaining),
        ]),
      );

      if (query.type === 'kpi') {
        const levels = workbook.addWorksheet('Mức tư vấn');
        const levelStart = this.addHeader(levels, 'PHÂN BỐ KHÁCH HÀNG THEO MỨC TƯ VẤN', rangeLabel, filterInfo, user, 5);
        this.addTable(
          levels,
          levelStart,
          [
            { header: 'Mức', width: 10 },
            { header: 'Tên mức độ', width: 30 },
            { header: 'Số khách hàng', width: 16, type: 'number' },
            { header: 'Doanh thu', width: 18, type: 'money' },
            { header: 'Tỷ lệ doanh thu', width: 16, type: 'percent' },
          ],
          summary.byLevel.map((l) => [
            l.code,
            l.name,
            l.customerCount,
            this.money(l.revenue),
            summary.totals.revenue > 0 ? Number(((l.revenue / summary.totals.revenue) * 100).toFixed(2)) : 0,
          ]),
          [
            'TỔNG',
            '',
            summary.totals.customerCount,
            this.money(summary.totals.revenue),
            100,
          ],
        );

        const cumulative = workbook.addWorksheet('Lũy kế năm');
        const cumulativeStart = this.addHeader(
          cumulative,
          `KẾT QUẢ LŨY KẾ NĂM ${summary.filters.year}`,
          rangeLabel,
          filterInfo,
          user,
          3,
        );
        this.addTable(
          cumulative,
          cumulativeStart,
          [
            { header: 'Tháng', width: 16 },
            { header: 'Doanh thu tháng', width: 20, type: 'money' },
            { header: 'Lũy kế', width: 20, type: 'money' },
          ],
          summary.yearCumulative.map((m) => [m.label, this.money(m.revenue), this.money(m.cumulative)]),
        );
      }
    }

    if (query.type === 'customers') {
      const ws = workbook.addWorksheet('Khách hàng');
      const customerIds = new Set(rows.map((r) => r.customerId));
      const scopeFilter = await this.scope.employeeFilter(user);
      const registered = await this.prisma.customer.findMany({
        where: {
          ...scopeFilter,
          ...(query.employeeId ? { employeeId: query.employeeId } : {}),
          ...(query.teamId
            ? { employee: { teamAssignments: { some: { teamId: query.teamId } } } }
            : {}),
          ...(query.course ? { course: query.course } : {}),
          ...(query.educationType ? { educationType: query.educationType } : {}),
          ...(query.levelId ? { consultationLevelId: query.levelId } : {}),
          ...(query.levelCode ? { consultationLevel: { code: query.levelCode } } : {}),
          registeredAt: {
            gte: parseDateOnly(summary.filters.from),
            lte: parseDateOnly(summary.filters.to),
          },
        },
        select: { id: true },
      });
      for (const c of registered) customerIds.add(c.id);

      const customers = await this.prisma.customer.findMany({
        where: { id: { in: [...customerIds] } },
        include: {
          employee: { select: { code: true, fullName: true } },
          consultationLevel: true,
        },
        orderBy: { registeredAt: 'desc' },
      });
      const revenueMap = new Map<string, { revenue: number; count: number }>();
      for (const row of rows) {
        const entry = revenueMap.get(row.customerId) ?? { revenue: 0, count: 0 };
        entry.revenue += row.amount;
        entry.count += 1;
        revenueMap.set(row.customerId, entry);
      }

      const start = this.addHeader(ws, typeTitles.customers, rangeLabel, filterInfo, user, 15);
      this.addTable(
        ws,
        start,
        [
          { header: 'Mã KH', width: 16 },
          { header: 'Ngày ghi nhận', width: 13, type: 'date' },
          { header: 'Họ tên', width: 26 },
          { header: 'Số điện thoại', width: 15 },
          { header: 'CCCD/Mã định danh', width: 16 },
          { header: 'Nhân viên', width: 22 },
          { header: 'Nguồn', width: 16 },
          { header: 'Khóa học', width: 20 },
          { header: 'Hệ đào tạo', width: 18 },
          { header: 'Mức tư vấn', width: 12 },
          { header: 'Ngày tính DT', width: 13, type: 'date' },
          { header: 'Doanh thu trong kỳ', width: 18, type: 'money' },
          { header: 'Số khoản thu', width: 12, type: 'number' },
          { header: 'Trạng thái', width: 16 },
          { header: 'Ghi chú', width: 28 },
        ],
        customers.map((c) => {
          const revenue = revenueMap.get(c.id);
          return [
            c.code,
            formatVNDate(c.registeredAt),
            c.fullName,
            c.phone,
            c.identityNumber ?? '',
            c.employee.fullName,
            c.source ?? '',
            c.course ?? '',
            c.educationType ?? '',
            c.consultationLevel ? `${c.consultationLevel.code} - ${c.consultationLevel.name}` : '',
            c.revenueDate ? formatVNDate(c.revenueDate) : '',
            this.money(revenue?.revenue ?? 0),
            revenue?.count ?? 0,
            STATUS_LABEL[c.status] ?? c.status,
            c.notes ?? '',
          ];
        }),
        [
          'TỔNG CỘNG',
          '',
          `${customers.length} khách hàng`,
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          this.money(summary.totals.revenue),
          summary.totals.paymentCount,
          '',
          '',
        ],
      );
    }

    if (query.type === 'payments') {
      const ws = workbook.addWorksheet('Khoản thu');
      const start = this.addHeader(ws, typeTitles.payments, rangeLabel, filterInfo, user, 9);
      this.addTable(
        ws,
        start,
        [
          { header: 'Ngày thu', width: 13, type: 'date' },
          { header: 'Ngày tính DT', width: 13, type: 'date' },
          { header: 'Mã KH', width: 16 },
          { header: 'Khách hàng', width: 26 },
          { header: 'Nhân viên thu', width: 22 },
          { header: 'Số tiền', width: 18, type: 'money' },
          { header: 'Phương thức', width: 16 },
          { header: 'Ghi chú', width: 30 },
          { header: 'Trạng thái', width: 12 },
        ],
        rows.map((r) => [
          formatVNDate(parseDateOnly(r.paidAt)),
          formatVNDate(parseDateOnly(r.attributionDate)),
          r.customerCode,
          r.customerName,
          r.employeeName,
          this.money(r.amount),
          r.method ?? '',
          r.note ?? '',
          'Hợp lệ',
        ]),
        [
          'TỔNG CỘNG',
          '',
          '',
          '',
          '',
          this.money(summary.totals.revenue),
          '',
          '',
          `${summary.totals.paymentCount} khoản`,
        ],
      );
    }

    if (query.type === 'levels') {
      const ws = workbook.addWorksheet('Mức tư vấn');
      const start = this.addHeader(ws, typeTitles.levels, rangeLabel, filterInfo, user, 6);
      this.addTable(
        ws,
        start,
        [
          { header: 'Mức', width: 10 },
          { header: 'Tên mức độ', width: 30 },
          { header: 'Mô tả', width: 30 },
          { header: 'Số khách hàng', width: 16, type: 'number' },
          { header: 'Doanh thu', width: 18, type: 'money' },
          { header: 'Tỷ lệ doanh thu', width: 16, type: 'percent' },
        ],
        await this.levelRows(summary.byLevel, summary.totals.revenue),
        [
          'TỔNG',
          '',
          '',
          summary.totals.customerCount,
          this.money(summary.totals.revenue),
          100,
        ],
      );

      const overview = workbook.addWorksheet('Tổng hợp');
      const overviewStart = this.addHeader(overview, 'TỔNG HỢP KPI', rangeLabel, filterInfo, user, 2);
      this.addTable(overview, overviewStart, overviewColumns, overviewRows);
    }

    const slug: Record<ReportType, string> = {
      kpi: 'KPI_Tong_hop',
      employees: 'KPI_Nhan_vien',
      customers: 'Khach_hang',
      payments: 'Khoan_thu',
      levels: 'Muc_tu_van',
    };
    const filename = `Bao_cao_${slug[query.type]}_${fromLabel.replace(/\//g, '-')}_den_${toLabel.replace(
      /\//g,
      '-',
    )}.xlsx`;

    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    return { buffer, filename };
  }

  private async levelRows(
    byLevel: { levelId: string; code: string; name: string; revenue: number; customerCount: number }[],
    totalRevenue: number,
  ) {
    const descriptions = await this.prisma.consultationLevel.findMany({
      select: { id: true, description: true },
    });
    const descMap = new Map(descriptions.map((d) => [d.id, d.description ?? '']));
    return byLevel.map((l) => [
      l.code,
      l.name,
      descMap.get(l.levelId) ?? '',
      l.customerCount,
      this.money(l.revenue),
      totalRevenue > 0 ? Number(((l.revenue / totalRevenue) * 100).toFixed(2)) : 0,
    ]);
  }
}
