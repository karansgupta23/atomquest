'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import Link from 'next/link';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { ApiResponse, User } from '@/types';
import { getDefaultRouteForRole } from '@/lib/routes';
import { useAuthStore } from '@/store/authStore';

function clearStaleClientAuthState() {
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch {
    // Storage can be unavailable in hardened browser contexts.
  }

  document.cookie.split(';').forEach((cookie) => {
    const name = cookie.split('=')[0]?.trim();
    if (!name) return;

    document.cookie = `${name}=; Max-Age=0; path=/`;
    document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax`;
  });
}

export default function LoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setUser, setLoading, logout } = useAuthStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const email = String(formData.get('email') ?? '');
    const password = String(formData.get('password') ?? '');

    setIsSubmitting(true);
    setErrorMessage(null);
    logout();
    setLoading(true);
    queryClient.clear();
    clearStaleClientAuthState();

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const result = (await response.json().catch(() => null)) as ApiResponse<User> | null;

      if (!response.ok || !result?.success || !result.data) {
        throw new Error(result?.error ?? `Login failed with status ${response.status}`);
      }

      setUser(result.data);
      router.replace(getDefaultRouteForRole(result.data.role));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to sign in. Please try again.';
      setUser(null);
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen relative overflow-hidden bg-background">
      {/* Background gradients */}
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/20 via-background to-background"></div>
      
      <div className="flex-1 flex flex-col justify-center py-12 px-4 sm:px-6 lg:flex-none lg:px-20 xl:px-24 relative z-10 w-full max-w-lg mx-auto lg:mx-0">
        <div className="mx-auto w-full max-w-sm lg:w-96">
          <div className="mb-8">
            <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center shadow-lg shadow-primary/25">
              <svg className="w-6 h-6 text-primary-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
            </div>
            <h2 className="mt-6 text-3xl font-extrabold tracking-tight">Sign in to AtomQuest</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Manage your goals and track performance.
            </p>
          </div>

          <Card className="border-border/50 shadow-xl backdrop-blur-sm bg-card/95">
            <form onSubmit={handleSubmit} suppressHydrationWarning={true}>
              <CardContent className="space-y-4 pt-6">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input 
                    id="email" 
                    name="email" 
                    type="email" 
                    autoComplete="email"
                    placeholder="m@example.com" 
                    required 
                    suppressHydrationWarning={true}
                    className="bg-background/50 focus-visible:ring-primary"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    <span
                      className="text-sm font-medium text-muted-foreground cursor-not-allowed"
                      title="Password reset is not available yet"
                    >
                      Forgot password?
                    </span>
                  </div>
                  <Input 
                    id="password" 
                    name="password" 
                    type="password" 
                    autoComplete="current-password"
                    required 
                    suppressHydrationWarning={true}
                    className="bg-background/50 focus-visible:ring-primary"
                  />
                </div>
                {errorMessage ? (
                  <div className="rounded-md border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {errorMessage}
                  </div>
                ) : null}
              </CardContent>
              <CardFooter className="flex flex-col space-y-4 pb-6">
                <Button
                  className="w-full relative overflow-hidden group"
                  type="submit"
                  disabled={isSubmitting}
                  suppressHydrationWarning={true}
                >
                  {isSubmitting ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  <span className="relative z-10">Sign in</span>
                  <div className="absolute inset-0 h-full w-full bg-primary-foreground/10 group-hover:bg-transparent transition-colors"></div>
                </Button>
                <div className="text-sm text-center text-muted-foreground">
                  Don&apos;t have an account? <Link href="/signup" className="font-semibold text-primary hover:underline">Sign up</Link>
                </div>
              </CardFooter>
            </form>
          </Card>
        </div>
      </div>
      
      {/* Split screen image container */}
      <div className="hidden lg:block relative w-full flex-1">
        <div className="absolute inset-0 h-full w-full bg-slate-900 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900 to-transparent z-10"></div>
          {/* Abstract pattern to simulate enterprise SaaS aesthetic */}
          <div className="absolute -top-[10%] -right-[10%] w-[50vw] h-[50vw] rounded-full bg-primary/10 blur-[100px]"></div>
          <div className="absolute bottom-[10%] -left-[10%] w-[40vw] h-[40vw] rounded-full bg-blue-600/10 blur-[80px]"></div>
          
          <div className="relative z-20 h-full flex flex-col items-center justify-center p-12 text-center text-white">
            <h1 className="text-4xl font-bold tracking-tight mb-4">Enterprise OKR Tracking</h1>
            <p className="text-lg text-slate-300 max-w-lg">
              Align your teams, set ambitious goals, and track progress seamlessly across your entire organization.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
