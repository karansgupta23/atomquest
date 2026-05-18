'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';
import { GoalStatus } from '@prisma/client';
import { Goal } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PlusCircle, Target, Activity, AlertCircle, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { ROUTES } from '@/lib/routes';

export default function DashboardPage() {
  const { data: goals, isLoading, error } = useQuery({
    queryKey: ['my-goals'],
    queryFn: () => api.get<Goal[]>('/goals/my'),
  });

  if (isLoading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-md bg-destructive/10 p-4 border border-destructive/20 text-destructive flex items-center">
        <AlertCircle className="h-5 w-5 mr-2" />
        Failed to load goals. Please try again.
      </div>
    );
  }

  const activeGoals = goals?.filter((g) => g.status === GoalStatus.ACTIVE) || [];
  const pendingGoals =
    goals?.filter((g) => g.status === GoalStatus.PENDING_APPROVAL) || [];
  const totalWeightage = goals?.reduce((sum, g) => sum + g.weightage, 0) || 0;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>
          <p className="text-muted-foreground mt-1">
            Overview of your goals, approvals, and cycle weightage at a glance.
          </p>
        </div>
        <Link href={ROUTES.goalsNew}>
          <Button className="gap-2 shadow-lg shadow-primary/20">
            <PlusCircle className="h-4 w-4" />
            New Goal
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Goals</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeGoals.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Currently in progress</p>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Approval</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pendingGoals.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Awaiting manager review</p>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Weightage</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalWeightage}%</div>
            <p className="text-xs text-muted-foreground mt-1">Out of 100% allowed</p>
            {totalWeightage > 100 && (
              <p className="text-xs text-destructive mt-1 font-medium">
                Weightage exceeds 100%!
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm">
        <CardHeader>
          <CardTitle>Your goals</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            You have {goals?.length ?? 0} goal{(goals?.length ?? 0) === 1 ? '' : 's'} this
            cycle. Open My Goals to view the full directory, statuses, and details.
          </p>
          <Link href={ROUTES.goals}>
            <Button variant="outline">View all goals</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
