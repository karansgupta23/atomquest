import { GoalStatus } from '@prisma/client';

const GOAL_STATUS_BADGE_CLASSES: Record<GoalStatus, string> = {
  [GoalStatus.DRAFT]: 'bg-slate-500/10 text-slate-500 border-slate-500/20',
  [GoalStatus.PENDING_APPROVAL]: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
  [GoalStatus.ACTIVE]: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  [GoalStatus.COMPLETED]: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  [GoalStatus.CANCELLED]: 'bg-red-500/10 text-red-500 border-red-500/20',
};

const GOAL_STATUS_LABELS: Record<GoalStatus, string> = {
  [GoalStatus.DRAFT]: 'Draft',
  [GoalStatus.PENDING_APPROVAL]: 'Pending',
  [GoalStatus.ACTIVE]: 'Active',
  [GoalStatus.COMPLETED]: 'Completed',
  [GoalStatus.CANCELLED]: 'Rejected',
};

/** Normalize API values (e.g. REJECTED alias) to Prisma GoalStatus. */
export function normalizeGoalStatus(status: string): GoalStatus {
  if (status === 'REJECTED') return GoalStatus.CANCELLED;
  return status as GoalStatus;
}

export function getGoalStatusBadgeClass(status: GoalStatus | string): string {
  const normalized = normalizeGoalStatus(status);
  return (
    GOAL_STATUS_BADGE_CLASSES[normalized] ??
    'bg-slate-500/10 text-slate-500 border-slate-500/20'
  );
}

export function formatGoalStatus(status: GoalStatus | string): string {
  const normalized = normalizeGoalStatus(status);
  return GOAL_STATUS_LABELS[normalized] ?? normalized.replace(/_/g, ' ');
}

export function canSubmitGoalForApproval(status: GoalStatus): boolean {
  return status === GoalStatus.DRAFT;
}
