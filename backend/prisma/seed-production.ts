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
  await prisma.courseCatalog.createMany({
    data: COURSE_CATALOG.map((course, index) => ({ ...course, sortOrder: index + 1 })),
    skipDuplicates: true,
  });

  const existingCustomerCount = await prisma.customer.count();
  if (existingCustomerCount > 0) {
    console.log(`Production đã có ${existingCustomerCount} khách hàng, bỏ qua seed.`);
    return;
  }

  const [adminHash, managerHash, staffHash] = await Promise.all([
    bcrypt.hash('Admin@123', 10),
    bcrypt.hash('Manager@123', 10),
    bcrypt.hash('Staff@123', 10),
  ]);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@tuyensinh.vn' },
    update: {},
    create: {
      email: 'admin@tuyensinh.vn',
      fullName: 'Quản trị viên',
      passwordHash: adminHash,
      role: 'ADMIN',
      canConfigureKpi: true,
    },
  });
  const managerUser = await prisma.user.upsert({
    where: { email: 'truongphong@tuyensinh.vn' },
    update: {},
    create: {
      email: 'truongphong@tuyensinh.vn',
      fullName: 'Trưởng phòng Tuyển sinh',
      passwordHash: managerHash,
      role: 'MANAGER',
      canConfigureKpi: true,
    },
  });

  const team = await prisma.team.upsert({
    where: { code: 'TUVAN' },
    update: {},
    create: {
      code: 'TUVAN',
      name: 'Nhóm tư vấn Việt Giao',
      description: 'Uyên, Kim và Lan',
    },
  });

  const managerEmployee = await prisma.employee.upsert({
    where: { code: 'TP001' },
    update: {},
    create: {
      code: 'TP001',
      fullName: 'Trưởng phòng Tuyển sinh',
      email: 'truongphong@tuyensinh.vn',
      position: 'Trưởng phòng tuyển sinh',
      startDate: date('2026-01-01'),
      status: 'ACTIVE',
      userId: managerUser.id,
    },
  });
  await prisma.employeeTeamAssignment.upsert({
    where: { id: 'production-manager-team' },
    update: {},
    create: { id: 'production-manager-team', employeeId: managerEmployee.id, teamId: team.id },
  });

  const employeeSpecs = [
    { code: 'UYEN', name: 'Uyên', email: 'uyen@vietgiao.vn' },
    { code: 'KIM', name: 'Kim', email: 'kim@vietgiao.vn' },
    { code: 'LAN', name: 'Lan', email: 'lan@vietgiao.vn' },
  ];
  const employees: Record<string, string> = {};
  for (const spec of employeeSpecs) {
    const user = await prisma.user.upsert({
      where: { email: spec.email },
      update: {},
      create: {
        email: spec.email,
        fullName: spec.name,
        passwordHash: staffHash,
        role: 'STAFF',
      },
    });
    const employee = await prisma.employee.upsert({
      where: { code: spec.code },
      update: {},
      create: {
        code: spec.code,
        fullName: spec.name,
        email: spec.email,
        position: 'Tư vấn viên',
        startDate: date('2026-01-01'),
        status: 'ACTIVE',
        userId: user.id,
      },
    });
    employees[spec.name] = employee.id;
    await prisma.employeeTeamAssignment.createMany({
      data: [{ employeeId: employee.id, teamId: team.id }],
      skipDuplicates: true,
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
  for (const level of levels) {
    await prisma.consultationLevel.upsert({
      where: { code: level.code },
      update: {},
      create: level,
    });
  }
  const levelRecords = await prisma.consultationLevel.findMany();
  const levelId = (code: string) => levelRecords.find((level) => level.code === code)?.id;

  await prisma.setting.upsert({
    where: { key: 'organizationName' },
    update: {},
    create: { key: 'organizationName', value: 'Việt Giao' },
  });

  const kpiYear = await prisma.kpiYear.upsert({
    where: { year: 2026 },
    update: {},
    create: {
      name: 'KPI tuyển sinh 2026',
      year: 2026,
      totalTarget: 403_228_893,
      note: 'Dữ liệu thật từ báo cáo theo dõi nhân viên Việt Giao',
      createdById: admin.id,
    },
  });
  const octoberPeriod = await prisma.kpiPeriod.upsert({
    where: { id: 'production-kpi-thang-10' },
    update: {},
    create: {
      id: 'production-kpi-thang-10',
      kpiYearId: kpiYear.id,
      name: 'KPI tháng 10/2026',
      startDate: date('2026-10-01'),
      endDate: date('2026-10-31'),
      targetAmount: 403_228_893,
      status: 'OPEN',
      createdById: admin.id,
    },
  });
  await prisma.kpiTarget.upsert({
    where: { periodId_teamId: { periodId: octoberPeriod.id, teamId: team.id } },
    update: {},
    create: { periodId: octoberPeriod.id, teamId: team.id, amount: 403_228_893 },
  });

  for (const [index, item] of (seedData as SeedCustomer[]).entries()) {
    const code = `VG2026${String(index + 1).padStart(4, '0')}`;
    const exists = await prisma.customer.findUnique({ where: { code } });
    if (exists) continue;
    const educationType =
      item.course?.startsWith('TC –') || item.course?.startsWith('TC -')
        ? 'Trung cấp'
        : item.course
          ? 'Sơ cấp/Ngắn hạn'
          : 'Khác';
    const status = item.level === 'E' ? 'CONVERTED' : item.level === 'F' ? 'LOST' : 'ACTIVE';
    const customer = await prisma.customer.create({
      data: {
        code,
        registeredAt: date(item.registeredAt),
        employeeId: employees[item.employee],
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
          employeeId: employees[item.employee],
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

  console.log(`Seed production hoàn tất: ${(seedData as SeedCustomer[]).length} khách hàng.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
