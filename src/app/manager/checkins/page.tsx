'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CurrentStatus, Quarter, UomType } from '@prisma/client';
import { ApiError, api } from '@/services/api';
import { Role } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AlertCircle, CheckCircle, Loader2, Lock, MessageSquare } from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '@/store/authStore';

interface ManagerCheckIn {
  id: string;
  quarter: Quarter;
  achievementPercent: number;
  actualAchievement: number;
  currentStatus: CurrentStatus;
  managerComment?: string | null;
  isLocked: boolean;
  reviewedAt?: string | null;
  goal: {
    id: string;
    title: string;
    weightage: number;
    keyResults: {
      id: string;
      title: string;
      targetValue: number;
      unit: string;
      uomType?: UomType;
    }[];
    user: {
      id: string;
      fullName: string;
      email: string;
    };
  };
}

type CommentState = Record<string, string>;

export default function ManagerCheckInsPage() {
  const queryClient = useQueryClient();
  const { user, isLoading: isAuthLoading } = useAuthStore();
  const [comments, setComments] = useState<CommentState>({});
  const isManager = user?.role === Role.MANAGER;

  const { data: checkIns, isLoading, error } = useQuery({
    queryKey: ['manager-checkins'],
    queryFn: () => api.get<ManagerCheckIn[]>('/manager/checkins'),
    enabled: isManager,
  });

  const submittedCount = checkIns?.length ?? 0;
  const lockedCount = checkIns?.filter((checkIn) => checkIn.isLocked).length ?? 0;

  const employeesCount = useMemo(
    () => new Set((checkIns ?? []).map((checkIn) => checkIn.goal.user.id)).size,
    [checkIns]
  );

  const reviewMutation = useMutation({
    mutationFn: ({ progressUpdateId, managerComment }: { progressUpdateId: string; managerComment: string }) =>
      api.post('/manager/checkins', { progressUpdateId, managerComment }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['manager-checkins'] });
      toast.success('Check-in comment saved and locked');
    },
    onError: (reviewError: Error) => {
      toast.error(reviewError.message || 'Failed to save check-in comment');
    },
  });

  const submitReview = (checkIn: ManagerCheckIn) => {
    const managerComment = comments[checkIn.id] ?? checkIn.managerComment ?? '';

    if (!managerComment.trim()) {
      toast.error('Check-in comment is required');
      return;
    }

    reviewMutation.mutate({ progressUpdateId: checkIn.id, managerComment });
  };

  if (isAuthLoading || (isManager && isLoading)) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isManager) {
    return (
      <div className="rounded-xl border border-border/60 bg-muted/50 p-8 text-muted-foreground">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h3 className="font-semibold text-foreground">Manager access required</h3>
            <p className="mt-2 text-sm">
              Team check-ins are available only for manager accounts.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    const isForbidden =
      error instanceof ApiError &&
      (error.code === 403 || String(error.code).toUpperCase() === 'FORBIDDEN');

    return (
      <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-8 text-destructive">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h3 className="font-semibold">
              {isForbidden ? 'No authorized team access' : 'Failed to load team check-ins'}
            </h3>
            <p className="mt-2 text-sm text-destructive/80">
              {isForbidden
                ? 'Your account is not authorized to review these check-ins. Only direct reporting relationships are visible in this workspace.'
                : 'We could not verify your direct-report check-ins right now. Please refresh or contact an administrator if the issue continues.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Quarterly Check-ins</h2>
        <p className="text-muted-foreground mt-1">
          Review planned target versus actual achievement and document the discussion.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Submitted Logs</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{submittedCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Quarterly goal entries</p>
          </CardContent>
        </Card>
        <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Team Members</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{employeesCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Employees with submissions</p>
          </CardContent>
        </Card>
        <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Locked Reviews</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">{lockedCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Manager-reviewed logs</p>
          </CardContent>
        </Card>
      </div>

      {submittedCount === 0 ? (
        <div className="rounded-xl border border-border/50 bg-card shadow-sm p-12 text-center">
          <CheckCircle className="mx-auto h-12 w-12 text-emerald-500/50" />
          <h3 className="mt-4 text-lg font-medium">No direct-report check-ins found</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            This workspace only shows employees who report directly to you. If you expected to see a team here,
            ask an administrator to confirm your reporting lines; otherwise, submitted quarterly check-ins will
            appear here as soon as your direct reports send them.
          </p>
        </div>
      ) : (
        <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm overflow-hidden">
          <CardHeader className="border-b border-border/50">
            <CardTitle>Team Progress Logs</CardTitle>
            <CardDescription>Manager comments are required before a quarter is locked.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="px-6 font-medium uppercase text-xs">Employee</TableHead>
                  <TableHead className="px-6 font-medium uppercase text-xs">Goal</TableHead>
                  <TableHead className="px-6 font-medium uppercase text-xs">Target vs Actual</TableHead>
                  <TableHead className="px-6 font-medium uppercase text-xs">Status</TableHead>
                  <TableHead className="px-6 font-medium uppercase text-xs">Check-in Comment</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {checkIns?.map((checkIn) => {
                  const metric = checkIn.goal.keyResults[0];
                  const managerComment = comments[checkIn.id] ?? checkIn.managerComment ?? '';

                  return (
                    <TableRow key={checkIn.id} className="align-top">
                      <TableCell className="px-6">
                        <p className="font-medium">{checkIn.goal.user.fullName}</p>
                        <p className="text-xs text-muted-foreground">{checkIn.goal.user.email}</p>
                        <p className="mt-2 text-xs text-muted-foreground">{checkIn.quarter}</p>
                      </TableCell>
                      <TableCell className="px-6 min-w-56">
                        <p className="font-medium">{checkIn.goal.title}</p>
                        <p className="text-xs text-muted-foreground">{checkIn.goal.weightage}% weightage</p>
                      </TableCell>
                      <TableCell className="px-6">
                        <p className="text-sm">
                          Planned: <span className="font-medium">{metric?.targetValue ?? 100} {metric?.unit ?? '%'}</span>
                        </p>
                        <p className="text-sm">
                          Actual: <span className="font-medium">{checkIn.actualAchievement}</span>
                        </p>
                        <p className="mt-1 text-xs text-primary">
                          Score: {checkIn.achievementPercent}%
                        </p>
                      </TableCell>
                      <TableCell className="px-6">
                        <span className="rounded-full border border-border/60 bg-muted/30 px-2 py-1 text-xs font-medium">
                          {checkIn.currentStatus.replace('_', ' ')}
                        </span>
                        {checkIn.isLocked ? (
                          <div className="mt-2 inline-flex items-center gap-1 text-xs text-emerald-600">
                            <Lock className="h-3 w-3" />
                            Locked
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell className="px-6 min-w-80">
                        <div className="space-y-3">
                          <textarea
                            value={managerComment}
                            onChange={(event) =>
                              setComments((current) => ({
                                ...current,
                                [checkIn.id]: event.target.value,
                              }))
                            }
                            disabled={checkIn.isLocked}
                            placeholder="Document discussion, blockers, and next steps"
                            required
                            rows={3}
                            className="min-h-20 w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 dark:bg-input/30 dark:disabled:bg-input/80"
                          />
                          <Button
                            size="sm"
                            className="gap-2"
                            onClick={() => submitReview(checkIn)}
                            disabled={checkIn.isLocked || reviewMutation.isPending}
                          >
                            {reviewMutation.isPending ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <MessageSquare className="h-4 w-4" />
                            )}
                            Save & Lock Quarter
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
