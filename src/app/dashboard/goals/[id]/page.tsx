'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { GoalStatus } from '@prisma/client';
import { Goal } from '@/types';
import { canSubmitGoalForApproval, formatGoalStatus, getGoalStatusBadgeClass } from '@/lib/goal-status';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Loader2, ArrowLeft, Send, Target, Calendar, Lock } from 'lucide-react';
import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import { use } from 'react';

export default function GoalDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const unwrappedParams = use(params);
  const goalId = unwrappedParams.id;
  const queryClient = useQueryClient();

  const { data: goal, isLoading, error } = useQuery({
    queryKey: ['goal', goalId],
    queryFn: () => api.get<Goal>(`/goals/${goalId}`)
  });

  const submitMutation = useMutation({
    mutationFn: () => api.post('/goals/submit-for-approval', { goalId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goal', goalId] });
      queryClient.invalidateQueries({ queryKey: ['my-goals'] });
      toast.success('Goal submitted for approval');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to submit goal');
    }
  });

  if (isLoading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !goal) {
    return (
      <div className="rounded-md bg-destructive/10 p-4 border border-destructive/20 text-destructive text-center">
        Failed to load goal details. It may not exist or you don't have permission.
      </div>
    );
  }

  const canSubmit = canSubmitGoalForApproval(goal.status);
  const isPendingApproval = goal.status === GoalStatus.PENDING_APPROVAL;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href={ROUTES.goals}>
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-3xl font-bold tracking-tight">{goal.title}</h2>
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getGoalStatusBadgeClass(goal.status)}`}>
                {formatGoalStatus(goal.status)}
              </span>
            </div>
          </div>
        </div>
        
        {canSubmit && (
          <Button 
            onClick={() => submitMutation.mutate()} 
            disabled={submitMutation.isPending}
            className="gap-2 shadow-lg shadow-primary/20"
          >
            {submitMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Submit for Approval
          </Button>
        )}
        {isPendingApproval && (
          <span className="text-sm text-amber-600 dark:text-amber-500 font-medium">
            Awaiting manager approval
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <Card className="bg-card/50 backdrop-blur shadow-sm">
            <CardHeader>
              <CardTitle>Description</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground whitespace-pre-wrap">
                {goal.description || 'No description provided.'}
              </p>
            </CardContent>
          </Card>

          <Card className="bg-card/50 backdrop-blur shadow-sm">
            <CardHeader>
              <CardTitle>Key Results</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {goal.keyResults && goal.keyResults.length > 0 ? (
                <div className="divide-y divide-border/50 border border-border/50 rounded-lg overflow-hidden bg-muted/10">
                  {goal.keyResults.map((kr) => (
                    <div key={kr.id} className="p-4 flex items-center justify-between">
                      <div>
                        <p className="font-medium">{kr.title}</p>
                        <p className="text-sm text-muted-foreground">
                          Progress: {kr.currentValue} / {kr.targetValue} {kr.unit}
                        </p>
                      </div>
                      <div className="w-32 bg-muted rounded-full h-2">
                        <div 
                          className="bg-primary h-2 rounded-full" 
                          style={{ width: `${Math.min(100, (kr.currentValue / kr.targetValue) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">No key results defined for this goal.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="bg-card/50 backdrop-blur shadow-sm">
            <CardHeader>
              <CardTitle>Properties</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center py-2 border-b border-border/50">
                <span className="flex items-center text-muted-foreground text-sm gap-2">
                  <Target className="h-4 w-4" /> Weightage
                </span>
                <span className="font-medium">{goal.weightage}%</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-border/50">
                <span className="flex items-center text-muted-foreground text-sm gap-2">
                  <Calendar className="h-4 w-4" /> Cycle
                </span>
                <span className="font-medium">{goal.cycle}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-border/50">
                <span className="flex items-center text-muted-foreground text-sm gap-2">
                  <Lock className="h-4 w-4" /> Locked
                </span>
                <span className="font-medium">{goal.isLocked ? 'Yes' : 'No'}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
