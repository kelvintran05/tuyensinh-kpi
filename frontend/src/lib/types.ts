export type Role = 'ADMIN' | 'MANAGER' | 'STAFF';
export type EmployeeStatus = 'ACTIVE' | 'INACTIVE';
export type CustomerStatus = 'ACTIVE' | 'CONVERTED' | 'LOST';
export type PaymentStatus = 'VALID' | 'VOID';
export type PeriodStatus = 'OPEN' | 'CLOSED';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  canConfigureKpi: boolean;
  employeeId: string | null;
}

export interface TeamRef {
  id: string;
  code: string;
  name: string;
}

export interface Employee {
  id: string;
  code: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  position: string | null;
  startDate: string | null;
  endDate: string | null;
  status: EmployeeStatus;
  user: {
    id: string;
    email: string;
    role: Role;
    canConfigureKpi: boolean;
    isActive: boolean;
  } | null;
  teamAssignments: { id: string; team: TeamRef }[];
  createdAt: string;
}

export interface EmployeeOption {
  id: string;
  code: string;
  fullName: string;
  status: EmployeeStatus;
  teamAssignments: { teamId: string }[];
}

export interface Team {
  id: string;
  code: string;
  name: string;
  description: string | null;
  members: { id: string; employee: { id: string; code: string; fullName: string; status: EmployeeStatus } }[];
  _count?: { members: number };
}

export interface ConsultationLevel {
  id: string;
  code: string;
  name: string;
  description: string | null;
  color: string;
  sortOrder: number;
  isActive: boolean;
  _count?: { customers: number };
}

export interface Customer {
  id: string;
  code: string;
  registeredAt: string;
  employeeId: string;
  employee: { id: string; code: string; fullName: string };
  fullName: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  identityNumber: string | null;
  source: string | null;
  course: string | null;
  educationType: string | null;
  consultationLevelId: string | null;
  consultationLevel: ConsultationLevel | null;
  revenueDate: string | null;
  status: CustomerStatus;
  notes: string | null;
  totalCollected?: number;
  paymentCount?: number;
  payments?: Payment[];
  assignments?: CustomerAssignment[];
  createdBy?: { id: string; fullName: string } | null;
  updatedBy?: { id: string; fullName: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerAssignment {
  id: string;
  fromEmployee: { id: string; fullName: string } | null;
  toEmployee: { id: string; fullName: string } | null;
  note: string | null;
  createdAt: string;
}

export interface Payment {
  id: string;
  customerId: string;
  customer?: {
    id: string;
    code: string;
    fullName: string;
    phone: string | null;
    employeeId: string;
    consultationLevel?: ConsultationLevel | null;
  };
  employeeId: string;
  employee?: { id: string; code: string; fullName: string };
  amount: string | number;
  paidAt: string;
  revenueDate: string | null;
  method: string | null;
  note: string | null;
  status: PaymentStatus;
  createdBy?: { id: string; fullName: string } | null;
  updatedBy?: { id: string; fullName: string } | null;
  createdAt: string;
}

export interface KpiTarget {
  id: string;
  periodId: string;
  employeeId: string | null;
  teamId: string | null;
  amount: string | number;
  employee?: { id: string; code: string; fullName: string; status: EmployeeStatus } | null;
  team?: TeamRef | null;
}

export interface KpiPeriod {
  id: string;
  kpiYearId: string;
  kpiYear: { id: string; name: string; year: number; totalTarget: string | number };
  name: string;
  startDate: string;
  endDate: string;
  targetAmount: string | number;
  status: PeriodStatus;
  note: string | null;
  lockedAt: string | null;
  targets: KpiTarget[];
  _count?: { targets: number };
  createdAt: string;
  updatedAt: string;
}

export interface KpiYear {
  id: string;
  name: string;
  year: number;
  totalTarget: string | number;
  note: string | null;
  periods: KpiPeriod[];
}

export interface DashboardFilters {
  year: number;
  periodId: string | null;
  from: string;
  to: string;
  rangeLabel: string;
  employeeId: string | null;
  teamId: string | null;
  educationType: string | null;
  course: string | null;
  levelId: string | null;
}

export interface DashboardSummary {
  filters: DashboardFilters;
  revenueDateMode: 'PAYMENT_DATE' | 'CUSTOMER_DATE';
  totals: { revenue: number; paymentCount: number; customerCount: number };
  kpi: {
    amount: number;
    assigned: boolean;
    completionPercent: number;
    remaining: number;
    exceeded: number;
  };
  byEmployee: {
    employeeId: string;
    employeeCode: string;
    employeeName: string;
    customerCount: number;
    revenue: number;
    kpiAmount: number;
    kpiAssigned: boolean;
    completionPercent: number;
    contributionPercent: number;
  }[];
  byLevel: {
    levelId: string;
    code: string;
    name: string;
    color: string;
    customerCount: number;
    revenue: number;
  }[];
  series: { key: string; label: string; revenue: number }[];
  byPeriod: {
    periodId: string;
    name: string;
    startDate: string;
    endDate: string;
    status: PeriodStatus;
    revenue: number;
    kpiAmount: number;
    kpiAssigned: boolean;
    completionPercent: number;
    remaining: number;
    exceeded: number;
  }[];
  yearCumulative: { month: string; label: string; revenue: number; cumulative: number }[];
  generatedAt?: string;
}

export interface SourceDataSummary {
  sources: {
    source: string;
    customerCount: number;
    convertedCount: number;
    revenue: number;
  }[];
  totals: { customerCount: number; sourceCount: number; revenue: number };
  customers: (Customer & { totalCollected: number })[];
}

export interface Paginated<T> {
  data: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface ReportOptions {
  courses: string[];
  levels: ConsultationLevel[];
  years: { year: number; name: string }[];
  educationTypes: string[];
}

export interface AnalyticsFilters {
  year: number;
  mode: 'year' | 'period' | 'custom';
  periodId?: string;
  from?: string;
  to?: string;
  employeeId?: string;
  teamId?: string;
  educationType?: string;
  course?: string;
}

export interface CustomerDetails {
  id: string;
  range: { from: string; to: string; label: string };
  kind: 'customers' | 'payments';
  data:
    | {
        id: string;
        code: string;
        fullName: string;
        phone: string | null;
        employeeName: string;
        levelCode: string | null;
        levelName: string | null;
        levelColor: string | null;
        course: string | null;
        educationType: string | null;
        registeredAt: string;
        status: string;
        revenue: number;
        paymentCount: number;
      }[]
    | {
        id: string;
        customerCode: string;
        customerName: string;
        employeeName: string;
        amount: number;
        paidAt: string;
        attributionDate: string;
        method: string | null;
        note: string | null;
      }[];
}

export interface AuditLog {
  id: string;
  entity: string;
  entityId: string | null;
  action: string;
  actorName: string | null;
  before: unknown;
  after: unknown;
  createdAt: string;
}
