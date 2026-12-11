import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Columns3,
  List,
  Plus,
  Search,
} from 'lucide-react';
import { projectAPI, taskAPI, userAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PriorityBadge, StatusBadge } from '../components/Badge';
import Avatar from '../components/Avatar';
import { extractErrorMessage, formatDate, isOverdue } from '../utils/formatters';

const TASK_STATUSES = ['To Do', 'In Progress', 'In Review', 'Completed'];
const TASK_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

export default function TasksPage() {
  const { isManager } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [viewMode, setViewMode] = useState('board');
  const [filters, setFilters] = useState({
    search: '',
    projectId: '',
    status: '',
    priority: '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    projectId: '',
    priority: 'Medium',
    status: 'To Do',
    assignedTo: '',
    deadline: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
  });

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.projectId) params.projectId = filters.projectId;
      if (filters.status) params.status = filters.status;
      if (filters.priority) params.priority = filters.priority;

      const [taskData, projData, userData] = await Promise.all([
        taskAPI.getAll(params),
        projectAPI.getAll(),
        userAPI.listUsers(),
      ]);
      setTasks(taskData.tasks || []);
      const projList = projData.projects || [];
      setProjects(projList);
      setUsers(userData.users || []);
      if (projList.length > 0) {
        setNewTask((prev) => (prev.projectId ? prev : { ...prev, projectId: projList[0]._id }));
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load tasks.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const handleStatusChange = async (taskId, nextStatus) => {
    try {
      await taskAPI.update(taskId, { status: nextStatus });
      setTasks((prev) =>
        prev.map((t) => (t._id === taskId ? { ...t, status: nextStatus } : t))
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update task status.'));
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setError('');
    if (!newTask.title.trim() || !newTask.projectId) {
      setError('Task title and project are required.');
      return;
    }
    try {
      await taskAPI.create({
        ...newTask,
        title: newTask.title.trim(),
        assignedTo: newTask.assignedTo || null,
      });
      setShowCreate(false);
      setNewTask((prev) => ({
        ...prev,
        title: '',
        description: '',
        assignedTo: '',
      }));
      loadTasks();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create task.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tasks</h1>
          <p className="text-sm text-slate-500">
            Track task execution, priorities, and deadlines across projects
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                viewMode === 'board' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" />
              Board
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                viewMode === 'list' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>

          {isManager && (
            <button
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              New Task
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
            placeholder="Search tasks..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={filters.projectId}
          onChange={(e) => setFilters((p) => ({ ...p, projectId: e.target.value }))}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
        >
          <option value="">All Projects</option>
          {projects.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
        >
          <option value="">All Statuses</option>
          {TASK_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <select
          value={filters.priority}
          onChange={(e) => setFilters((p) => ({ ...p, priority: e.target.value }))}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
        >
          <option value="">All Priorities</option>
          {TASK_PRIORITIES.map((pr) => (
            <option key={pr} value={pr}>
              {pr}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : viewMode === 'board' ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {TASK_STATUSES.map((columnStatus) => {
            const columnTasks = tasks.filter((t) => t.status === columnStatus);
            return (
              <div
                key={columnStatus}
                className="rounded-2xl border border-slate-200 bg-slate-100/70 p-3.5 flex flex-col"
              >
                <div className="flex items-center justify-between mb-3 px-1">
                  <StatusBadge status={columnStatus} />
                  <span className="text-xs font-semibold text-slate-500">
                    {columnTasks.length}
                  </span>
                </div>
                <div className="space-y-3 flex-1">
                  {columnTasks.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400">
                      No tasks
                    </div>
                  ) : (
                    columnTasks.map((task) => {
                      const overdue = isOverdue(task.deadline, task.status);
                      return (
                        <div
                          key={task._id}
                          className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={`/tasks/${task._id}`}
                              className="text-sm font-semibold text-slate-900 hover:text-indigo-600 line-clamp-2"
                            >
                              {task.title}
                            </Link>
                            <PriorityBadge priority={task.priority} />
                          </div>
                          <p className="text-xs text-slate-500 truncate">
                            {task.projectId?.name || 'Project'}
                          </p>
                          <div className="flex items-center justify-between pt-1">
                            <div className="flex items-center gap-1.5">
                              <Avatar name={task.assignedTo?.name || '?'} size="sm" />
                              <span className="text-xs text-slate-600 truncate max-w-[95px]">
                                {task.assignedTo?.name || 'Unassigned'}
                              </span>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                                overdue ? 'text-rose-600' : 'text-slate-500'
                              }`}
                            >
                              <Calendar className="h-3 w-3" />
                              {formatDate(task.deadline)}
                            </span>
                          </div>
                          <select
                            value={task.status}
                            onChange={(e) => handleStatusChange(task._id, e.target.value)}
                            aria-label={`Change status for ${task.title}`}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
                          >
                            {TASK_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                Move to: {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Task</th>
                  <th className="px-5 py-3.5">Project</th>
                  <th className="px-5 py-3.5">Assignee</th>
                  <th className="px-5 py-3.5">Priority</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Deadline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                      No tasks match your filters.
                    </td>
                  </tr>
                ) : (
                  tasks.map((task) => (
                    <tr key={task._id} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5">
                        <Link
                          to={`/tasks/${task._id}`}
                          className="font-semibold text-slate-900 hover:text-indigo-600"
                        >
                          {task.title}
                        </Link>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{task.projectId?.name || '—'}</td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {task.assignedTo?.name || 'Unassigned'}
                      </td>
                      <td className="px-5 py-3.5">
                        <PriorityBadge priority={task.priority} />
                      </td>
                      <td className="px-5 py-3.5">
                        <select
                          value={task.status}
                          onChange={(e) => handleStatusChange(task._id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium"
                        >
                          {TASK_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {formatDate(task.deadline)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Task Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900 mb-4">Create New Task</h3>
            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">Project *</label>
                <select
                  required
                  value={newTask.projectId}
                  onChange={(e) => setNewTask((p) => ({ ...p, projectId: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Select project...</option>
                  {projects.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Task Title *</label>
                <input
                  type="text"
                  required
                  value={newTask.title}
                  onChange={(e) => setNewTask((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g., Design Notification Feed"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Description</label>
                <textarea
                  rows={2}
                  value={newTask.description}
                  onChange={(e) => setNewTask((p) => ({ ...p, description: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700">Priority</label>
                  <select
                    value={newTask.priority}
                    onChange={(e) => setNewTask((p) => ({ ...p, priority: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    {TASK_PRIORITIES.map((pr) => (
                      <option key={pr} value={pr}>
                        {pr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">Deadline *</label>
                  <input
                    type="date"
                    required
                    value={newTask.deadline}
                    onChange={(e) => setNewTask((p) => ({ ...p, deadline: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Assign To</label>
                <select
                  value={newTask.assignedTo}
                  onChange={(e) => setNewTask((p) => ({ ...p, assignedTo: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Unassigned</option>
                  {users.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
