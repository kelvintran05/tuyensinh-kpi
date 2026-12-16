import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import seedData from './seed-data.json';
import { COURSE_CATALOG } from '../src/common/course-catalog';

const prisma = new PrismaClient();

const date = (value: string) => new Date(`${value}T00:00:00.000Z`);
const paidAt = (value: string) => new Date(`${value}T00:00:00+07:00`);

type SeedCustomer = {
  employee: 'Uyên' | 'Kim' | 'Lan';
  registeredAt: string;
  fullName: string;
  course: string | null;
  level: string | null;
  amount: number;
};

async function main() {
  console.log('Bắt đầu seed dữ liệu thực tế Việt Giao...');

  await prisma.auditLog.deleteMany();
  await prisma.kpiTarget.deleteMany();
  await prisma.kpiPeriod.deleteMany();
  await prisma.kpiYear.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.customerAssignment.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.employeeTeamAssignment.deleteMany();
  await prisma.team.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.user.deleteMany();
  await prisma.consultationLevel.deleteMany();
  await prisma.courseCatalog.deleteMany();
  await prisma.setting.deleteMany();
  await prisma.rolePermission.deleteMany();

  const [adminHash, managerHash, staffHash] = await Promise.all([
    bcrypt.hash('Admin@123', 10),
    bcrypt.hash('Manager@123', 10),
    bcrypt.hash('Staff@123', 10),
  ]);

  const admin = await prisma.user.create({
    data: {
      email: 'admin@tuyensinh.vn',
      fullName: 'Quản trị viên',
      passwordHash: adminHash,
      role: 'ADMIN',
      canConfigureKpi: true,
    },
  });
  const managerUser = await prisma.user.create({
    data: {
      email: 'truongphong@tuyensinh.vn',
      fullName: 'Trưởng phòng Tuyển sinh',
      passwordHash: managerHash,
      role: 'MANAGER',
      canConfigureKpi: true,
    },
  });

  const team = await prisma.team.create({
    data: {
      code: 'TUVAN',
      name: 'Nhóm tư vấn Việt Giao',
      description: 'Uyên, Kim và Lan',
    },
  });

  const managerEmployee = await prisma.employee.create({
    data: {
      code: 'TP001',
      fullName: 'Trưởng phòng Tuyển sinh',
      email: 'truongphong@tuyensinh.vn',
      position: 'Trưởng phòng tuyển sinh',
      startDate: date('2026-01-01'),
      status: 'ACTIVE',
      userId: managerUser.id,
    },
  });
  await prisma.employeeTeamAssignment.create({
    data: { employeeId: managerEmployee.id, teamId: team.id },
  });

  const employeeSpecs = [
    { code: 'UYEN', name: 'Uyên', email: 'uyen@vietgiao.vn' },
    { code: 'KIM', name: 'Kim', email: 'kim@vietgiao.vn' },
    { code: 'LAN', name: 'Lan', email: 'lan@vietgiao.vn' },
  ];

  const employees: Record<string, Awaited<ReturnType<typeof prisma.employee.create>>> = {};
  for (const spec of employeeSpecs) {
    const user = await prisma.user.create({
      data: {
        email: spec.email,
        fullName: spec.name,
        passwordHash: staffHash,
        role: 'STAFF',
      },
    });
    employees[spec.name] = await prisma.employee.create({
      data: {
        code: spec.code,
        fullName: spec.name,
        email: spec.email,
        position: 'Tư vấn viên',
        startDate: date('2026-01-01'),
        status: 'ACTIVE',
        userId: user.id,
      },
    });
    await prisma.employeeTeamAssignment.create({
      data: { employeeId: employees[spec.name].id, teamId: team.id },
    });
  }

  const levels = [
    { code: 'A', name: 'Làm quen', description: 'Đã tiếp nhận thông tin ban đầu', color: '#3b82f6', sortOrder: 1 },
    { code: 'B', name: 'Tương tác hằng ngày', description: 'Có trao đổi thường xuyên', color: '#06b6d4', sortOrder: 2 },
    { code: 'C', name: 'Tư vấn sâu', description: 'Đã tư vấn chi tiết ngành nghề, học phí', color: '#8b5cf6', sortOrder: 3 },
    { code: 'D', name: 'Mời học thử', description: 'Đã mời tham gia lớp học thử', color: '#f59e0b', sortOrder: 4 },
    { code: 'E', name: 'Tạm ứng / Đóng tiền', description: 'Đã đóng tiền hoặc tạm ứng', color: '#10b981', sortOrder: 5 },
    { code: 'F', name: 'Chuyển ca', description: 'Chuyển ca hoặc không tiếp tục', color: '#ef4444', sortOrder: 6 },
  ];
  await prisma.consultationLevel.createMany({ data: levels });
  await prisma.courseCatalog.createMany({
    data: COURSE_CATALOG.map((course, index) => ({ ...course, sortOrder: index + 1 })),
  });
  const levelRecords = await prisma.consultationLevel.findMany();
  const levelId = (code: string) => levelRecords.find((level) => level.code === code)?.id;

  await prisma.setting.createMany({
    data: [
      { key: 'revenueDateMode', value: 'PAYMENT_DATE', description: 'Cách xác định ngày tính doanh thu' },
      { key: 'educationTypes', value: ['Trung cấp', 'Sơ cấp/Ngắn hạn', 'Khác'] as never },
      { key: 'duplicateCheckMode', value: 'warn', description: 'Chế độ phát hiện trùng khách hàng' },
      { key: 'organizationName', value: 'Việt Giao' },
    ],
  });

  const permissions: Record<'ADMIN' | 'MANAGER' | 'STAFF', string[]> = {
    ADMIN: ['user.manage', 'employee.manage', 'team.manage', 'customer.read', 'customer.write', 'customer.delete', 'payment.read', 'payment.write', 'kpi.config', 'kpi.unlock', 'report.export', 'settings.manage', 'audit.read'],
    MANAGER: ['employee.manage', 'team.manage', 'customer.read', 'customer.write', 'payment.read', 'payment.write', 'kpi.config', 'report.export'],
    STAFF: ['customer.read', 'customer.write', 'payment.read', 'payment.write', 'report.export'],
  };
  await prisma.rolePermission.createMany({
    data: (Object.entries(permissions) as [keyof typeof permissions, string[]][]).flatMap(([role, list]) =>
      list.map((permission) => ({ role, permission })),
    ),
  });

  const kpiYear = await prisma.kpiYear.create({
    data: {
      name: 'KPI tuyển sinh 2026',
      year: 2026,
      totalTarget: 403_228_893,
      note: 'Dữ liệu thật từ báo cáo theo dõi nhân viên Việt Giao',
      createdById: admin.id,
    },
  });

  const monthPeriods = [
    { name: 'KPI tháng 10/2026', from: '2026-10-01', to: '2026-10-31', target: 403_228_893 },
    { name: 'Tháng 11/2026', from: '2026-11-01', to: '2026-11-30', target: 0 },
    { name: 'Tháng 12/2026', from: '2026-12-01', to: '2026-12-31', target: 0 },
  ];

  for (const period of monthPeriods) {
    const createdPeriod = await prisma.kpiPeriod.create({
      data: {
        kpiYearId: kpiYear.id,
        name: period.name,
        startDate: date(period.from),
        endDate: date(period.to),
        targetAmount: period.target,
        status: period.target > 0 ? 'OPEN' : 'OPEN',
        note: period.target > 0 ? 'Chỉ tiêu theo báo cáo Việt Giao tháng 10/2026' : 'Chưa cấu hình chỉ tiêu',
        createdById: admin.id,
      },
    });
    if (period.target > 0) {
      await prisma.kpiTarget.create({
        data: {
          periodId: createdPeriod.id,
          teamId: team.id,
          amount: period.target,
        },
      });
    }
  }

  for (const [index, item] of (seedData as SeedCustomer[]).entries()) {
    const employee = employees[item.employee];
    const educationType = item.course?.startsWith('TC –') || item.course?.startsWith('TC -')
      ? 'Trung cấp'
      : item.course
        ? 'Sơ cấp/Ngắn hạn'
        : 'Khác';
    const status = item.level === 'E' ? 'CONVERTED' : item.level === 'F' ? 'LOST' : 'ACTIVE';

    const customer = await prisma.customer.create({
      data: {
        code: `VG2026${String(index + 1).padStart(4, '0')}`,
        registeredAt: date(item.registeredAt),
        employeeId: employee.id,
        fullName: item.fullName,
        phone: `09${String(90000000 + index).padStart(8, '0')}`,
        source: 'Dữ liệu báo cáo',
        course: item.course,
        educationType,
        consultationLevelId: levelId(item.level ?? '') ?? null,
        revenueDate: date(item.registeredAt),
        status,
        createdById: admin.id,
        updatedById: admin.id,
      },
    });

    if (item.amount > 0) {
      await prisma.payment.create({
        data: {
          customerId: customer.id,
          employeeId: employee.id,
          amount: item.amount,
          paidAt: paidAt(item.registeredAt),
          revenueDate: date(item.registeredAt),
          method: 'Theo báo cáo',
          note: 'Dữ liệu từ file Theo_doi_bao_cao_nhan_vien_Viet_Giao.xlsx',
          createdById: admin.id,
          updatedById: admin.id,
        },
      });
    }
  }

  console.log(`Seed hoàn tất: ${(seedData as SeedCustomer[]).length} khách hàng.`);
  console.log('Tài khoản:');
  console.log('  admin@tuyensinh.vn / Admin@123');
  console.log('  truongphong@tuyensinh.vn / Manager@123');
  console.log('  uyen@vietgiao.vn / Staff@123');
  console.log('  kim@vietgiao.vn / Staff@123');
  console.log('  lan@vietgiao.vn / Staff@123');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
