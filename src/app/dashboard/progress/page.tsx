'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CurrentStatus, GoalStatus, UomType } from '@prisma/client';
import { api } from '@/services/api';
import { Goal, Quarter } from '@/types';
import { getCurrentQuarter, QUARTER_OPTIONS } from '@/lib/current-quarter';
import { computeProgressScore, parseMetricFromUnit } from '@/lib/progress-scoring';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Activity, AlertCircle, Loader2, Save, Target } from 'lucide-react';
import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import { toast } from 'sonner';

const STATUS_OPTIONS: { value: CurrentStatus; label: string }[] = [
  { value: CurrentStatus.NOT_STARTED, label: 'Not Started' },
  { value: CurrentStatus.ON_TRACK, label: 'On Track' },
  { value: CurrentStatus.COMPLETED, label: 'Completed' },
];

type CheckInFormState = Record<string, {
  actualAchievement: number;
  currentStatus: CurrentStatus;
}>;

interface EmployeeCheckInPayload {
  quarter: Quarter;
  updates: {
    goalId: string;
    actualAchievement: number;
    currentStatus: CurrentStatus;
    quarterlyPeriod: Quarter;
    uomType: UomType;
  }[];
}

function getPrimaryMetric(goal: Goal) {
  const primary = goal.keyResults?.[0];
  const parsed = parseMetricFromUnit(primary?.unit ?? '%');
  const uomType = primary?.uomType ?? parsed.direction;
  const target = Number(primary?.targetValue ?? 100);

  return {
    target: Number.isFinite(target) ? target : 100,
    unit: parsed.displayUnit || primary?.unit || '%',
    uomType: uomType as UomType,
    title: primary?.title ?? 'Goal completion',
  };
}

function computeSafePreviewScore(uomType: UomType, achievementValue: number, targetValue: number) {
  const achievement = Number(achievementValue);
  const target = Number(targetValue);

  if (!Number.isFinite(achievement) || !Number.isFinite(target)) {
    return 0;
  }

  if (uomType !== UomType.ZERO && target <= 0) {
    return 0;
  }

  const score = computeProgressScore(uomType, target, achievement);
  return Number.isFinite(score) ? score : 0;
}

export default function ProgressPage() {
  const queryClient = useQueryClient();
  const [selectedQuarter, setSelectedQuarter] = useState<Quarter>(getCurrentQuarter());
  const [checkIns, setCheckIns] = useState<CheckInFormState>({});

  const { data: goals, isLoading, error } = useQuery({
    queryKey: ['my-goals'],
    queryFn: () => api.get<Goal[]>('/goals/my'),
  });

  const activeGoals = useMemo(
    () => goals?.filter((g) => g.status === GoalStatus.ACTIVE) ?? [],
    [goals]
  );

  const buildCheckInPayload = (): EmployeeCheckInPayload => ({
    quarter: selectedQuarter,
    updates: activeGoals
      .filter((goal) => goal.status === GoalStatus.ACTIVE)
      .map((goal) => {
        const metric = getPrimaryMetric(goal);
        const formValue = checkIns[goal.id];
        const rawAchievement = formValue?.actualAchievement ?? goal.actualAchievement ?? 0;
        const actualAchievement = Number.parseFloat(String(rawAchievement));

        return {
          goalId: goal.id,
          actualAchievement: Number.isFinite(actualAchievement) ? actualAchievement : 0,
          currentStatus: formValue?.currentStatus ?? goal.currentStatus ?? CurrentStatus.ON_TRACK,
          quarterlyPeriod: selectedQuarter,
          uomType: metric.uomType,
        };
      }),
  });

  const submitCheckIns = async () => {
    const payload = buildCheckInPayload();

    try {
      console.log("PAYLOAD BEING SENT:", payload);

      const response = await fetch('/api/goals/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();

      alert(JSON.stringify(result));

      if (!response.ok || !result.success) {
        throw new Error(result.error || `Check-in failed with status ${response.status}`);
      }

      return result.data;
    } catch (submitError) {
      console.error('Quarterly check-in submission failed', {
        payload,
        error: submitError,
      });
      throw submitError;
    }
  };

  const submitMutation = useMutation({
    mutationFn: submitCheckIns,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-goals'] });
      toast.success(`${selectedQuarter} check-in submitted`);
    },
    onError: (submitError: Error) => {
      console.error('Backend rejected quarterly check-in payload:', submitError);
      toast.error(submitError.message || 'Failed to submit quarterly check-in');
    },
  });

  const updateCheckIn = (
    goalId: string,
    patch: Partial<{ actualAchievement: number; currentStatus: CurrentStatus }>
  ) => {
    setCheckIns((current) => ({
      ...current,
      [goalId]: {
        actualAchievement: current[goalId]?.actualAchievement ?? 0,
        currentStatus: current[goalId]?.currentStatus ?? CurrentStatus.ON_TRACK,
        ...patch,
      },
    }));
  };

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
        Failed to load progress. Please try again.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Quarterly Check-ins</h2>
          <p className="text-muted-foreground mt-1">
            Log actual achievement and status for your active approved goals.
          </p>
        </div>
        <div className="space-y-2 sm:w-48">
          <Label>Reporting quarter</Label>
          <Select value={selectedQuarter} onValueChange={(value) => setSelectedQuarter(value as Quarter)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {QUARTER_OPTIONS.map((q) => (
                <SelectItem key={q} value={q}>
                  {q}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {activeGoals.length === 0 ? (
        <div className="rounded-xl border border-border/50 bg-card shadow-sm px-6 py-12 text-center">
          <Activity className="mx-auto h-12 w-12 text-muted-foreground/50" />
          <h3 className="mt-4 text-lg font-medium">No active goals to track</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Goals appear here after your manager approves them.
          </p>
          <div className="mt-6">
            <Link href={ROUTES.goals}>
              <Button variant="outline">
                <Target className="mr-2 h-4 w-4" />
                View My Goals
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm overflow-hidden">
          <CardHeader className="border-b border-border/50">
            <CardTitle>{selectedQuarter} Progress Sheet</CardTitle>
            <CardDescription>Scores preview live before you submit the check-in.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="px-6 font-medium uppercase text-xs">Goal</TableHead>
                  <TableHead className="px-6 font-medium uppercase text-xs">Target</TableHead>
                  <TableHead className="px-6 font-medium uppercase text-xs">UoM Type</TableHead>
                  <TableHead className="px-6 font-medium uppercase text-xs">Actual Achievement</TableHead>
                  <TableHead className="px-6 font-medium uppercase text-xs">Status</TableHead>
                  <TableHead className="px-6 font-medium uppercase text-xs">Preview Score</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeGoals.map((goal) => {
                  const metric = getPrimaryMetric(goal);
                  const formValue = checkIns[goal.id];
                  const achievement = Number(formValue?.actualAchievement ?? goal.actualAchievement ?? 0);
                  const status = formValue?.currentStatus ?? goal.currentStatus ?? CurrentStatus.ON_TRACK;
                  const score = computeSafePreviewScore(metric.uomType, achievement, metric.target);

                  return (
                    <TableRow key={goal.id}>
                      <TableCell className="px-6 min-w-64">
                        <p className="font-medium">{goal.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{metric.title}</p>
                      </TableCell>
                      <TableCell className="px-6">
                        {metric.target} {metric.unit}
                      </TableCell>
                      <TableCell className="px-6">
                        <span className="rounded-full border border-border/60 bg-muted/30 px-2 py-1 text-xs font-medium">
                          {metric.uomType}
                        </span>
                      </TableCell>
                      <TableCell className="px-6">
                        <Input
                          type="number"
                          min={0}
                          step={0.1}
                          className="w-36"
                          value={achievement}
                          disabled={goal.status !== GoalStatus.ACTIVE}
                          onChange={(event) =>
                            updateCheckIn(goal.id, {
                              actualAchievement: Number.parseFloat(event.target.value) || 0,
                            })
                          }
                        />
                      </TableCell>
                      <TableCell className="px-6">
                        <Select
                          value={status}
                          disabled={goal.status !== GoalStatus.ACTIVE}
                          onValueChange={(value) =>
                            updateCheckIn(goal.id, { currentStatus: value as CurrentStatus })
                          }
                        >
                          <SelectTrigger className="w-40">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STATUS_OPTIONS.map((option) => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="px-6">
                        <div className="text-lg font-semibold text-primary">
                          {score.toFixed(1)}%
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Weighted: {((score / 100) * goal.weightage).toFixed(1)} pts
                        </p>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <div className="flex justify-end border-t border-border/50 p-4">
              <Button
                className="gap-2"
                onClick={() => submitMutation.mutate()}
                disabled={submitMutation.isPending || activeGoals.length === 0}
              >
                {submitMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Submit Quarterly Check-in
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
