'use client';

import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { LogOut, Bell, User } from 'lucide-react';
import { logout } from '@/app/login/actions';
import { useTransition } from 'react';

export function Topbar() {
  const { user, logout: clearAuth } = useAuthStore();
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    clearAuth();
    startTransition(() => {
      logout();
    });
  };

  return (
    <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center gap-x-4 border-b border-border/40 bg-background/95 backdrop-blur px-4 shadow-sm sm:gap-x-6 sm:px-6 lg:px-8">
      <div className="flex flex-1 gap-x-4 self-stretch lg:gap-x-6">
        <div className="flex flex-1 items-center text-sm font-medium text-muted-foreground">
          Welcome back, {user?.fullName || 'User'}
        </div>
        <div className="flex items-center gap-x-4 lg:gap-x-6">
          <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground">
            <span className="sr-only">View notifications</span>
            <Bell className="h-5 w-5" aria-hidden="true" />
          </Button>

          <div className="hidden lg:block lg:h-6 lg:w-px lg:bg-border/60" aria-hidden="true" />

          <div className="flex items-center gap-x-4">
            <div
              className="flex items-center gap-x-3 bg-muted/50 px-3 py-1.5 rounded-full border border-border/50"
              title={user?.fullName ?? undefined}
            >
              <div className="h-6 w-6 rounded-full bg-primary/20 text-primary flex items-center justify-center shrink-0">
                <User className="h-4 w-4" />
              </div>
              <div className="flex flex-col leading-tight min-w-0">
                <span className="text-sm font-medium text-foreground max-w-[140px] truncate sm:max-w-[200px]">
                  {user?.fullName || 'User'}
                </span>
                <span className="text-xs text-muted-foreground max-w-[140px] truncate sm:max-w-[200px]">
                  {user?.email}
                </span>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              disabled={isPending}
              className="gap-2"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Log out</span>
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
