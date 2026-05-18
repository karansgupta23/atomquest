'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { AlertCircle, Loader2, Users, Target, Activity, ShieldCheck, Database, LayoutList, UserCog, Download } from 'lucide-react';
import { toast } from 'sonner';

interface AdminData {
  stats: {
    usersCount: number;
    goalsCount: number;
    pendingGoalsCount: number;
    completionSummary: {
      activeGoals: number;
      pending: number;
      submitted: number;
      reviewed: number;
    };
  };
  latestAudits: {
    id: string;
    entityType: string;
    action: string;
    timestamp: string;
    actor: {
      fullName: string;
      email: string;
    };
  }[];
  users: AdminUser[];
  recentUsers: AdminUser[];
  completionDashboard: CompletionDashboardRow[];
  reportRows: ReportRow[];
}

interface AdminUser {
    id: string;
    fullName: string;
    email: string;
    role: string;
    managerId?: string | null;
    createdAt: string;
}

interface CompletionDashboardRow {
  goalId: string;
  employeeName: string;
  employeeEmail: string;
  goalTitle: string;
  target: string;
  currentQuarter: string;
  completionStatus: 'NOT_STARTED' | 'SUBMITTED' | 'REVIEWED';
  checkInStatus?: string | null;
  actualAchievement?: number | null;
  achievementPercent?: number | null;
  score?: string | null;
  isLocked: boolean;
  submittedAt?: string | null;
}

interface ReportRow {
  employeeName: string;
  goalTitle: string;
  target: string;
  actualAchievement: number | null;
}

function csvEscape(value: string | number | null) {
  const raw = value === null ? '' : String(value);
  return /[",\n]/.test(raw) ? `"${raw.replace(/"/g, '""')}"` : raw;
}

export default function AdminDashboard() {
  const queryClient = useQueryClient();
  const [assigningEmployeeId, setAssigningEmployeeId] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => api.get<AdminData>('/admin/dashboard')
  });

  const managers = useMemo(
    () => data?.users.filter((user) => user.role === 'MANAGER') ?? [],
    [data?.users]
  );

  const reportRows = data?.reportRows ?? [];

  const downloadCsv = () => {
    if (reportRows.length === 0) {
      toast.error('No active goal data available for export');
      return;
    }

    const header = ['Employee Name', 'Goal Title', 'Target', 'Actual Achievement'];
    const rows = reportRows.map((row) => [
      row.employeeName,
      row.goalTitle,
      row.target,
      row.actualAchievement,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map(csvEscape).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'goal-achievement-report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const assignManagerMutation = useMutation({
    mutationFn: ({ employeeId, managerId }: { employeeId: string; managerId: string }) =>
      api.post('/admin/users/assign-manager', { employeeId, managerId }),
    onMutate: ({ employeeId }) => {
      setAssigningEmployeeId(employeeId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      toast.success('Reporting manager updated');
    },
    onError: (mutationError: Error) => {
      toast.error(mutationError.message || 'Failed to assign manager');
    },
    onSettled: () => {
      setAssigningEmployeeId(null);
    },
  });

  const handleManagerChange = (employeeId: string, managerId: string | null) => {
    if (!managerId) return;
    assignManagerMutation.mutate({ employeeId, managerId });
  };

  if (isLoading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-md bg-destructive/10 p-4 border border-destructive/20 text-destructive flex items-center">
        <AlertCircle className="h-5 w-5 mr-2" />
        Failed to load administrative data. Ensure you have admin privileges.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">System Settings & Overview</h2>
        <p className="text-muted-foreground mt-1">
          Monitor system-wide metrics, users, and audit logs.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 -mr-4 -mt-4 opacity-10">
            <Users className="w-24 h-24" />
          </div>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{data.stats.usersCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Active on the platform</p>
          </CardContent>
        </Card>
        
        <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 -mr-4 -mt-4 opacity-10 text-primary">
            <Target className="w-24 h-24" />
          </div>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Goals</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{data.stats.goalsCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Across all cycles</p>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 -mr-4 -mt-4 opacity-10 text-amber-500">
            <Activity className="w-24 h-24" />
          </div>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">System Bottlenecks</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-amber-500">{data.stats.pendingGoalsCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Goals pending approval globally</p>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm overflow-hidden">
        <CardHeader className="border-b border-border/50">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" />
                <CardTitle>Completion Dashboard</CardTitle>
              </div>
              <CardDescription className="mt-1">
                {data.completionDashboard[0]?.currentQuarter ?? 'Current quarter'} check-in status across active goals
              </CardDescription>
            </div>
            <Button variant="outline" className="gap-2 self-start sm:self-auto" onClick={downloadCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="grid gap-px bg-border/50 sm:grid-cols-4">
            <div className="bg-card p-4">
              <p className="text-xs uppercase text-muted-foreground">Active Goals</p>
              <p className="mt-1 text-2xl font-bold">{data.stats.completionSummary.activeGoals}</p>
            </div>
            <div className="bg-card p-4">
              <p className="text-xs uppercase text-muted-foreground">Pending</p>
              <p className="mt-1 text-2xl font-bold text-amber-600">{data.stats.completionSummary.pending}</p>
            </div>
            <div className="bg-card p-4">
              <p className="text-xs uppercase text-muted-foreground">Submitted</p>
              <p className="mt-1 text-2xl font-bold text-blue-600">{data.stats.completionSummary.submitted}</p>
            </div>
            <div className="bg-card p-4">
              <p className="text-xs uppercase text-muted-foreground">Reviewed</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600">{data.stats.completionSummary.reviewed}</p>
            </div>
          </div>
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow>
                <TableHead className="px-6 font-medium uppercase text-xs">Employee</TableHead>
                <TableHead className="px-6 font-medium uppercase text-xs">Goal</TableHead>
                <TableHead className="px-6 font-medium uppercase text-xs">Target</TableHead>
                <TableHead className="px-6 font-medium uppercase text-xs">Check-in</TableHead>
                <TableHead className="px-6 font-medium uppercase text-xs">Score</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.completionDashboard.map((row) => (
                <TableRow key={row.goalId}>
                  <TableCell className="px-6">
                    <p className="font-medium">{row.employeeName}</p>
                    <p className="text-xs text-muted-foreground">{row.employeeEmail}</p>
                  </TableCell>
                  <TableCell className="px-6">{row.goalTitle}</TableCell>
                  <TableCell className="px-6 font-medium">{row.target}</TableCell>
                  <TableCell className="px-6">
                    <span className={`rounded-full border px-2 py-1 text-xs font-medium ${
                      row.completionStatus === 'REVIEWED'
                        ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-600'
                        : row.completionStatus === 'SUBMITTED'
                          ? 'border-blue-500/20 bg-blue-500/10 text-blue-600'
                          : 'border-amber-500/20 bg-amber-500/10 text-amber-600'
                    }`}>
                      {row.completionStatus === 'NOT_STARTED' ? 'NOT STARTED' : row.completionStatus}
                    </span>
                    {row.checkInStatus ? (
                      <p className="mt-2 text-xs text-muted-foreground">{row.checkInStatus.replace('_', ' ')}</p>
                    ) : null}
                  </TableCell>
                  <TableCell className="px-6 font-medium">
                    {row.score || 'No Check-in Logged'}
                  </TableCell>
                </TableRow>
              ))}
              {data.completionDashboard.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="px-6 py-10 text-center text-sm text-muted-foreground">
                    No active goals are available for check-in reporting yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* User Management View */}
      <Card id="system-settings" className="bg-card/50 backdrop-blur border-border/50 shadow-sm flex flex-col">
        <CardHeader className="pb-3 border-b border-border/50">
          <div className="flex items-center gap-2">
            <UserCog className="h-5 w-5 text-primary" />
            <CardTitle>Organization Hierarchy</CardTitle>
          </div>
          <CardDescription>Assign each employee to a reporting manager</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow>
                <TableHead className="px-6 font-medium uppercase text-xs">User</TableHead>
                <TableHead className="px-6 font-medium uppercase text-xs">Role</TableHead>
                <TableHead className="px-6 font-medium uppercase text-xs">Reporting Manager</TableHead>
                <TableHead className="px-6 font-medium uppercase text-xs">Joined</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="px-6">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded bg-primary/20 flex items-center justify-center font-bold text-primary text-xs">
                        {u.fullName.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-sm leading-none">{u.fullName}</p>
                        <p className="text-xs text-muted-foreground mt-1">{u.email}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="px-6">
                    <span className={`text-[10px] uppercase font-bold tracking-wider px-2 py-1 rounded-full border
                      ${u.role === 'ADMIN' ? 'bg-purple-500/10 text-purple-500 border-purple-500/20' :
                        u.role === 'MANAGER' ? 'bg-blue-500/10 text-blue-500 border-blue-500/20' :
                        'bg-slate-500/10 text-slate-500 border-slate-500/20'}
                    `}>
                      {u.role}
                    </span>
                  </TableCell>
                  <TableCell className="px-6">
                    {u.role === 'EMPLOYEE' ? (
                      <Select
                        value={u.managerId ?? null}
                        onValueChange={(managerId) => handleManagerChange(u.id, managerId)}
                        disabled={assigningEmployeeId === u.id || managers.length === 0}
                      >
                        <SelectTrigger className="w-56">
                          <SelectValue placeholder={managers.length === 0 ? 'No managers available' : 'Assign manager'} />
                        </SelectTrigger>
                        <SelectContent>
                          {managers.map((manager) => (
                            <SelectItem key={manager.id} value={manager.id}>
                              {manager.fullName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <span className="text-sm text-muted-foreground">Not applicable</span>
                    )}
                  </TableCell>
                  <TableCell className="px-6 text-muted-foreground">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm flex flex-col">
          <CardHeader className="pb-3 border-b border-border/50">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              <CardTitle>User Directory</CardTitle>
            </div>
            <CardDescription>Recently joined team members</CardDescription>
          </CardHeader>
          <CardContent className="p-0 flex-1 overflow-y-auto max-h-[400px]">
            <div className="divide-y divide-border/50">
              {data.recentUsers.map((u) => (
                <div key={u.id} className="p-4 flex justify-between items-center hover:bg-muted/30 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded bg-primary/20 flex items-center justify-center font-bold text-primary text-xs">
                      {u.fullName.charAt(0)}
                    </div>
                    <div>
                      <p className="font-medium text-sm leading-none">{u.fullName}</p>
                      <p className="text-xs text-muted-foreground mt-1">{u.email}</p>
                    </div>
                  </div>
                  <span className={`text-[10px] uppercase font-bold tracking-wider px-2 py-1 rounded-full border
                    ${u.role === 'ADMIN' ? 'bg-purple-500/10 text-purple-500 border-purple-500/20' : 
                      u.role === 'MANAGER' ? 'bg-blue-500/10 text-blue-500 border-blue-500/20' : 
                      'bg-slate-500/10 text-slate-500 border-slate-500/20'}
                  `}>
                    {u.role}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* System Audit Logs */}
        <Card className="bg-card/50 backdrop-blur border-border/50 shadow-sm flex flex-col">
          <CardHeader className="pb-3 border-b border-border/50">
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-primary" />
              <CardTitle>Security Audit Trail</CardTitle>
            </div>
            <CardDescription>Live system activity feed</CardDescription>
          </CardHeader>
          <CardContent className="p-0 flex-1 overflow-y-auto max-h-[400px]">
             <div className="divide-y divide-border/50">
              {data.latestAudits.map((audit) => (
                <div key={audit.id} className="p-4 hover:bg-muted/30 transition-colors">
                  <div className="flex justify-between items-start mb-1">
                    <p className="text-sm font-medium">
                      <span className="text-primary font-bold">{audit.actor.fullName}</span> 
                      {' '}performed{' '}
                      <span className="font-mono bg-muted px-1 py-0.5 rounded text-xs">{audit.action}</span>
                    </p>
                    <span className="text-xs text-muted-foreground whitespace-nowrap ml-4">
                      {new Date(audit.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">Entity: {audit.entityType}</p>
                </div>
              ))}
              {data.latestAudits.length === 0 && (
                <div className="p-8 text-center text-muted-foreground text-sm">
                  <LayoutList className="mx-auto h-8 w-8 mb-2 opacity-50" />
                  No audit logs recorded yet.
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
