'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Loader2, ArrowLeft, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { ROUTES } from '@/lib/routes';

// We share this structure with the backend validator
interface KeyResultInput {
  title: string;
  targetValue: number;
  unit: string;
}

interface GoalInput {
  title: string;
  description: string;
  weightage: number;
  cycle: string;
  keyResults: KeyResultInput[];
}

export default function NewGoalPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<GoalInput>({
    title: '',
    description: '',
    weightage: 10,
    cycle: '2024-H1',
    keyResults: [],
  });

  const mutation = useMutation({
    mutationFn: (newGoal: GoalInput) => api.post('/goals/create', newGoal),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-goals'] });
      toast.success('Goal created successfully');
      router.push(ROUTES.goals);
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create goal');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.weightage < 10 || formData.weightage > 100) {
      toast.error('Weightage must be between 10 and 100');
      return;
    }
    mutation.mutate(formData);
  };

  const addKeyResult = () => {
    setFormData({
      ...formData,
      keyResults: [...formData.keyResults, { title: '', targetValue: 100, unit: '%' }],
    });
  };

  const updateKeyResult = (
    index: number,
    field: keyof KeyResultInput,
    value: string | number
  ) => {
    const newKRs = [...formData.keyResults];
    newKRs[index] = { ...newKRs[index], [field]: value };
    setFormData({ ...formData, keyResults: newKRs });
  };

  const removeKeyResult = (index: number) => {
    const newKRs = formData.keyResults.filter((_, i) => i !== index);
    setFormData({ ...formData, keyResults: newKRs });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href={ROUTES.dashboard}>
          <Button variant="outline" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Create New Goal</h2>
          <p className="text-muted-foreground mt-1">Define your objective and key results.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="bg-card/50 backdrop-blur shadow-sm">
          <CardHeader>
            <CardTitle>Objective Details</CardTitle>
            <CardDescription>What do you want to achieve?</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Goal Title <span className="text-destructive">*</span></Label>
              <Input
                id="title"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Increase Q1 Revenue by 20%"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Provide more context about why this goal matters"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="weightage">Weightage (%) <span className="text-destructive">*</span></Label>
                <Input
                  id="weightage"
                  type="number"
                  min="10"
                  max="100"
                  step={1}
                  required
                  value={formData.weightage}
                  onChange={(e) =>
                    setFormData({ ...formData, weightage: parseInt(e.target.value, 10) || 0 })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cycle">Performance Cycle <span className="text-destructive">*</span></Label>
                <Input
                  id="cycle"
                  required
                  value={formData.cycle}
                  onChange={(e) => setFormData({ ...formData, cycle: e.target.value })}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Key Results (Optional)</CardTitle>
              <CardDescription>How will you measure success?</CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addKeyResult} className="gap-2">
              <Plus className="h-4 w-4" />
              Add Key Result
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {formData.keyResults.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground border-2 border-dashed rounded-lg">
                No key results added. Add some to track measurable progress.
              </div>
            ) : (
              formData.keyResults.map((kr, index) => (
                <div key={index} className="flex items-end gap-4 p-4 border rounded-lg bg-muted/20">
                  <div className="flex-1 space-y-2">
                    <Label>Title</Label>
                    <Input
                      required
                      value={kr.title}
                      onChange={(e) => updateKeyResult(index, 'title', e.target.value)}
                      placeholder="e.g. Sign 10 new enterprise deals"
                    />
                  </div>
                  <div className="w-32 space-y-2">
                    <Label>Target</Label>
                    <Input
                      type="number"
                      required
                      min="0.1"
                      value={kr.targetValue}
                      onChange={(e) => updateKeyResult(index, 'targetValue', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div className="w-24 space-y-2">
                    <Label>Unit</Label>
                    <Input
                      required
                      value={kr.unit}
                      onChange={(e) => updateKeyResult(index, 'unit', e.target.value)}
                      placeholder="e.g. $"
                    />
                  </div>
                  <Button type="button" variant="destructive" size="icon" onClick={() => removeKeyResult(index)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <div className="flex justify-end gap-4">
          <Link href={ROUTES.dashboard}>
            <Button variant="outline" type="button">Cancel</Button>
          </Link>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Draft Goal
          </Button>
        </div>
      </form>
    </div>
  );
}
