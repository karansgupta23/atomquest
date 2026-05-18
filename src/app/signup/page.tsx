'use client';

import { useTransition } from 'react';
import { signup } from './actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import Link from 'next/link';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

export default function SignupPage() {
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await signup(formData);
      if (result?.error) {
        toast.error(result.error);
      }
    });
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
            <h2 className="mt-6 text-3xl font-extrabold tracking-tight">Create your account</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Join AtomQuest to align your team's goals today.
            </p>
          </div>

          <Card className="border-border/50 shadow-xl backdrop-blur-sm bg-card/95">
            <form onSubmit={handleSubmit}>
              <CardContent className="space-y-4 pt-6">
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input 
                    id="fullName" 
                    name="fullName" 
                    type="text" 
                    placeholder="John Doe" 
                    required 
                    className="bg-background/50 focus-visible:ring-primary"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Work Email</Label>
                  <Input 
                    id="email" 
                    name="email" 
                    type="email" 
                    placeholder="m@company.com" 
                    required 
                    className="bg-background/50 focus-visible:ring-primary"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input 
                    id="password" 
                    name="password" 
                    type="password" 
                    required 
                    className="bg-background/50 focus-visible:ring-primary"
                  />
                </div>
              </CardContent>
              <CardFooter className="flex flex-col space-y-4 pb-6">
                <Button className="w-full relative overflow-hidden group" type="submit" disabled={isPending}>
                  {isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  <span className="relative z-10">Sign up</span>
                  <div className="absolute inset-0 h-full w-full bg-primary-foreground/10 group-hover:bg-transparent transition-colors"></div>
                </Button>
                <div className="text-sm text-center text-muted-foreground">
                  Already have an account? <Link href="/login" className="font-semibold text-primary hover:underline">Sign in</Link>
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
          {/* Abstract pattern */}
          <div className="absolute -top-[10%] -left-[10%] w-[50vw] h-[50vw] rounded-full bg-primary/10 blur-[100px]"></div>
          <div className="absolute bottom-[10%] -right-[10%] w-[40vw] h-[40vw] rounded-full bg-blue-600/10 blur-[80px]"></div>
          
          <div className="relative z-20 h-full flex flex-col items-center justify-center p-12 text-center text-white">
            <h1 className="text-4xl font-bold tracking-tight mb-4">Focus on What Matters</h1>
            <p className="text-lg text-slate-300 max-w-lg">
              Set transparent goals, gather constant feedback, and create a culture of achievement and accountability.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
