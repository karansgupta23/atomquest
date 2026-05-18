'use client';

import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { Goal, Role } from '@/types';
import { GoalStatus } from '@prisma/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from 'sonner';
import { Loader2, AlertCircle, CheckCircle, XCircle, Users, Activity, Save } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';

interface PendingGoal extends Goal {
  user: {
    id: string;
    fullName: string;
    email: string;
  };
}

interface EmployeeGoalSheet {
  user: PendingGoal['user'];
  goals: PendingGoal[];
  totalWeightage: number;
}

type GoalEdits = Record<string, {
  weightage?: number;
  keyResults?: Record<string, number>;
}>;

export default function ManagerDashboard() {
  const queryClient = useQueryClient();
  const { user, isLoading: isAuthLoading } = useAuthStore();
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [edits, setEdits] = useState<GoalEdits>({});
  const isManager = user?.role === Role.MANAGER;

  const { data: pendingGoals, isLoading, error } = useQuery({
    queryKey: ['team-approvals'],
    queryFn: () => api.get<PendingGoal[]>('/team/approvals'),
    enabled: isManager,
  });

  const employeeSheets = useMemo<EmployeeGoalSheet[]>(() => {
    const grouped = new Map<string, EmployeeGoalSheet>();

    (pendingGoals ?? []).forEach((goal) => {
      const existing = grouped.get(goal.user.id);
      if (existing) {
        existing.goals.push(goal);
        existing.totalWeightage += goal.weightage;
      } else {
        grouped.set(goal.user.id, {
          user: goal.user,
          goals: [goal],
          totalWeightage: goal.weightage,
        });
      }
    });

    return Array.from(grouped.values()).sort((a, b) =>
      a.user.fullName.localeCompare(b.user.fullName)
    );
  }, [pendingGoals]);

  const selectedSheet =
    employeeSheets.find((sheet) => sheet.user.id === selectedEmployeeId) ?? employeeSheets[0];

  const approveMutation = useMutation({
    mutationFn: ({ goalId, comment }: { goalId: string; comment?: string }) =>
      api.post(`/goals/approve/${goalId}`, { managerComment: comment }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team-approvals'] });
      toast.success('Goal approved and locked');
    },
    onError: (approvalError: Error) => {
      toast.error(approvalError.message || 'Failed to approve goal');
    }
  });

  const rejectMutation = useMutation({
    mutationFn: ({ goalId, comment }: { goalId: string; comment?: string }) =>
      api.post(`/goals/reject/${goalId}`, { managerComment: comment }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team-approvals'] });
      toast.success('Goal returned for rework');
    },
    onError: (rejectError: Error) => {
      toast.error(rejectError.message || 'Failed to return goal');
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ goal }: { goal: PendingGoal }) => {
      const goalEdit = edits[goal.id] ?? {};
      return api.patch(`/goals/${goal.id}`, {
        weightage: goalEdit.weightage ?? goal.weightage,
        keyResults: (goal.keyResults ?? []).map((kr) => ({
          id: kr.id,
          targetValue: goalEdit.keyResults?.[kr.id] ?? kr.targetValue,
        })),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team-approvals'] });
      toast.success('Goal sheet changes saved');
    },
    onError: (updateError: Error) => {
      toast.error(updateError.message || 'Failed to save changes');
    },
  });

  const setGoalWeightage = (goalId: string, weightage: number) => {
    setEdits((current) => ({
      ...current,
      [goalId]: { ...current[goalId], weightage },
    }));
  };

  const setKeyResultTarget = (goalId: string, keyResultId: string, targetValue: number) => {
    setEdits((current) => ({
      ...current,
      [goalId]: {
        ...current[goalId],
        keyResults: {
          ...current[goalId]?.keyResults,
          [keyResultId]: targetValue,
        },
      },
    }));
  };

  const handleAction = (goalId: string, action: 'APPROVE' | 'REJECT') => {
    const comment = comments[goalId];
    if (action === 'APPROVE') {
      approveMutation.mutate({ goalId, comment });
      return;
    }

    rejectMutation.mutate({ goalId, comment });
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
      <div className="rounded-md bg-muted/50 p-4 border border-border/60 text-muted-foreground flex items-center">
        <AlertCircle className="h-5 w-5 mr-2" />
        Team approvals are available only for manager accounts.
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-md bg-destructive/10 p-4 border border-destructive/20 text-destructive flex items-center">
        <AlertCircle className="h-5 w-5 mr-2" />
        Failed to load team data.
      </div>
    );
  }

  const isMutating = approveMutation.isPending || rejectMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Team Approvals</h2>
        <p className="text-muted-foreground mt-1">
          Review submitted goal sheets, tune targets, and approve or return work to employees.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Goals</CardTitle>
            <Activity className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500">{pendingGoals?.length || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Goals awaiting your review</p>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Submitted Sheets</CardTitle>
            <Users className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{employeeSheets.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Employees with pending submissions</p>
          </CardContent>
        </Card>
      </div>

      {employeeSheets.length === 0 ? (
        <div className="rounded-xl border border-border/50 bg-card shadow-sm p-12 text-center">
          <CheckCircle className="mx-auto h-12 w-12 text-emerald-500/50" />
          <h3 className="mt-4 text-lg font-medium">All caught up</h3>
          <p className="mt-2 text-sm text-muted-foreground">There are no goal sheets awaiting your approval.</p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle>Submitted Employees</CardTitle>
              <CardDescription>Select an employee to review their sheet</CardDescription>
            </CardHeader>
            <CardContent className="p-2">
              <div className="space-y-1">
                {employeeSheets.map((sheet) => (
                  <button
                    key={sheet.user.id}
                    type="button"
                    onClick={() => setSelectedEmployeeId(sheet.user.id)}
                    className={cn(
                      'w-full rounded-md px-3 py-3 text-left transition-colors',
                      selectedSheet?.user.id === sheet.user.id
                        ? 'bg-primary/10 text-primary'
                        : 'hover:bg-muted text-foreground'
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{sheet.user.fullName}</p>
                        <p className="truncate text-xs text-muted-foreground">{sheet.user.email}</p>
                      </div>
                      <span className="shrink-0 rounded-full border border-border/60 px-2 py-0.5 text-xs">
                        {sheet.goals.length}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {selectedSheet ? (
            <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm overflow-hidden">
              <CardHeader className="border-b border-border/50">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle>{selectedSheet.user.fullName}</CardTitle>
                    <CardDescription>{selectedSheet.user.email}</CardDescription>
                  </div>
                  <div className="rounded-md border border-border/60 bg-muted/30 px-3 py-2 text-sm">
                    Total weightage: <span className="font-semibold">{selectedSheet.totalWeightage}%</span>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-muted/30">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="px-6 font-medium uppercase text-xs">Goal Sheet</TableHead>
                      <TableHead className="px-6 font-medium uppercase text-xs">Weight</TableHead>
                      <TableHead className="px-6 font-medium uppercase text-xs">Targets</TableHead>
                      <TableHead className="px-6 font-medium uppercase text-xs">Review</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedSheet.goals.map((goal) => (
                      <TableRow key={goal.id} className="align-top">
                        <TableCell className="px-6 min-w-64">
                          <p className="font-medium">{goal.title}</p>
                          <p className="mt-1 max-w-md whitespace-normal text-sm text-muted-foreground">
                            {goal.description || 'No description provided.'}
                          </p>
                          <p className="mt-2 text-xs text-muted-foreground">Cycle: {goal.cycle}</p>
                        </TableCell>
                        <TableCell className="px-6">
                          <Input
                            type="number"
                            min={10}
                            max={100}
                            step={1}
                            className="w-24"
                            value={edits[goal.id]?.weightage ?? goal.weightage}
                            disabled={goal.status !== GoalStatus.PENDING_APPROVAL}
                            onChange={(event) =>
                              setGoalWeightage(goal.id, parseInt(event.target.value, 10) || 0)
                            }
                          />
                        </TableCell>
                        <TableCell className="px-6 min-w-72">
                          <div className="space-y-3">
                            {(goal.keyResults ?? []).length === 0 ? (
                              <span className="text-sm text-muted-foreground">No key results defined</span>
                            ) : (
                              goal.keyResults?.map((kr) => (
                                <div key={kr.id} className="grid gap-2 sm:grid-cols-[1fr_120px] sm:items-center">
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-medium">{kr.title}</p>
                                    <p className="text-xs text-muted-foreground">Unit: {kr.unit}</p>
                                  </div>
                                  <Input
                                    type="number"
                                    min={0.1}
                                    value={edits[goal.id]?.keyResults?.[kr.id] ?? kr.targetValue}
                                    disabled={goal.status !== GoalStatus.PENDING_APPROVAL}
                                    onChange={(event) =>
                                      setKeyResultTarget(goal.id, kr.id, parseFloat(event.target.value) || 0)
                                    }
                                  />
                                </div>
                              ))
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              className="gap-2"
                              onClick={() => updateMutation.mutate({ goal })}
                              disabled={isMutating || goal.status !== GoalStatus.PENDING_APPROVAL}
                            >
                              <Save className="h-4 w-4" />
                              Save Changes
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell className="px-6 min-w-72">
                          <div className="space-y-3">
                            <Input
                              placeholder="Manager comment"
                              value={comments[goal.id] || ''}
                              onChange={(event) =>
                                setComments((current) => ({ ...current, [goal.id]: event.target.value }))
                              }
                            />
                            <div className="flex flex-col gap-2">
                              <Button
                                className="gap-2 bg-emerald-600 hover:bg-emerald-700"
                                onClick={() => handleAction(goal.id, 'APPROVE')}
                                disabled={isMutating}
                              >
                                <CheckCircle className="h-4 w-4" />
                                Approve
                              </Button>
                              <Button
                                variant="destructive"
                                className="gap-2"
                                onClick={() => handleAction(goal.id, 'REJECT')}
                                disabled={isMutating}
                              >
                                <XCircle className="h-4 w-4" />
                                Return for Rework
                              </Button>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ) : null}
        </div>
      )}
    </div>
  );
}
