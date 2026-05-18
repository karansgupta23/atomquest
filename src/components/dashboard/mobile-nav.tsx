'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { getNavItems, isNavItemActive } from '@/lib/navigation';
import { useAuthStore } from '@/store/authStore';

/** Horizontal nav for viewports where the sidebar is hidden. */
export function MobileNav() {
  const pathname = usePathname();
  const { user } = useAuthStore();
  const navigation = getNavItems(user?.role);

  return (
    <nav
      aria-label="Main navigation"
      className="lg:hidden border-b border-border/40 bg-background/95 px-2 py-2 flex gap-1 overflow-x-auto shrink-0"
    >
      {navigation.map((item) => {
        const isActive = isNavItemActive(pathname, item.href);
        return (
          <Link
            key={item.name}
            href={item.href}
            className={cn(
              'whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
              isActive
                ? 'bg-primary/10 text-primary'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            {item.name}
          </Link>
        );
      })}
    </nav>
  );
}
