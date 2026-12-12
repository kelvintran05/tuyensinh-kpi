import { Role } from '@prisma/client';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  canConfigureKpi: boolean;
  employeeId: string | null;
}

export interface Paginated<T> {
  data: T[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface DateRange {
  from: string;
  to: string;
  label: string;
  year: number;
  periodId?: string;
}
