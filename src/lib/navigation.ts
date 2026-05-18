import { LayoutDashboard, Target, Activity, Settings, CheckSquare, ClipboardCheck, LucideIcon } from 'lucide-react';
import { ROUTES } from '@/lib/routes';
import { Role } from '@/types';

export interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
}

const EMPLOYEE_NAV: NavItem[] = [
  { name: 'Dashboard', href: ROUTES.dashboard, icon: LayoutDashboard },
  { name: 'My Goals', href: ROUTES.goals, icon: Target },
  { name: 'Progress', href: ROUTES.progress, icon: Activity },
];

const MANAGER_NAV_ITEM: NavItem = {
  name: 'Team Approvals',
  href: ROUTES.manager,
  icon: CheckSquare,
};

const MANAGER_CHECKINS_NAV_ITEM: NavItem = {
  name: 'Check-ins',
  href: ROUTES.managerCheckins,
  icon: ClipboardCheck,
};

const ADMIN_NAV_ITEM: NavItem = {
  name: 'Dashboard',
  href: ROUTES.admin,
  icon: LayoutDashboard,
};

const ADMIN_SETTINGS_NAV_ITEM: NavItem = {
  name: 'System Settings',
  href: `${ROUTES.admin}#system-settings`,
  icon: Settings,
};

export function getNavItems(role?: Role | string | null): NavItem[] {
  if (role === 'ADMIN') {
    return [ADMIN_NAV_ITEM, ADMIN_SETTINGS_NAV_ITEM];
  }

  if (role === 'MANAGER') {
    return [...EMPLOYEE_NAV, MANAGER_NAV_ITEM, MANAGER_CHECKINS_NAV_ITEM];
  }

  return EMPLOYEE_NAV;
}

/** Active state: dashboard/admin overview are exact-only; nested routes match their prefix. */
export function isNavItemActive(pathname: string, href: string): boolean {
  if (href.includes('#')) {
    return false;
  }

  const hrefPathname = href.split('#')[0] ?? href;

  if (hrefPathname === ROUTES.dashboard || hrefPathname === ROUTES.admin) {
    return pathname === hrefPathname;
  }

  return pathname === hrefPathname || pathname.startsWith(`${hrefPathname}/`);
}
