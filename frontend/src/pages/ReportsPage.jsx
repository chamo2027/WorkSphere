import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import { reportAPI } from '../services/api';
import { StatusBadge } from '../components/Badge';
import { extractErrorMessage, formatDate } from '../utils/formatters';

const PRIORITY_COLORS = ['#64748b', '#f59e0b', '#f97316', '#e11d48'];

export default function ReportsPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await reportAPI.getSummary();
        if (active) setSummary(data);
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'Unable to load reports.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const exportCsv = () => {
    if (!summary?.projectProgress) return;
    const headers = [
      'Project Name',
      'Status',
      'Manager',
      'Total Tasks',
      'Completed Tasks',
      'Pending Tasks',
      'Completion %',
      'Deadline',
    ];
    const rows = summary.projectProgress.map((p) => [
      `"${p.name.replace(/"/g, '""')}"`,
      p.status,
      `"${p.managerName.replace(/"/g, '""')}"`,
      p.totalTasks,
      p.completedTasks,
      p.pendingTasks,
      `${p.completionPercentage}%`,
      formatDate(p.deadline),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'worksphere-project-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <div className="h-72 animate-pulse rounded-2xl bg-slate-200" />;
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  const { overview, priorityDistribution = [], projectProgress = [], memberSummaries = [] } = summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reports & Progress Tracking</h1>
          <p className="text-sm text-slate-500">
            Analyze project completion rates, task distribution, and team member summaries
          </p>
        </div>
        <div className="no-print flex items-center gap-2">
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Printer className="h-4 w-4" />
            Print Report
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-slate-500">Overall Completion</p>
          <p className="mt-2 text-3xl font-bold text-indigo-600">{overview.completionRate}%</p>
          <p className="mt-1 text-xs text-slate-500">
            {overview.completedTasks} of {overview.totalTasks} tasks completed
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-slate-500">Pending Tasks</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{overview.pendingTasks}</p>
          <p className="mt-1 text-xs text-slate-500">
            {overview.todoTasks} To Do · {overview.inProgressTasks} In Progress ·{' '}
            {overview.inReviewTasks} In Review
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-slate-500">Overdue Tasks</p>
          <p className="mt-2 text-3xl font-bold text-rose-600">{overview.overdueTasks}</p>
          <p className="mt-1 text-xs text-slate-500">Past deadline & not yet completed</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-slate-500">Active Projects</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{overview.activeProjects}</p>
          <p className="mt-1 text-xs text-slate-500">
            {overview.completedProjects} completed · {overview.planningProjects} planning
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            Completed vs Pending Tasks by Project
          </h2>
          {projectProgress.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">No project data available.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={projectProgress}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    tickFormatter={(v) => (v.length > 12 ? `${v.slice(0, 12)}…` : v)}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip />
                  <Bar dataKey="completedTasks" name="Completed" stackId="a" fill="#10b981" />
                  <Bar
                    dataKey="pendingTasks"
                    name="Pending"
                    stackId="a"
                    fill="#6366f1"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            Tasks by Priority Level
          </h2>
          {overview.totalTasks === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">No task data available.</p>
          ) : (
            <div className="grid sm:grid-cols-2 items-center gap-4">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={priorityDistribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={75}
                      paddingAngle={3}
                    >
                      {priorityDistribution.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={PRIORITY_COLORS[idx % PRIORITY_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {priorityDistribution.map((entry, idx) => (
                  <div
                    key={entry.name}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm"
                  >
                    <span className="flex items-center gap-2 text-slate-700">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor: PRIORITY_COLORS[idx % PRIORITY_COLORS.length],
                        }}
                      />
                      {entry.name}
                    </span>
                    <span className="font-semibold text-slate-900">{entry.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Project-wise Progress Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Project-Wise Progress</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="pb-3 pr-4">Project</th>
                <th className="pb-3 pr-4">Manager</th>
                <th className="pb-3 pr-4">Status</th>
                <th className="pb-3 pr-4">Tasks</th>
                <th className="pb-3 pr-4">Completion</th>
                <th className="pb-3">Deadline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projectProgress.map((p) => (
                <tr key={p._id} className="hover:bg-slate-50">
                  <td className="py-3 pr-4">
                    <Link
                      to={`/projects/${p._id}`}
                      className="font-semibold text-slate-900 hover:text-indigo-600"
                    >
                      {p.name}
                    </Link>
                  </td>
                  <td className="py-3 pr-4 text-slate-600">{p.managerName}</td>
                  <td className="py-3 pr-4">
                    <StatusBadge status={p.status} type="project" />
                  </td>
                  <td className="py-3 pr-4 text-slate-700">
                    {p.completedTasks}/{p.totalTasks}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-600"
                          style={{ width: `${p.completionPercentage}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-slate-800">
                        {p.completionPercentage}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3 text-xs text-slate-500">{formatDate(p.deadline)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Team Member Task Summary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Team Member Task Summaries</h2>
        {memberSummaries.length === 0 ? (
          <p className="text-sm text-slate-500">No assigned tasks yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="pb-3 pr-4">Member</th>
                  <th className="pb-3 pr-4">Role</th>
                  <th className="pb-3 pr-4">Total Tasks</th>
                  <th className="pb-3 pr-4">Completed</th>
                  <th className="pb-3 pr-4">Pending</th>
                  <th className="pb-3">Completion Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {memberSummaries.map((m) => (
                  <tr key={m._id}>
                    <td className="py-3 pr-4 font-medium text-slate-900">{m.name}</td>
                    <td className="py-3 pr-4 text-slate-600">{m.role}</td>
                    <td className="py-3 pr-4">{m.totalTasks}</td>
                    <td className="py-3 pr-4 text-emerald-600 font-medium">{m.completedTasks}</td>
                    <td className="py-3 pr-4 text-amber-600 font-medium">{m.pendingTasks}</td>
                    <td className="py-3 font-semibold text-slate-800">{m.completionPercentage}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
