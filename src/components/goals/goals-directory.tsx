'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import { Goal } from '@/types';
import { formatGoalStatus, getGoalStatusBadgeClass } from '@/lib/goal-status';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { GoalStatus } from '@prisma/client';
import { Loader2, Pencil, PlusCircle, Target, Trash2 } from 'lucide-react';

export interface DraftGoalEditInput {
  title: string;
  weightage: number;
  keyResults?: {
    id: string;
    targetValue: number;
  }[];
}

interface GoalsDirectoryProps {
  goals: Goal[];
  title?: string;
  onUpdateDraftGoal?: (goalId: string, payload: DraftGoalEditInput) => Promise<void>;
  onDeleteDraftGoal?: (goalId: string) => Promise<void>;
  editingGoalId?: string | null;
  deletingGoalId?: string | null;
}

interface EditFormState {
  title: string;
  weightage: number;
  primaryKeyResultId?: string;
  targetValue: number;
}

export function GoalsDirectory({
  goals,
  title = 'Goal Directory',
  onUpdateDraftGoal,
  onDeleteDraftGoal,
  editingGoalId,
  deletingGoalId,
}: GoalsDirectoryProps) {
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [editForm, setEditForm] = useState<EditFormState>({
    title: '',
    weightage: 10,
    targetValue: 100,
  });

  const openEditDialog = (goal: Goal) => {
    const primaryKeyResult = goal.keyResults?.[0];
    setEditingGoal(goal);
    setEditForm({
      title: goal.title,
      weightage: goal.weightage,
      primaryKeyResultId: primaryKeyResult?.id,
      targetValue: primaryKeyResult?.targetValue ?? 100,
    });
  };

  const submitEdit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingGoal || !onUpdateDraftGoal) return;

    await onUpdateDraftGoal(editingGoal.id, {
      title: editForm.title,
      weightage: editForm.weightage,
      keyResults: editForm.primaryKeyResultId
        ? [{ id: editForm.primaryKeyResultId, targetValue: editForm.targetValue }]
        : undefined,
    });
    setEditingGoal(null);
  };

  const deleteDraftGoal = async (goal: Goal) => {
    if (!onDeleteDraftGoal) return;
    const confirmed = window.confirm(`Delete draft goal "${goal.title}"?`);
    if (!confirmed) return;
    await onDeleteDraftGoal(goal.id);
  };

  return (
    <>
      <div className="rounded-xl border border-border/50 bg-card shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-border/50 bg-muted/20">
          <h3 className="font-semibold text-lg">{title}</h3>
        </div>

        {goals.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Target className="mx-auto h-12 w-12 text-muted-foreground/50" />
            <h3 className="mt-4 text-lg font-medium">No goals found</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Get started by creating your first goal for this cycle.
            </p>
            <div className="mt-6">
              <Link href={ROUTES.goalsNew}>
                <Button variant="outline">
                  <PlusCircle className="mr-2 h-4 w-4" />
                  Create Goal
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow className="hover:bg-transparent">
                <TableHead className="px-6 font-medium uppercase text-xs">Title</TableHead>
                <TableHead className="px-6 font-medium uppercase text-xs">Cycle</TableHead>
                <TableHead className="px-6 font-medium uppercase text-xs">Weightage</TableHead>
                <TableHead className="px-6 font-medium uppercase text-xs">Status</TableHead>
                <TableHead className="px-6 font-medium uppercase text-xs text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {goals.map((goal) => {
                const isDraft = goal.status === GoalStatus.DRAFT;
                const isEditing = editingGoalId === goal.id;
                const isDeleting = deletingGoalId === goal.id;

                return (
                  <TableRow key={goal.id} className="border-border/50">
                    <TableCell className="px-6 font-medium">{goal.title}</TableCell>
                    <TableCell className="px-6 text-muted-foreground">{goal.cycle}</TableCell>
                    <TableCell className="px-6">
                      <div className="flex items-center">
                        <div className="w-16 bg-muted rounded-full h-1.5 mr-2">
                          <div
                            className="bg-primary h-1.5 rounded-full"
                            style={{ width: `${goal.weightage}%` }}
                          />
                        </div>
                        <span className="text-xs font-medium">{goal.weightage}%</span>
                      </div>
                    </TableCell>
                    <TableCell className="px-6">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getGoalStatusBadgeClass(goal.status)}`}
                      >
                        {formatGoalStatus(goal.status)}
                      </span>
                    </TableCell>
                    <TableCell className="px-6 text-right">
                      <div className="flex justify-end gap-1">
                        <Link href={ROUTES.goalDetail(goal.id)}>
                          <Button variant="ghost" size="sm" className="h-8">
                            View
                          </Button>
                        </Link>
                        {isDraft ? (
                          <>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 gap-1"
                              onClick={() => openEditDialog(goal)}
                              disabled={isEditing || isDeleting}
                            >
                              {isEditing ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Pencil className="h-4 w-4" />
                              )}
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() => deleteDraftGoal(goal)}
                              disabled={isEditing || isDeleting}
                              title="Delete draft goal"
                            >
                              {isDeleting ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={!!editingGoal} onOpenChange={(open) => !open && setEditingGoal(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Draft Goal</DialogTitle>
            <DialogDescription>
              Update the title, target, and weightage before submitting this draft for approval.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitEdit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-goal-title">Title</Label>
              <Input
                id="edit-goal-title"
                value={editForm.title}
                onChange={(event) => setEditForm((current) => ({ ...current, title: event.target.value }))}
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="edit-goal-target">Target</Label>
                <Input
                  id="edit-goal-target"
                  type="number"
                  min={0.1}
                  value={editForm.targetValue}
                  disabled={!editForm.primaryKeyResultId}
                  onChange={(event) =>
                    setEditForm((current) => ({
                      ...current,
                      targetValue: parseFloat(event.target.value) || 0,
                    }))
                  }
                />
                {!editForm.primaryKeyResultId ? (
                  <p className="text-xs text-muted-foreground">This goal has no key result target to edit.</p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-goal-weightage">Weightage (%)</Label>
                <Input
                  id="edit-goal-weightage"
                  type="number"
                  min={10}
                  max={100}
                  step={1}
                  value={editForm.weightage}
                  onChange={(event) =>
                    setEditForm((current) => ({
                      ...current,
                      weightage: parseInt(event.target.value, 10) || 0,
                    }))
                  }
                  required
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingGoal(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!!editingGoal && editingGoalId === editingGoal.id}>
                {editingGoal && editingGoalId === editingGoal.id ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
