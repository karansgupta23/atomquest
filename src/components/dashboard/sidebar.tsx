"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Target } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { getNavItems, isNavItemActive } from '@/lib/navigation';
import { getDefaultRouteForRole } from '@/lib/routes';

export function Sidebar() {
  const pathname = usePathname();
  const { user } = useAuthStore();
  const navigation = getNavItems(user?.role);
  const homeHref = getDefaultRouteForRole(user?.role);

  return (
    <div className="flex h-full w-64 flex-col bg-card border-r border-border/40 backdrop-blur-sm">
      <div className="flex h-16 shrink-0 items-center px-6 border-b border-border/40">
        <Link
          href={homeHref}
          className="flex items-center gap-2 text-primary hover:opacity-90 transition-opacity"
        >
          <Target className="h-6 w-6" />
          <span className="font-bold text-lg tracking-tight text-foreground">AtomQuest</span>
        </Link>
      </div>
      <div className="flex flex-1 flex-col overflow-y-auto px-4 py-4">
        <nav className="flex-1 space-y-1" aria-label="Main navigation">
          {navigation.map((item) => {
            const isActive = isNavItemActive(pathname, item.href);
            return (
              <Link
                key={item.name}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  isActive
                    ? 'bg-primary/10 text-primary font-medium'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  'group flex items-center rounded-md px-3 py-2.5 text-sm font-medium transition-colors'
                )}
              >
                <item.icon
                  className={cn(
                    isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground',
                    'mr-3 h-5 w-5 flex-shrink-0 transition-colors'
                  )}
                  aria-hidden="true"
                />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
