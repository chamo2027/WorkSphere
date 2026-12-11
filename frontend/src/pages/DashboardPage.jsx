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
import {
  Activity,
  CalendarClock,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListTodo,
} from 'lucide-react';
import { reportAPI } from '../services/api';
import { PriorityBadge, StatusBadge } from '../components/Badge';
import { extractErrorMessage, formatDate } from '../utils/formatters';

const STATUS_COLORS = ['#94a3b8', '#3b82f6', '#8b5cf6', '#10b981'];

export default function DashboardPage() {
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
        if (active) setError(extractErrorMessage(err, 'Failed to load dashboard data.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  const {
    overview,
    taskDistribution = [],
    projectProgress = [],
    upcomingDeadlines = [],
    recentActivities = [],
  } = summary;

  const kpiCards = [
    {
      label: 'Total Projects',
      value: overview.totalProjects,
      sub: `${overview.activeProjects} active · ${overview.completedProjects} completed`,
      icon: FolderKanban,
      color: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Total Tasks',
      value: overview.totalTasks,
      sub: `${overview.pendingTasks} open across projects`,
      icon: ListTodo,
      color: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'In Progress',
      value: overview.inProgressTasks + overview.inReviewTasks,
      sub: `${overview.todoTasks} waiting in To Do`,
      icon: Clock,
      color: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Completed Tasks',
      value: overview.completedTasks,
      sub: `${overview.completionRate}% overall completion`,
      icon: CheckCircle2,
      color: 'bg-emerald-50 text-emerald-600',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">
            Overview of project health, task progress, and upcoming deadlines
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/projects"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            View Projects
          </Link>
          <Link
            to="/tasks"
            className="rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Manage Tasks
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map(({ label, value, sub, icon: Icon, color }) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">{label}</p>
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${color}`}>
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">{value}</p>
            <p className="mt-1 text-xs text-slate-500">{sub}</p>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Project Progress (%)</h2>
              <p className="text-xs text-slate-500">Completion percentage across accessible projects</p>
            </div>
            <Link to="/reports" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
              Full Report →
            </Link>
          </div>
          {projectProgress.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-400">
              No projects available yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={projectProgress} margin={{ top: 8, right: 16, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    tickFormatter={(v) => (v.length > 14 ? `${v.slice(0, 14)}…` : v)}
                  />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} unit="%" />
                  <Tooltip
                    formatter={(val) => [`${val}%`, 'Completion']}
                    contentStyle={{ borderRadius: 12, borderColor: '#e2e8f0' }}
                  />
                  <Bar dataKey="completionPercentage" fill="#4f46e5" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">Task Status Breakdown</h2>
          <p className="text-xs text-slate-500 mb-4">Current distribution across workflow stages</p>
          {overview.totalTasks === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-400">
              No tasks created yet.
            </div>
          ) : (
            <>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={taskDistribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={3}
                    >
                      {taskDistribution.map((entry, idx) => (
                        <Cell key={entry.name} fill={STATUS_COLORS[idx % STATUS_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                {taskDistribution.map((entry, idx) => (
                  <div key={entry.name} className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5">
                    <span className="flex items-center gap-1.5 text-slate-600">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: STATUS_COLORS[idx % STATUS_COLORS.length] }}
                      />
                      {entry.name}
                    </span>
                    <span className="font-semibold text-slate-900">{entry.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Bottom Row: Upcoming Deadlines & Recent Activities */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <CalendarClock className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Upcoming Deadlines</h2>
          </div>
          {upcomingDeadlines.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No tasks due in the next 14 days.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingDeadlines.map((item) => (
                <Link
                  key={item._id}
                  to={`/tasks/${item._id}`}
                  className="flex items-center justify-between py-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0 pr-3">
                    <p className="truncate text-sm font-medium text-slate-900">{item.title}</p>
                    <p className="text-xs text-slate-500">
                      {item.projectName} · {item.assigneeName}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <PriorityBadge priority={item.priority} />
                    <span className="text-xs font-medium text-slate-600">
                      {formatDate(item.deadline)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Recent Project Activities</h2>
          </div>
          {recentActivities.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No recent activity recorded.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentActivities.map((act) => (
                <Link
                  key={act.id}
                  to={act.link}
                  className="flex items-center justify-between py-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0 pr-3">
                    <p className="truncate text-sm font-medium text-slate-900">{act.title}</p>
                    <p className="text-xs text-slate-500">{act.subtitle}</p>
                  </div>
                  <span className="text-xs text-slate-400 shrink-0">{formatDate(act.updatedAt)}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
