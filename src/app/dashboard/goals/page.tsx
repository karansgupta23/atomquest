'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { Goal } from '@/types';
import { DraftGoalEditInput, GoalsDirectory } from '@/components/goals/goals-directory';
import { Button } from '@/components/ui/button';
import { PlusCircle, AlertCircle, Loader2, Send } from 'lucide-react';
import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import { GoalStatus } from '@prisma/client';
import { toast } from 'sonner';

export default function MyGoalsPage() {
  const queryClient = useQueryClient();
  const { data: goals, isLoading, error } = useQuery({
    queryKey: ['my-goals'],
    queryFn: () => api.get<Goal[]>('/goals/my'),
  });

  const submitMutation = useMutation({
    mutationFn: () => api.post<Goal[]>('/goals/submit-for-approval', {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-goals'] });
      toast.success('Goal sheet submitted for manager approval');
    },
    onError: (submitError: Error) => {
      toast.error(submitError.message || 'Failed to submit goals');
    },
  });

  const updateDraftMutation = useMutation({
    mutationFn: ({ goalId, payload }: { goalId: string; payload: DraftGoalEditInput }) =>
      api.patch<Goal>(`/goals/${goalId}`, payload),
    onSuccess: (_updatedGoal, variables) => {
      queryClient.invalidateQueries({ queryKey: ['my-goals'] });
      queryClient.invalidateQueries({ queryKey: ['goal', variables.goalId] });
      toast.success('Draft goal updated');
    },
    onError: (updateError: Error) => {
      toast.error(updateError.message || 'Failed to update draft goal');
    },
  });

  const deleteDraftMutation = useMutation({
    mutationFn: (goalId: string) => api.delete<Goal>(`/goals/${goalId}`),
    onSuccess: (_deletedGoal, goalId) => {
      queryClient.invalidateQueries({ queryKey: ['my-goals'] });
      queryClient.removeQueries({ queryKey: ['goal', goalId] });
      toast.success('Draft goal deleted');
    },
    onError: (deleteError: Error) => {
      toast.error(deleteError.message || 'Failed to delete draft goal');
    },
  });

  const validateAndSubmit = () => {
    const draftGoals = (goals ?? []).filter((goal) => goal.status === GoalStatus.DRAFT);
    const totalWeightage = draftGoals.reduce((sum, goal) => sum + goal.weightage, 0);

    if (draftGoals.length === 0) {
      toast.error('Create at least one draft goal before submitting.');
      return;
    }

    if (draftGoals.length > 8) {
      toast.error('You can submit a maximum of 8 goals.');
      return;
    }

    const underWeightedGoal = draftGoals.find((goal) => goal.weightage < 10);
    if (underWeightedGoal) {
      toast.error(`"${underWeightedGoal.title}" must have at least 10% weightage.`);
      return;
    }

    if (totalWeightage !== 100) {
      toast.error(`Draft goal weightage must equal exactly 100%. Current total is ${totalWeightage}%.`);
      return;
    }

    submitMutation.mutate();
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
        Failed to load goals. Please try again.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">My Goals</h2>
          <p className="text-muted-foreground mt-1">
            View and manage all of your goals across performance cycles.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            className="gap-2"
            onClick={validateAndSubmit}
            disabled={submitMutation.isPending}
          >
            {submitMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Submit for Approval
          </Button>
          <Link href={ROUTES.goalsNew}>
            <Button className="gap-2 shadow-lg shadow-primary/20">
              <PlusCircle className="h-4 w-4" />
              New Goal
            </Button>
          </Link>
        </div>
      </div>

      <GoalsDirectory
        goals={goals ?? []}
        title="All Goals"
        onUpdateDraftGoal={(goalId, payload) =>
          updateDraftMutation.mutateAsync({ goalId, payload }).then(() => undefined)
        }
        onDeleteDraftGoal={(goalId) => deleteDraftMutation.mutateAsync(goalId).then(() => undefined)}
        editingGoalId={updateDraftMutation.isPending ? updateDraftMutation.variables?.goalId ?? null : null}
        deletingGoalId={deleteDraftMutation.isPending ? deleteDraftMutation.variables ?? null : null}
      />
    </div>
  );
}
