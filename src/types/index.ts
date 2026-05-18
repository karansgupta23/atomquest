export { CurrentStatus, GoalStatus, UomType } from '@prisma/client';
import type { CurrentStatus, GoalStatus, UomType } from '@prisma/client';

export enum Role {
  EMPLOYEE = 'EMPLOYEE',
  MANAGER = 'MANAGER',
  ADMIN = 'ADMIN'
}

export enum Quarter {
  Q1 = 'Q1',
  Q2 = 'Q2',
  Q3 = 'Q3',
  Q4 = 'Q4'
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  teamId?: string | null;
  managerId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface KeyResult {
  id: string;
  goalId: string;
  title: string;
  targetValue: number;
  currentValue: number;
  unit: string;
  uomType?: UomType;
}

export interface ProgressUpdate {
  id: string;
  goalId: string;
  quarter: Quarter;
  achievementPercent: number;
  actualAchievement?: number;
  currentStatus?: CurrentStatus;
  managerComment?: string | null;
  isLocked?: boolean;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface Goal {
  id: string;
  title: string;
  description?: string | null;
  weightage: number;
  status: GoalStatus;
  isLocked: boolean;
  actualAchievement?: number;
  currentStatus?: CurrentStatus;
  quarterlyPeriod?: Quarter;
  cycle: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  keyResults?: KeyResult[];
  progressUpdates?: ProgressUpdate[];
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  code?: number;
}
