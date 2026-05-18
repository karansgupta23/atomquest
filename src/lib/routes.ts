/** Canonical App Router paths — use these for all in-app navigation. */
export const ROUTES = {
  home: '/',
  login: '/login',
  signup: '/signup',
  dashboard: '/dashboard',
  goals: '/dashboard/goals',
  goalsNew: '/dashboard/goals/new',
  goalDetail: (goalId: string) => `/dashboard/goals/${goalId}`,
  progress: '/dashboard/progress',
  manager: '/manager',
  managerCheckins: '/manager/checkins',
  admin: '/admin',
} as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES] | string;

export function getDefaultRouteForRole(role?: string | null): string {
  if (role === 'ADMIN') {
    return ROUTES.admin;
  }

  if (role === 'MANAGER') {
    return ROUTES.manager;
  }

  return ROUTES.dashboard;
}
