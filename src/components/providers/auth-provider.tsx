'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/store/authStore';
import { api } from '@/services/api';
import { User } from '@/types';
import { usePathname, useRouter } from 'next/navigation';
import { getDefaultRouteForRole, ROUTES } from '@/lib/routes';

const PUBLIC_ROUTES: string[] = [ROUTES.login, ROUTES.signup];

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setUser, setLoading, user, isLoading } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    async function initAuth() {
      try {
        const userData = await api.get<User>('/auth/me');
        setUser(userData);
      } catch (error) {
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    initAuth();
  }, [setUser, setLoading]);

  useEffect(() => {
    if (!isLoading) {
      if (!user && !PUBLIC_ROUTES.includes(pathname)) {
        router.push(ROUTES.login);
      } else if (user && PUBLIC_ROUTES.includes(pathname)) {
        router.push(getDefaultRouteForRole(user.role));
      }
    }
  }, [user, isLoading, pathname, router]);

  return <>{children}</>;
}
