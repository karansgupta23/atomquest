'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Goal, Quarter } from '@/types';
import { api } from '@/services/api';
import {
  CheckInStatus,
  computeGoalProgressPercent,
  computeProgressScore,
  getMetricDirectionLabel,
  getProgressFormulaHint,
  parseMetricFromUnit,
  resolveAchievementPercent,
} from '@/lib/progress-scoring';
import { parseEmployeeStatusFromUpdate } from '@/lib/progress-update-meta';
import { formatGoalStatus, getGoalStatusBadgeClass } from '@/lib/goal-status';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Loader2, Save } from 'lucide-react';

const STATUS_OPTIONS: { value: CheckInStatus; label: string }[] = [
  { value: 'NOT_STARTED', label: 'Not Started' },
  { value: 'ON_TRACK', label: 'On Track' },
  { value: 'COMPLETED', label: 'Completed' },
];

interface QuarterlyCheckInCardProps {
  goal: Goal;
  quarter: Quarter;
}

export function QuarterlyCheckInCard({ goal, quarter }: QuarterlyCheckInCardProps) {
  const queryClient = useQueryClient();
  const keyResults = goal.keyResults ?? [];
  const existingUpdate = goal.progressUpdates?.find((u) => u.quarter === quarter);

  const [status, setStatus] = useState<CheckInStatus>(() =>
    parseEmployeeStatusFromUpdate(existingUpdate)
  );
  const [krAchievements, setKrAchievements] = useState<Record<string, number>>(() =>
    Object.fromEntries(keyResults.map((kr) => [kr.id, kr.currentValue]))
  );
  const [goalAchievement, setGoalAchievement] = useState<number>(
    () => existingUpdate?.achievementPercent ?? 0
  );

  useEffect(() => {
    const update = goal.progressUpdates?.find((u) => u.quarter === quarter);
    setStatus(parseEmployeeStatusFromUpdate(update));
    setKrAchievements(
      Object.fromEntries((goal.keyResults ?? []).map((kr) => [kr.id, kr.currentValue]))
    );
    setGoalAchievement(update?.achievementPercent ?? 0);
  }, [goal, quarter]);

  const computedScore = useMemo(() => {
    const krsWithAchievement = keyResults.map((kr) => ({
      ...kr,
      currentValue: krAchievements[kr.id] ?? kr.currentValue,
    }));
    return computeGoalProgressPercent(krsWithAchievement, goalAchievement);
  }, [keyResults, krAchievements, goalAchievement]);

  const previewPercent = resolveAchievementPercent(status, computedScore);

  const saveMutation = useMutation({
    mutationFn: () =>
      api.post('/goals/quarterly-update', {
        goalId: goal.id,
        quarter,
        employeeStatus: status,
        achievementPercent: previewPercent,
        keyResultUpdates: keyResults.map((kr) => ({
          id: kr.id,
          currentValue: krAchievements[kr.id] ?? kr.currentValue,
        })),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-goals'] });
      toast.success(`Saved ${quarter} check-in for "${goal.title}"`);
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to save quarterly update');
    },
  });

  return (
    <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="text-xl">{goal.title}</CardTitle>
          <CardDescription className="mt-1">
            {goal.cycle} · {goal.weightage}% weightage · {quarter} check-in
          </CardDescription>
        </div>
        <span
          className={`inline-flex shrink-0 items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getGoalStatusBadgeClass(goal.status)}`}
        >
          {formatGoalStatus(goal.status)}
        </span>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={`status-${goal.id}`}>Status</Label>
            <select
              id={`status-${goal.id}`}
              value={status}
              onChange={(e) => setStatus(e.target.value as CheckInStatus)}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-lg border border-border/50 bg-muted/20 p-4 space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              System-computed score
            </p>
            <ScorePreview previewPercent={previewPercent} computedScore={computedScore} goal={goal} />
          </div>
        </div>

        {keyResults.length > 0 ? (
          <div className="space-y-4">
            <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Key results
            </h4>
            {keyResults.map((kr) => (
              <KeyResultCheckInRow
                key={kr.id}
                kr={kr}
                achievement={krAchievements[kr.id] ?? kr.currentValue}
                onAchievementChange={(value) =>
                  setKrAchievements((prev) => ({ ...prev, [kr.id]: value }))
                }
              />
            ))}
          </div>
        ) : (
          <GoalLevelAchievementInput
            goalId={goal.id}
            value={goalAchievement}
            onChange={setGoalAchievement}
          />
        )}

        <Button
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
          className="gap-2"
        >
          {saveMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Quarterly Update
        </Button>
      </CardContent>
    </Card>
  );
}

function ScorePreview({
  previewPercent,
  computedScore,
  goal,
}: {
  previewPercent: number;
  computedScore: number;
  goal: Goal;
}) {
  return (
    <>
      <div className="flex items-end justify-between gap-2">
        <span className="text-3xl font-bold text-primary">{previewPercent}%</span>
        <span className="text-xs text-muted-foreground text-right">
          Raw: {computedScore}% · (Achievement × Weightage) / 100
        </span>
      </div>
      <div className="w-full bg-muted rounded-full h-2">
        <div
          className="bg-primary h-2 rounded-full transition-all"
          style={{ width: `${Math.min(100, previewPercent)}%` }}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Weighted contribution: {((previewPercent * goal.weightage) / 100).toFixed(1)} pts
      </p>
    </>
  );
}

function KeyResultCheckInRow({
  kr,
  achievement,
  onAchievementChange,
}: {
  kr: NonNullable<Goal['keyResults']>[number];
  achievement: number;
  onAchievementChange: (value: number) => void;
}) {
  const parsed = parseMetricFromUnit(kr.unit);
  const krScore = computeProgressScore(parsed.direction, kr.targetValue, achievement);
  const isPercent = parsed.kind === 'PERCENT';

  return (
    <div className="rounded-lg border border-border/40 bg-muted/10 p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium">{kr.title}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Target: {kr.targetValue} {parsed.displayUnit} ·{' '}
            {getMetricDirectionLabel(parsed.direction)}
          </p>
          <p className="text-xs text-muted-foreground">{getProgressFormulaHint(parsed.direction)}</p>
        </div>
        <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
          KR score: {krScore}%
        </span>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`kr-${kr.id}`}>
          Actual achievement ({isPercent ? '%' : parsed.displayUnit})
        </Label>
        <Input
          id={`kr-${kr.id}`}
          type="number"
          min={0}
          step={isPercent ? 1 : 0.1}
          max={isPercent ? 100 : undefined}
          value={achievement}
          onChange={(e) => onAchievementChange(Number(e.target.value))}
        />
      </div>
    </div>
  );
}

function GoalLevelAchievementInput({
  goalId,
  value,
  onChange,
}: {
  goalId: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={`achievement-${goalId}`}>Actual achievement (%)</Label>
      <Input
        id={`achievement-${goalId}`}
        type="number"
        min={0}
        max={100}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <p className="text-xs text-muted-foreground">
        {getProgressFormulaHint('MIN')} (target = 100%)
      </p>
    </div>
  );
}
